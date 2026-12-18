"""Co opublikowano w technologiach: rejestr publikacji i ogłoszonych terminów.

Zasada: aplikacja pokazuje CO opublikowano, KTO i KIEDY to podał oraz GDZIE jest oryginał.
Bez wycen, ocen, prognoz i rekomendacji - wnioski wyciąga użytkownik. Nie wymaga modelu AI.

Kanały źródłowe są uzupełniane zweryfikowanymi wpisami redakcyjnymi ze wskazaniem wydawcy.
Doniesienia prasowe mają własny status, a daty z dokumentów lub kalendarzy wskazują podstawę.
"""
from __future__ import annotations

import hashlib
import html
import json
import logging
import os
import re
import urllib.parse
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from . import config, world

log = logging.getLogger(__name__)
SCHEMA = 1
EXPORT_REVISION = 10
CONFIG = Path(__file__).parent / "techradar_sources.json"
REFRESH = timedelta(minutes=4)
KEEP_DAYS = 90
UA = {"User-Agent": "RationalInvestor/1.0 (RSS reader)"}
NY = ZoneInfo("America/New_York")

# Jedyny zestaw pól dopuszczony do publicznego pliku (reszta jest odrzucana przy eksporcie).
APPLICATION_FIELDS = ("id", "supplier", "technology", "industry", "user", "use", "status", "date", "source", "url", "checkedAt")
FIELDS = ("id", "kind", "title", "summary", "entities", "topics", "publishedAt", "scheduledAt", "status",
          "period", "sourceRefs", "relatedIds", "primaryId", "updatedAt", "history", "focusKind")
REF_FIELDS = ("publisher", "document", "url", "role", "access", "checkedAt")
KINDS = {"komunikat": "Komunikat spółki", "blog": "Blog spółki", "dokument": "Dokument regulatora",
         "raport_branzowy": "Raport branżowy", "research": "Research banku", "podcast": "Podcast",
         "termin": "Ogłoszony termin"}
ACCESS = ("Publiczny", "Dla klientów", "Omówienie w mediach", "Dostęp nieustalony")
TRACKING = re.compile(r"^(utm_|fbclid|gclid|mc_cid|mc_eid|ref$|source$|cmp$)", re.I)

# Zdania z oceną, prognozą kursu, ceną docelową lub prawdopodobieństwem nie przechodzą do streszczenia.
CLAIMS = re.compile(
    r"price target|target price|cel\w* cenow|cen\w* docelow|overweight|underweight|outperform|underperform|"
    r"\b(?:buy|sell|hold|neutral)\b rating|\brated? (?:a )?(?:buy|sell|hold)\b|rekomendacj|\bupgrade[sd]?\b|\bdowngrade[sd]?\b|"
    r"probabilit|prawdopodobie|\bchance of\b|\bodds\b|forecast|prognoz|\bupside\b|\bdownside\b|"
    r"\b(?:will|could|may|might|should|set to|poised to)\s+(?:rise|fall|surge|drop|soar|plunge|rally|jump|climb|tumble)\b|"
    r"\bshares? (?:are|is|look|looks) (?:cheap|expensive|undervalued|overvalued)\b|niedowartościowan|przewartościowan", re.I)
TECH_TERMS = re.compile(
    r"\b(artificial intelligence|generative ai|\bAI\b|semiconductors?|chips?|GPUs?|data cent(?:er|re)s?|cloud computing|"
    r"\bcloud\b|software|cybersecurity|quantum computing|robotics|memory chips?|DRAM|NAND|HBM|foundry|large language models?|"
    r"Google Play|Android|Gemini|iPhone|MacBook|App Store|Alexa|AWS|Amazon Web Services|Threads|WhatsApp|Instagram|Ray-Ban|Quest)\b", re.I)
ANNOUNCE = re.compile(
    r"\b(?:to|will)\s+(?:report|announce|release|host|hold|webcast|present|discuss|publish)\b.*?\bon\s+(?:\w+day,?\s+)?"
    r"(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|"
    r"Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?", re.I)
