"""Świece śróddzienne dla strony statycznej (bez lokalnego panelu).

Agent zapisuje je przy każdym cyklu, więc na stronie są opóźnione o czas do następnego cyklu
(zwykle do 15 minut) plus opóźnienie dostawcy. Brakujących notowań nie uzupełniamy.
"""
from __future__ import annotations

import json
import logging
import math
import os
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from pathlib import Path

from . import world

log = logging.getLogger(__name__)
SETS = {"1m": ("1m", "1d"), "5m": ("5m", "5d"), "1h": ("60m", "1mo")}  # interwał -> (interwał Yahoo, okres)
REFRESH = timedelta(minutes=10)
SOURCE = "Yahoo Finance (dane opóźnione, sesja regularna i rozszerzona)"
OVERNIGHT_SYMBOL = "ANT"
OVERNIGHT_INTERVALS = {"1m": ("1Min", 5), "5m": ("5Min", 7), "15m": ("15Min", 32), "30m": ("30Min", 32), "1h": ("1Hour", 32)}


def overnight_bars(ticker: str, interval: str, now: datetime | None = None, get=None) -> tuple[list, str]:
    from . import config, providers

    if ticker != OVERNIGHT_SYMBOL:
        return [], ""
    prefix = "ALPACA_OVERNIGHT"
    if not os.environ.get(prefix + "_KEY_ID") and os.environ.get("PUBLIC_EXPORT") != "1":
        prefix = "ALPACA"
    key = os.environ.get(prefix + "_KEY_ID")
    secret = os.environ.get(prefix + "_SECRET_KEY")
    if not (key and secret):
        return [], "unconfigured"
    end = (now or datetime.now(timezone.utc)) - timedelta(minutes=16)
    timeframe, days = OVERNIGHT_INTERVALS[interval]
    query = urlencode({"symbols": ticker, "timeframe": timeframe, "feed": "boats",
                       "start": (end - timedelta(days=days)).isoformat(), "end": end.isoformat(), "limit": 10000})
    try:
        payload = (get or providers._get)(f"https://data.alpaca.markets/v2/stocks/bars?{query}",
                                         {"APCA-API-KEY-ID": key, "APCA-API-SECRET-KEY": secret})
        out = []
        for raw in (payload.get("bars") or {}).get(ticker) or []:
            time = datetime.fromisoformat(raw["t"])
            prices = [float(raw[k]) for k in ("o", "h", "l", "c")]
            if (time.astimezone(config.NY_TZ).hour >= 20 or time.astimezone(config.NY_TZ).hour < 4) and all(
                    math.isfinite(price) and price > 0 for price in prices):
                out.append([int(time.timestamp()), *prices, int(raw["v"])])
        return out, "available" if out else "missing"
    except (OSError, KeyError, TypeError, ValueError) as exc:
        log.warning("Nocne świece BOATS %s: %s", ticker, type(exc).__name__)
        return [], "missing"


def merge_bars(regular: list, overnight: list) -> list:
    joined = {row[0]: row for row in regular}
    joined.update((row[0], row) for row in overnight)
    return [joined[time] for time in sorted(joined)]


def fetch(tickers: list[str]) -> dict[str, dict[str, list]]:
    import yfinance as yf

    out: dict[str, dict[str, list]] = {t: {} for t in tickers}
    for name, (interval, period) in SETS.items():
        data = yf.download(tickers, period=period, interval=interval, progress=False, auto_adjust=False,
                           group_by="ticker", threads=True, prepost=True, multi_level_index=True)
        for t in tickers:
            try:
                df = data[t].dropna(subset=["Close"])
                out[t][name] = [[int(i.timestamp()), round(float(r["Open"]), 4), round(float(r["High"]), 4),
                                 round(float(r["Low"]), 4), round(float(r["Close"]), 4),
                                 int(r["Volume"]) if r["Volume"] == r["Volume"] else 0] for i, r in df.iterrows()]
            except Exception:
                out[t][name] = []
    return out


def update(now: datetime, state: dict, out_dir: Path, tickers: list[str], fetcher=fetch, *, overnight_fetcher=overnight_bars,
           clock_key: str = "intraday_updated") -> int:
    """Zapisuje data/intraday/<TICKER>.json; zwraca liczbę zapisanych plików (0 = pominięto lub błąd)."""
    last = state.get(clock_key)
    try:
        if last and now - datetime.fromisoformat(last) < REFRESH and out_dir.exists():
            return 0
    except ValueError:
        pass
    try:
        got = fetcher(tickers)
    except Exception as exc:
        log.warning("Świece śróddzienne: pobranie nieudane: %s", exc)
        got = {OVERNIGHT_SYMBOL: {}} if OVERNIGHT_SYMBOL in tickers else {}
    out_dir.mkdir(parents=True, exist_ok=True)
    n = 0
    for t, original in got.items():
        bars, coverage = dict(original), {}
        if t == OVERNIGHT_SYMBOL:
            for interval in SETS:
                overnight, status = overnight_fetcher(t, interval, now)
                coverage[interval] = status
                bars[interval] = merge_bars(bars.get(interval, []), overnight)
        if not any(len(v) >= 2 for v in bars.values()):
            continue  # brak danych: nie nadpisujemy poprzedniego pliku pustym
        doc = {"ticker": t, "currency": world.currency(t), "source": SOURCE, "updated": now.isoformat(), "bars": bars,
               "overnight": coverage}
        path = out_dir / f"{re.sub(r'[^A-Za-z0-9.-]', '_', t)}.json"
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(doc), encoding="utf-8")
        tmp.replace(path)
        n += 1
    if n:
        state[clock_key] = now.isoformat()
    return n
