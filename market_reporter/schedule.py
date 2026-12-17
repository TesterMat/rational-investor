"""Terminy wynikające z reguł: przeglądy indeksów, raporty 13F, cykliczne publikacje banków.

Daty są WYLICZANE z opublikowanych zasad, a nie pobierane z komunikatu - dlatego każde wydarzenie
ma confirmed=False i w notatce wskazanie, gdzie je potwierdzić.
"""
from __future__ import annotations

import json
import logging
from datetime import date, datetime, timedelta
from pathlib import Path

log = logging.getLogger(__name__)
RECURRING = Path(__file__).parent / "recurring.json"
BANKS = ["JPM", "BAC", "C", "WFC", "GS", "MS"]  # ich wyniki otwierają sezon raportów kwartalnych
NDX_URL = "https://indexes.nasdaqomx.com/docs/2026_May_NDX_Changes_FAQ.pdf"
WEEKS_AHEAD = 12


def _sessions(start: date, end: date) -> list[date] | None:
    try:
        import exchange_calendars as xc
        return [s.date() for s in xc.get_calendar("XNYS").sessions_in_range(start.isoformat(), end.isoformat())]
    except Exception as exc:  # brak biblioteki albo zakres poza kalendarzem
        log.info("Kalendarz sesji niedostępny (%s) - liczę same dni robocze", exc)
        return None


def third_friday(year: int, month: int) -> date:
    d = date(year, month, 1)
    return d + timedelta(days=(4 - d.weekday()) % 7 + 14)


def shift_sessions(d: date, n: int) -> date:
    """n-ta sesja po dniu d (n > 0) albo przed nim (n < 0); bez kalendarza giełdy - dni robocze."""
    lo, hi = d - timedelta(days=40), d + timedelta(days=40)
    days = _sessions(lo, hi) or [lo + timedelta(days=i) for i in range(81) if (lo + timedelta(days=i)).weekday() < 5]
    after, before = [x for x in days if x > d], [x for x in days if x < d]
    return after[n - 1] if n > 0 else before[n]


def _ev(d: date, hhmm: str, title: str, etype: str, source: str, url: str, note: str) -> dict:
    return {"date": f"{d.isoformat()}T{hhmm}:00+01:00", "title": title, "type": etype, "source": source,
            "url": url, "confirmed": False, "note": note}


def index_events(now: datetime) -> list[dict]:
    out = []
    for year in (now.year, now.year + 1):
        for month in (3, 6, 9, 12):
            fri = third_friday(year, month)
            eff = shift_sessions(fri, 1)
            annual = month == 12
            out.append(_ev(eff, "15:30", "Nasdaq-100: " + ("coroczna rekonstytucja - nowy skład indeksu" if annual else "kwartalny przegląd składu") + " wchodzi w życie",
                           "index", "Nasdaq - zasady indeksu (data wyliczona z reguły)", NDX_URL,
                           "Zmiany obowiązują od otwarcia pierwszej sesji po trzecim piątku miesiąca. Data wyliczona z reguły - potwierdź w komunikacie Nasdaq."))
            if annual:
                out.append(_ev(shift_sessions(eff, -6), "22:00", "Nasdaq-100: ogłoszenie nowego składu (kto wchodzi, kto wypada)",
                               "index", "Nasdaq - zasady indeksu (data wyliczona z reguły)", NDX_URL,
                               "Ogłoszenie po zamknięciu sesji, sześć sesji przed wejściem zmian w życie. Data wyliczona z reguły - potwierdź w komunikacie Nasdaq."))
            out.append(_ev(fri, "22:00", "S&P 500: kwartalny przegląd indeksu wchodzi w życie po zamknięciu sesji", "index",
                           "S&P Dow Jones Indices - zasada kwartalnego przeglądu (data wyliczona z reguły)",
                           "https://www.spglobal.com/spdji/en/indices/equity/sp-500/",
                           "Trzeci piątek marca, czerwca, września i grudnia; tego dnia wygasają też kontrakty i opcje, więc obroty bywają nietypowo wysokie. Zmiany składu S&P ogłasza osobnymi komunikatami - potwierdź u źródła."))
    return out


def filings_13f(now: datetime) -> list[dict]:
    out = []
    for year in (now.year, now.year + 1):
        for q_end, label in ((date(year - 1, 12, 31), f"IV kw. {year - 1}"), (date(year, 3, 31), f"I kw. {year}"),
                             (date(year, 6, 30), f"II kw. {year}"), (date(year, 9, 30), f"III kw. {year}")):
            d = q_end + timedelta(days=45)
            while d.weekday() >= 5:
                d += timedelta(days=1)
            out.append(_ev(d, "23:00", f"Termin raportów 13F za {label} (portfele dużych funduszy)", "13f",
                           "SEC - formularz 13F (termin wyliczony: 45 dni po końcu kwartału)",
                           "https://www.sec.gov/divisions/investment/13ffaq",
                           "Do tego dnia duzi zarządzający ujawniają posiadane akcje. Dane pokazują stan sprzed 45 dni, nie obecne pozycje. Święta mogą przesunąć termin."))
    return out


def recurring(now: datetime, path: Path = RECURRING) -> list[dict]:
    out = []
    for r in json.loads(path.read_text(encoding="utf-8")).get("events", []):
        if r.get("rule") != "weekly":
            log.warning("Nieobsługiwana reguła cykliczna: %s", r.get("rule"))
            continue
        d = now.date() + timedelta(days=(int(r["weekday"]) - now.weekday()) % 7)
        for i in range(WEEKS_AHEAD):
            out.append(_ev(d + timedelta(weeks=i), "12:00", r["title"], r.get("type", "raport"), r.get("source", ""),
                           r.get("url", ""), r.get("note", "")))
    return out


def events(now: datetime) -> list[dict]:
    return index_events(now) + filings_13f(now) + recurring(now)