RESULTS = re.compile(r"\b(results|earnings)\b", re.I)
PERIOD = re.compile(r"\b((?:first|second|third|fourth|Q[1-4])[- ](?:quarter)?(?:\s+(?:and\s+)?(?:fiscal|full)[- ]year)?(?:\s+(?:fiscal\s+)?(?:year\s+)?\d{4})?|"
                    r"fiscal\s+(?:year\s+)?\d{4}|full[- ]year\s+\d{4})", re.I)
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


FOCUS_TALKS = re.compile(r"\b(in talks|in discussions|negotiat\w*|non.binding|letter of intent|proposed|rozmow\w*|negocjac\w*)\b", re.I)
FOCUS_AGREEMENT = re.compile(
    r"\b(?:signs?|signed|enter(?:s|ed)? into|announc(?:e|es|ed)|execut(?:e|es|ed)|award(?:s|ed)?)\b[^.!?]{0,80}"
    r"\b(?:agreements?|contracts?)\b|\b(?:ogłasza(?:ją|jące)?|podpis\w*)\b[^.!?]{0,80}\b(?:umow\w*|kontrakt\w*)\b", re.I)
FOCUS_PARTNERSHIP = re.compile(
    r"\b(?:partners? with|joins? forces|collaborat\w* with|co-develop\w*|strategic partnership|"
    r"współprac\w*|partnerstw\w*)\b", re.I)
FOCUS_STATEMENT = re.compile(r"\b(?:joint statement|interview with|fireside chat|wywiad|wypowiedź|oświadczenie)\b", re.I)


def focus_kind(row: dict) -> str:
    if row["kind"] == "termin":
        return ""
    if row.get("focusKind"):
        return row["focusKind"]
    title = row["title"]
    if CLAIMS.search(title):
        return ""
    if FOCUS_TALKS.search(title):
        return "talks" if re.search(r"\b(deal|agreement|funding|financing|contract|umow\w*|finansowa\w*)\b", title, re.I) else ""
    if re.search(r"\b(cancel\w*|den(?:y|ies|ied)|terminat\w*|rumou?r\w*|could|might|risks?)\b", title, re.I):
        return ""
    if FOCUS_AGREEMENT.search(title):
        return "agreement" if row["sourceRefs"][0]["role"] == "oryginał" else "talks"
    if FOCUS_PARTNERSHIP.search(title) and row["sourceRefs"][0]["role"] == "oryginał":
        return "relationship"
    if row["kind"] == "podcast" or FOCUS_STATEMENT.search(title):
        return "statement"
    if row["kind"] in ("research", "raport_branzowy") or RESULTS.search(title):
        return "report"
    if row["kind"] == "dokument" and any(t["name"] == "Handel i regulacje" for t in row["topics"]):
        return "regulation"
    return ""


def load_config(path: Path = CONFIG) -> dict:
    cfg = json.loads(path.read_text(encoding="utf-8"))
    cfg["confirmed"] = json.loads(path.with_name("tech_publications.json").read_text(encoding="utf-8"))
    cfg["relationships"] = json.loads(path.with_name("tech_relationships.json").read_text(encoding="utf-8"))["relationships"]
    apps = json.loads(path.with_name("tech_applications.json").read_text(encoding="utf-8"))
    cfg["applications"] = [{**a, "checkedAt": apps["checkedAt"]} for a in apps["applications"]]
    return cfg


def catalog() -> dict[str, dict]:
    """Spółki technologiczne z katalogu „Świat” i listy obserwowanych (bez funduszy i indeksów)."""
    observed = {c["ticker"] for c in config.WATCHLIST}
    out = {c["ticker"]: {"name": c["name"], "sector": c.get("sector", ""), "country": c.get("country", ""),
                        "region": c.get("region", ""), "observed": c["ticker"] in observed}
           for c in world.universe() if not c.get("type") and c.get("sector") not in ("ETF", "Indeks")}
    for c in config.WATCHLIST:
        out.setdefault(c["ticker"], {"name": c["name"], "sector": "Inne technologie", "country": "", "region": "", "observed": True})
    out["prywatna:OpenAI"] = {"name": "OpenAI", "sector": "AI i platformy", "country": "USA",
                             "region": "Ameryka Północna", "observed": False}
    out["marka:Shoper"] = {"name": "Shoper", "sector": "Internet i e-handel", "country": "Polska",
                           "region": "Europa", "observed": False}
    return out


