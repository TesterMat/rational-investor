"""Historia szerokości rynku: ile spółek technologicznych rosło i spadało każdego dnia (bez ocen i prognoz)."""
import json
import os
from datetime import datetime
from pathlib import Path

from . import techradar, world

DAYS = 400


def history(chart_dir: Path, tickers: list[str], days: int = DAYS) -> list[dict]:
    """Dla każdej sesji: liczba spółek ze wzrostem, spadkiem i bez zmiany względem własnego poprzedniego zamknięcia."""
    out: dict[str, list[int]] = {}
    for ticker in tickers:
        path = chart_dir / world.chart_name(ticker)
        if not path.exists():
            continue
        try:
            candles = json.loads(path.read_text(encoding="utf-8")).get("candles", [])[-(days + 1):]
        except (ValueError, OSError):
            continue
        for prev, cur in zip(candles, candles[1:]):
            a, b = prev[4], cur[4]
            if not (isinstance(a, (int, float)) and isinstance(b, (int, float)) and a > 0 and b > 0):
                continue  # brak notowania nie jest zmianą zerową
            row = out.setdefault(str(cur[0])[:10], [0, 0, 0])
            row[0 if b > a else 1 if b < a else 2] += 1
    return [{"d": d, "up": u, "down": dn, "flat": f} for d, (u, dn, f) in sorted(out.items())][-days:]


def update(now: datetime, chart_dir: Path, out_path: Path) -> int:
    tickers = [t for t in techradar.catalog() if ":" not in t]
    rows = history(chart_dir, tickers)
    if not rows:
        return 0
    doc = {"generatedAt": now.isoformat(), "source": "Yahoo Finance (dane opóźnione), zamknięcia dzienne",
           "companies": len(tickers), "days": rows}
    tmp = out_path.with_suffix(".tmp")
    tmp.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, out_path)
    return len(rows)
