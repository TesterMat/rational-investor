"""Świece śróddzienne dla strony statycznej (bez lokalnego panelu).

Agent zapisuje je przy każdym cyklu, więc na stronie są opóźnione o czas do następnego cyklu
(zwykle do 15 minut) plus opóźnienie dostawcy. Brakujących notowań nie uzupełniamy.
"""
from __future__ import annotations

import json
import logging
import re
from datetime import datetime, timedelta
from pathlib import Path

from . import world

log = logging.getLogger(__name__)
SETS = {"1m": ("1m", "1d"), "5m": ("5m", "5d"), "1h": ("60m", "1mo")}  # interwał -> (interwał Yahoo, okres)
REFRESH = timedelta(minutes=10)
SOURCE = "Yahoo Finance (dane opóźnione, zapisywane przez agenta co cykl)"


def fetch(tickers: list[str]) -> dict[str, dict[str, list]]:
    import yfinance as yf

    out: dict[str, dict[str, list]] = {t: {} for t in tickers}
    for name, (interval, period) in SETS.items():
        data = yf.download(tickers, period=period, interval=interval, progress=False, auto_adjust=False,
                           group_by="ticker", threads=True)
        for t in tickers:
            try:
                df = data[t].dropna(subset=["Close"])
                out[t][name] = [[int(i.timestamp()), round(float(r["Open"]), 4), round(float(r["High"]), 4),
                                 round(float(r["Low"]), 4), round(float(r["Close"]), 4),
                                 int(r["Volume"]) if r["Volume"] == r["Volume"] else 0] for i, r in df.iterrows()]
            except Exception:
                out[t][name] = []
    return out


def update(now: datetime, state: dict, out_dir: Path, tickers: list[str], fetcher=fetch) -> int:
    """Zapisuje data/intraday/<TICKER>.json; zwraca liczbę zapisanych plików (0 = pominięto lub błąd)."""
    last = state.get("intraday_updated")
    try:
        if last and now - datetime.fromisoformat(last) < REFRESH and out_dir.exists():
            return 0
    except ValueError:
        pass
    try:
        got = fetcher(tickers)
    except Exception as exc:
        log.warning("Świece śróddzienne: pobranie nieudane: %s", exc)
        return 0
    out_dir.mkdir(parents=True, exist_ok=True)
    n = 0
    for t, bars in got.items():
        if not any(len(v) >= 2 for v in bars.values()):
            continue  # brak danych: nie nadpisujemy poprzedniego pliku pustym
        doc = {"ticker": t, "currency": world.currency(t), "source": SOURCE, "updated": now.isoformat(), "bars": bars}
        (out_dir / f"{re.sub(r'[^A-Za-z0-9.-]', '_', t)}.json").write_text(json.dumps(doc), encoding="utf-8")
        n += 1
    if n:
        state["intraday_updated"] = now.isoformat()
    return n