def canonical(url: str) -> str:
    """Adres bez parametrów śledzących i kotwicy - podstawa klucza dokumentu."""
    p = urllib.parse.urlsplit((url or "").strip())
    q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True) if not TRACKING.match(k)]
    return urllib.parse.urlunsplit((p.scheme.lower(), p.netloc.lower(), p.path.rstrip("/"), urllib.parse.urlencode(q), ""))


def key(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:16]


def to_text(raw: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))).strip()


def strip_claims(text: str, limit: int = 300) -> str:
    """Zostawia zdania opisujące, co opublikowano; usuwa oceny, prognozy kursu, ceny docelowe i prawdopodobieństwa."""
    kept = [s for s in re.split(r"(?<=[.!?])\s+", to_text(text)) if s and not CLAIMS.search(s)]
    out = " ".join(kept)
    return out if len(out) <= limit else out[:limit].rsplit(" ", 1)[0] + "…"


def match_entities(text: str, cat: dict[str, dict]) -> list[dict]:
    """Powiązanie tylko po pełnej nazwie spółki albo po symbolu z oznaczeniem giełdy, np. (NASDAQ: MU).

    Krótkie nazwy własne (np. Arm) muszą zachować wielkość liter.
    """
    found = []
    for t, c in cat.items():
        name = c["name"]
        flags = re.I if len(name) >= 4 else 0
        if re.search(rf"(?<![A-Za-z0-9]){re.escape(name)}(?![A-Za-z0-9])", text, flags):
            found.append({"id": t, "name": name, "basis": "nazwa w materiale"})
        elif re.search(rf"\b(?:NASDAQ|NYSE|Nasdaq)\s*:\s*{re.escape(t)}\b", text):
            found.append({"id": t, "name": name, "basis": "symbol z giełdą w materiale"})
    return found


def announced_date(title: str, published: datetime | None) -> str | None:
    """Data z ogłoszenia wydawcy w tytule („… to Report … on December 17, 2026”). Bez roku - rok publikacji lub następny."""
    m = ANNOUNCE.search(title or "")
    if not m:
        return None
    month, day = MONTHS[m.group(1)[:3].lower()], int(m.group(2))
    base = published or datetime.now(timezone.utc)
    year = int(m.group(3)) if m.group(3) else base.year
    try:
        d = datetime(year, month, day).date()
        if not m.group(3) and d < base.date() - timedelta(days=7):
            d = d.replace(year=year + 1)
    except ValueError:
        return None
    return d.isoformat()


def local_to_iso(day: str, hhmm: str, tz: str) -> str:
    """Czas podany przez wydawcę w jego strefie IANA -> ISO 8601 z poprawnym przesunięciem (także przy zmianach czasu)."""
    h, m = (int(x) for x in hhmm.split(":"))
    y, mo, d = (int(x) for x in day.split("-"))
    return datetime(y, mo, d, h, m, tzinfo=ZoneInfo(tz)).isoformat()


def fetch_feed(url: str) -> list[dict]:
    import feedparser
    from urllib.request import Request, urlopen

    with urlopen(Request(url, headers=UA), timeout=8) as response:
        payload = response.read(2_000_000)
    feed = feedparser.parse(payload)
    if not feed.version or (feed.bozo and not feed.entries):
        raise RuntimeError("Wydawca nie zwrócił poprawnego kanału RSS")
    out = []
    for e in feed.entries[:40]:
        stamp = e.get("published_parsed")
        when = datetime(*stamp[:6], tzinfo=timezone.utc) if stamp else None
        out.append({"title": to_text(e.get("title", "")), "link": e.get("link", ""), "summary": e.get("summary", "") or "",
                    "published": when, "guid": e.get("id", "")})
    return out


def _ref(publisher: str, document: str, url: str, role: str, access: str, now: datetime) -> dict:
    return {"publisher": publisher, "document": document, "url": url, "role": role,
            "access": access if access in ACCESS else "Dostęp nieustalony", "checkedAt": now.isoformat()}


def from_feed(src: dict, entries: list[dict], cat: dict[str, dict], now: datetime) -> list[dict]:
    out = []
    access = src.get("access", "Publiczny")
    for e in entries:
        url = canonical(e.get("link", ""))
        title = e.get("title", "")
        if urllib.parse.urlsplit(url).scheme != "https" or not title:
            continue
        text = f"{title}. {to_text(e.get('summary', ''))}"
        if src.get("require_topic") and not TECH_TERMS.search(text):
            continue
        entities = [{"id": t, "name": cat[t]["name"], "basis": "wydawca"} for t in src.get("entities", []) if t in cat]
        if src.get("private"):
            entities.append({"id": f"prywatna:{src['private']}", "name": src["private"], "basis": "wydawca"})
        topics = [{"name": t, "basis": "profil wydawcy"} for t in src.get("topics", [])]
        for t in {cat[x["id"]]["sector"] for x in entities if x["id"] in cat and cat[x["id"]]["sector"]}:
            topics.append({"name": t, "basis": "branża spółki w katalogu"})
        mentioned = match_entities(title if entities else text, cat)
        known_ids = {entity["id"] for entity in entities}
        entities.extend(entity for entity in mentioned if entity["id"] not in known_ids)
        if src.get("require_match"):
            term = TECH_TERMS.search(text)
            if not entities and not term:
                continue  # materiał bez udokumentowanego związku z technologią
            if term:
                topics.append({"name": "Technologia", "basis": f"w materiale: „{term.group(0)}”"})
        if not entities and not topics:
            continue
        when = e.get("published")
        # opis kanału to tekst wydawcy; dla materiałów o ograniczonym dostępie publikujemy same metadane
        summary = strip_claims(e.get("summary", "")) if access == "Publiczny" else ""
        rec = {"id": "doc:" + key(url), "kind": src["kind"], "title": title, "summary": summary, "entities": entities,
               "topics": topics, "publishedAt": when.isoformat() if when else None, "scheduledAt": None,
               "status": "opublikowana", "period": (PERIOD.search(title).group(0) if PERIOD.search(title) and RESULTS.search(title) else None),
               "sourceRefs": [_ref(src["publisher"], title, url, "oryginał", access, now)], "relatedIds": [],
               "primaryId": None, "updatedAt": now.isoformat(), "history": []}
        rec["focusKind"] = focus_kind(rec)
        out.append(rec)
        day = announced_date(title, when)
        if day and src["kind"] in ("komunikat", "raport_branzowy") and entities:
            m = ANNOUNCE.search(title)
            cut = title.rfind(" on ", m.start(), m.end())  # tytuł bez daty: klucz stabilny po zmianie terminu
            what = re.sub(r"\s+", " ", title[:cut] + title[m.end():]).strip()
            out.append({"id": "termin:" + key(f"{entities[0]['id']}|{what.lower()}"), "kind": "termin", "title": title,
                        "summary": "", "entities": entities, "topics": topics, "publishedAt": None, "scheduledAt": day,
                        "status": "ogłoszony", "period": rec["period"],
                        "sourceRefs": [_ref(src["publisher"], title, url, "oryginał", access, now)],
                        "relatedIds": [rec["id"]], "primaryId": None, "updatedAt": now.isoformat(), "history": []})
            rec["relatedIds"].append(out[-1]["id"])
    return out


def from_sec(companies: list[dict], cat: dict[str, dict], now: datetime) -> list[dict]:
    """Dokumenty z SEC EDGAR dla spółek o zweryfikowanej tożsamości (CIK). Data z SEC nie ma godziny."""
    out = []
    for c in companies:
        ident = c.get("identity") or {}
        if not ident.get("verified") or c["ticker"] not in cat:
            continue
        for f in ident.get("filings", []):
            if f.get("form") not in ("8-K", "10-Q", "10-K", "S-1", "424B4"):
                continue
            ent = [{"id": c["ticker"], "name": cat[c["ticker"]]["name"], "basis": f"CIK {ident.get('cik', '')} w SEC EDGAR"}]
            sector = cat[c["ticker"]]["sector"]
            out.append({"id": "sec:" + (f.get("accession") or key(f["url"])), "kind": "dokument",
                        "title": f"{cat[c['ticker']]['name']}: formularz {f['form']} – {f['opis']}", "summary": "",
                        "entities": ent, "topics": [{"name": sector, "basis": "branża spółki w katalogu"}] if sector else [],
                        "publishedAt": f["date"], "scheduledAt": None, "status": "opublikowana", "period": None,
                        "sourceRefs": [_ref("SEC EDGAR", f"Formularz {f['form']}", f["url"], "oryginał", "Publiczny", now)],
                        "relatedIds": [], "primaryId": None, "updatedAt": now.isoformat(), "history": []})
    return out


def ny_day(rec: dict) -> str | None:
    p = rec.get("publishedAt")
    if not p:
        return None
    return p if len(p) == 10 else datetime.fromisoformat(p).astimezone(NY).date().isoformat()


def link_packages(records: dict[str, dict]) -> None:
    """Pakiet wyników: komunikat wydawcy jest kartą główną, zgłoszenie 8-K z tego samego dnia - jego dokumentem."""
    primary: dict[tuple, str] = {}
    for r in records.values():
        if r["kind"] == "komunikat" and RESULTS.search(r["title"]) and not ANNOUNCE.search(r["title"]) and r["entities"]:
            primary.setdefault((r["entities"][0]["id"], ny_day(r)), r["id"])
    for r in records.values():
        if r["kind"] != "dokument" or "8-K" not in r["title"] or not r["entities"]:
            continue
        pid = primary.get((r["entities"][0]["id"], ny_day(r)))
        if pid:
            r["primaryId"] = pid
            if pid not in r["relatedIds"]:
                r["relatedIds"].append(pid)
            if r["id"] not in records[pid]["relatedIds"]:
                records[pid]["relatedIds"].append(r["id"])


def upsert(records: dict[str, dict], new: dict, now: datetime) -> None:
    """Ponowny import nie tworzy duplikatu; zmiana treści lub terminu zostawia ślad w historii."""
    old = records.get(new["id"])
    if not old:
        records[new["id"]] = new
        return
    changes = [{"at": now.isoformat(), "field": f, "was": old.get(f)} for f in ("title", "scheduledAt", "publishedAt")
               if new.get(f) and new[f] != old.get(f)]
    old["sourceRefs"][0]["checkedAt"] = now.isoformat()
    for r in new["sourceRefs"]:
        if r["url"] not in {x["url"] for x in old["sourceRefs"]}:
            old["sourceRefs"].append(r)
    for i in new["relatedIds"]:
        if i not in old["relatedIds"]:
            old["relatedIds"].append(i)
    for field, identity in (("entities", "id"), ("topics", "name")):
        present = {item[identity] for item in old[field]}
        old[field].extend(item for item in new[field] if item[identity] not in present)
    if new.get("focusKind"):
        old["focusKind"] = new["focusKind"]
    if new["sourceRefs"][0]["role"] == "oryginał" and len(new["sourceRefs"]) > 1 and new.get("summary"):
        old["summary"] = new["summary"]
    if not changes:
        return
    old["history"] = (old.get("history") or []) + changes
    for f in ("title", "summary", "scheduledAt", "publishedAt", "period"):
        if new.get(f):
            old[f] = new[f]
    old["status"] = "przesunięty" if old["kind"] == "termin" else "skorygowana"
    old["updatedAt"] = now.isoformat()


def cancel(records: dict[str, dict], record_id: str, ref: dict, now: datetime) -> None:
    """Odwołanie terminu: zostaje w rejestrze z najnowszym stanem i linkiem do komunikatu korekty."""
    r = records[record_id]
    r["history"] = (r.get("history") or []) + [{"at": now.isoformat(), "field": "status", "was": r["status"]}]
    r["status"], r["updatedAt"] = "odwołany", now.isoformat()
    r["sourceRefs"].append(ref)


def confirmed_records(data: list[dict], cat: dict[str, dict], now: datetime) -> list[dict]:
    """Udokumentowane daty oraz wybrane publikacje z jawnym pochodzeniem."""
    kinds = {"news": "komunikat", "bank": "research", "industry": "raport_branzowy", "event": "termin", "company": "dokument"}
    rows = []
    for item in data:
        url = canonical(item["url"])
        if urllib.parse.urlsplit(url).scheme != "https":
            continue
        event_key = item.get("event_key")
        key_doc = "doc:" + key(url)
        key_term = "termin:" + key(f"{url}|{event_key}" if event_key else url)
        press = item.get("media_report", False)
        basis = "w materiale prasowym" if press else "w dokumencie źródłowym"
        ids = [item.get("company"), *item.get("also", [])]
        entities = [{"id": t, "name": cat[t]["name"], "basis": basis} for t in ids if t in cat]
        sectors = {item.get("sector"), *(cat[e["id"]]["sector"] for e in entities)}
        topics = [{"name": t, "basis": basis} for t in sorted(t for t in sectors if t)]
        sources = [_ref(item["source"], item["title"], url, "omówienie" if press else "oryginał",
                        "Omówienie w mediach" if press else "Publiczny", now)]
        for extra in item.get("references", []):
            extra_url = canonical(extra["url"])
            if urllib.parse.urlsplit(extra_url).scheme == "https":
                sources.append(_ref(extra["source"], extra["source"], extra_url, "uzupełnienie", "Publiczny", now))
        published, scheduled = item.get("published_at"), item.get("scheduled_at")
        common = {"entities": entities, "topics": topics, "period": None, "sourceRefs": sources,
                  "primaryId": None, "updatedAt": now.isoformat(), "history": [],
                  "focusKind": item.get("focus_kind")}
        if scheduled:
            rows.append({**common, "id": key_term, "kind": "termin", "title": item["title"],
                         "summary": item.get("detail", ""), "publishedAt": None, "scheduledAt": scheduled,
                         "relatedIds": [key_doc] if published else [], "status": item.get("status", "ogłoszony")})
        if published:
            rows.append({**common, "id": key_doc, "kind": "komunikat" if scheduled else kinds[item["kind"]],
                         "title": item["title"], "summary": item.get("detail", ""), "publishedAt": published,
                         "scheduledAt": None, "relatedIds": [key_term] if scheduled else [],
                         "status": item.get("status", "opublikowana")})
    return rows


def update(now: datetime, state: dict, out_path: Path, fetcher=fetch_feed, cfg: dict | None = None, force: bool = False) -> int:
    """Odświeża rejestr i zapisuje data/tech-radar.json. Zwraca liczbę rekordów w eksporcie."""
    tr = state.setdefault("techradar", {})
    tr.setdefault("records", {})
    tr.setdefault("sources", {})
    tr.setdefault("since", now.isoformat())
    last = tr.get("updated")
    worked = any(x.get("okAt") for i, x in tr["sources"].items() if i != "sec")  # po całkowitej porażce próbuj od razu
    if (not force and worked and last and tr.get("revision") == EXPORT_REVISION
            and now - datetime.fromisoformat(last) < REFRESH and out_path.exists()):
        return 0
    cfg = cfg or load_config()
    cat = catalog()
    active = {f["id"] for f in cfg["feeds"]} | {"sec"}
    tr["sources"] = {i: x for i, x in tr["sources"].items() if i in active}  # źródło usunięte z konfiguracji znika ze stanu
    general_publishers = {f["publisher"] for f in cfg["feeds"] if f.get("require_topic")}
    curated = confirmed_records(cfg.get("confirmed", []), cat, now)
    curated_ids = {row["id"] for row in curated}
    tr["records"] = {
        record_id: row for record_id, row in tr["records"].items()
        if row["kind"] not in ("komunikat", "blog")
        or not any(ref["publisher"] in general_publishers for ref in row["sourceRefs"])
        or TECH_TERMS.search(f"{row['title']}. {row.get('summary', '')}")
    }
    for src in cfg["feeds"]:
        st = tr["sources"].setdefault(src["id"], {"publisher": src["publisher"], "kind": src["kind"], "url": src["url"]})
        st.update(publisher=src["publisher"], kind=src["kind"], url=src["url"])
        try:
            got = from_feed(src, fetcher(src["url"]), cat, now)
        except Exception as exc:  # źródło padło: zostają wcześniejsze rekordy i data ostatniego sukcesu
            st["error"], st["errorAt"] = str(exc)[:160], now.isoformat()
            log.warning("Tech Radar %s: %s", src["id"], exc)
            continue
        for r in got:
            if r["id"] not in curated_ids:
                upsert(tr["records"], r, now)
        st.update(okAt=now.isoformat(), count=len([r for r in got if r["kind"] != "termin"]), error=None, errorAt=None)
    sec = tr["sources"].setdefault("sec", {"publisher": "SEC EDGAR", "kind": "dokument", "url": "https://www.sec.gov/edgar"})
    sec_status = state.get("source_status", {}).get("SEC EDGAR", "")
    if sec_status == "OK":
        got = from_sec(state.get("companies", []), cat, now)
        for r in got:
            upsert(tr["records"], r, now)
        sec.update(okAt=now.isoformat(), count=len(got), error=None, errorAt=None)
    else:
        sec["error"], sec["errorAt"] = sec_status or "nie sprawdzono", now.isoformat()
    for row in curated:
        upsert(tr["records"], row, now)
    link_packages(tr["records"])
    cut = (now - timedelta(days=KEEP_DAYS)).isoformat()[:10]
    tr["records"] = {i: r for i, r in tr["records"].items()
                     if (r.get("scheduledAt") or r.get("publishedAt") or r["updatedAt"])[:10] >= cut}
    tr["updated"] = now.isoformat()
    tr["revision"] = EXPORT_REVISION
    return export(tr, cfg, out_path, now)


def clean(rec: dict) -> dict:
    """Do publicznego pliku przechodzą wyłącznie znane pola."""
    out = {k: rec.get(k) for k in FIELDS}
    out["sourceRefs"] = [{k: r.get(k) for k in REF_FIELDS} for r in rec.get("sourceRefs", [])]
    out["entities"] = [{k: e.get(k) for k in ("id", "name", "basis")} for e in rec.get("entities", [])]
    out["topics"] = [{k: t.get(k) for k in ("name", "basis")} for t in rec.get("topics", [])]
    if any(r.get("access") != "Publiczny" for r in out["sourceRefs"] if r.get("role") == "oryginał"):
        out["summary"] = ""
    out["summary"] = strip_claims(out.get("summary") or "")
    out["focusKind"] = focus_kind(rec)
    return out


def export(tr: dict, cfg: dict, path: Path, now: datetime) -> int:
    records = sorted((clean(r) for r in tr["records"].values()),
                     key=lambda r: r.get("publishedAt") or r.get("scheduledAt") or "", reverse=True)
    doc = {"schema": SCHEMA, "generatedAt": now.isoformat(), "coverageFrom": tr["since"], "keepDays": KEEP_DAYS,
           "kinds": KINDS,
           "sources": [{"id": i, **{k: s.get(k) for k in ("publisher", "kind", "url", "okAt", "count", "error", "errorAt")}}
                       for i, s in sorted(tr["sources"].items())],
           "registry": [{"group": r["group"], "publisher": r["publisher"], "url": r.get("url"),
                         "frequency": r.get("frequency", "nieustalona"), "frequencyBasis": r.get("frequencyBasis", "nieustalona"),
                         "access": r.get("access", "Dostęp nieustalony")} for r in cfg.get("registry", [])],
           "records": records}
    doc["companies"] = catalog()
    doc["relationships"] = cfg.get("relationships", [])
    doc["applications"] = [{k: a.get(k) for k in APPLICATION_FIELDS} for a in cfg.get("applications", [])
                           if a.get("supplier") in doc["companies"] and str(a.get("url", "")).startswith("https://")]
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)  # zapis atomowy: strona nigdy nie widzi połowy pliku
    return len(records)
