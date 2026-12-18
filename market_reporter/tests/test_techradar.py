"""Kryteria odbioru widoku „Co opublikowano” (specyfikacja radaru informacji)."""
import json
from datetime import datetime, timezone

import pytest

from market_reporter import techradar as tr

NOW = datetime(2026, 12, 17, 22, tzinfo=timezone.utc)
CAT = {"MU": {"name": "Micron", "sector": "Półprzewodniki"}, "NVDA": {"name": "Nvidia", "sector": "Półprzewodniki"},
       "ANT": {"name": "Anthropic", "sector": "AI i platformy"}}
MICRON = {"id": "micron", "publisher": "Micron Investor Relations", "url": "https://ir/rss", "kind": "komunikat", "entities": ["MU"]}


def entry(title, link, summary="", when=NOW):
    return {"title": title, "link": link, "summary": summary, "published": when}


def cfg(*feeds):
    return {"feeds": list(feeds), "registry": [{"group": "bank", "publisher": "Goldman Sachs"}]}


def run(tmp_path, state, feeds, data, now=NOW):
    def fetcher(url):
        got = data[url]
        if isinstance(got, Exception):
            raise got
        return got
    tr.update(now, state, tmp_path / "tech-radar.json", fetcher, cfg(*feeds), force=True)
    return json.loads((tmp_path / "tech-radar.json").read_text(encoding="utf-8"))


def test_macro_and_bank_earnings_stay_out(tmp_path, monkeypatch):
    monkeypatch.setattr(tr, "catalog", lambda: CAT)
    bank = {"id": "b", "publisher": "Bank", "url": "b", "kind": "podcast", "require_match": True, "access": "Publiczny"}
    doc = run(tmp_path, {}, [bank], {"b": [entry("Fed holds rates as inflation cools", "https://b/1"),
                                           entry("Bank reports record quarterly profit", "https://b/2"),
                                           entry("What the AI build-out means for power demand", "https://b/3")]})
    assert [r["title"] for r in doc["records"]] == ["What the AI build-out means for power demand"]
    assert doc["records"][0]["kind"] == "podcast" and "AI" in doc["records"][0]["topics"][0]["basis"]


def test_micron_announced_date_and_results_package(tmp_path, monkeypatch):
    monkeypatch.setattr(tr, "catalog", lambda: CAT)
    # sam wpis agregatora (Yahoo, techniczna 22:00) nie tworzy terminu w nowym widoku
    state = {"calendar": [{"date": "2026-12-17T22:00:00+01:00", "title": "Wyniki kwartalne: MU", "type": "earnings", "ticker": "MU"}]}
    doc = run(tmp_path, state, [MICRON], {"https://ir/rss": []})
    assert not [r for r in doc["records"] if r["kind"] == "termin"]
    # ogłoszenie IR z samą datą -> termin bez godziny
    ann = entry("Micron Technology to Report Fiscal First Quarter Results on December 17, 2026", "https://ir/a?utm_source=x",
                when=datetime(2026, 12, 1, 21, tzinfo=timezone.utc))
    doc = run(tmp_path, state, [MICRON], {"https://ir/rss": [ann]})
    term = [r for r in doc["records"] if r["kind"] == "termin"]
    assert len(term) == 1 and term[0]["scheduledAt"] == "2026-12-17" and term[0]["status"] == "ogłoszony"
    assert term[0]["sourceRefs"][0]["url"] == "https://ir/a" and term[0]["sourceRefs"][0]["role"] == "oryginał"
    # wyniki + zgłoszenie 8-K z tego samego dnia: jedna karta główna, dokument podpięty
    state["source_status"] = {"SEC EDGAR": "OK"}
    state["companies"] = [{"ticker": "MU", "identity": {"verified": True, "cik": "0000723125", "filings": [
        {"form": "8-K", "opis": "Raport bieżący", "date": "2026-12-17", "url": "https://sec/8k", "accession": "000072312526000001"}]}}]
    res = entry("Micron Technology, Inc. Reports Results for the First Quarter of Fiscal 2027", "https://ir/r", "Revenue was $X.",
                when=datetime(2026, 12, 17, 21, 5, tzinfo=timezone.utc))
    doc = run(tmp_path, state, [MICRON], {"https://ir/rss": [ann, res]})
    by = {r["id"]: r for r in doc["records"]}
    sec = by["sec:000072312526000001"]
    main = by[sec["primaryId"]]
    assert main["title"].startswith("Micron Technology, Inc. Reports") and sec["id"] in main["relatedIds"]
    assert len([r for r in doc["records"] if not r["primaryId"] and r["kind"] != "termin"]) == 2  # ogłoszenie i wyniki


def test_reimport_keeps_count_and_reschedule_keeps_id(tmp_path, monkeypatch):
    monkeypatch.setattr(tr, "catalog", lambda: CAT)
    state = {}
    a = entry("Micron to Host Investor Day on March 3, 2027", "https://ir/day")
    n1 = len(run(tmp_path, state, [MICRON], {"https://ir/rss": [a]})["records"])
    n2 = len(run(tmp_path, state, [MICRON], {"https://ir/rss": [a]})["records"])
    assert n1 == n2 == 2
    moved = entry("Micron to Host Investor Day on March 10, 2027", "https://ir/day-new")
    doc = run(tmp_path, state, [MICRON], {"https://ir/rss": [a, moved]})
    term = [r for r in doc["records"] if r["kind"] == "termin"]
    assert len(term) == 1 and term[0]["scheduledAt"] == "2027-03-10" and term[0]["status"] == "przesunięty"
    assert term[0]["history"][-1]["was"] == "2027-03-03" and len(term[0]["sourceRefs"]) == 2
    tr.cancel(state["techradar"]["records"], term[0]["id"], {"publisher": "Micron", "document": "Odwołanie", "url": "https://ir/c",
                                                             "role": "dokument uzupełniający", "access": "Publiczny"}, NOW)
    assert state["techradar"]["records"][term[0]["id"]]["status"] == "odwołany"


def test_research_access_and_claims_do_not_leak(tmp_path, monkeypatch):
    monkeypatch.setattr(tr, "catalog", lambda: CAT)
    note = {"id": "ms", "publisher": "Morgan Stanley", "url": "ms", "kind": "research", "require_match": True, "access": "Dla klientów"}
    pub = {"id": "gs", "publisher": "Goldman Sachs", "url": "gs", "kind": "research", "require_match": True, "access": "Publiczny"}
    text = ("The report measures data center spending across 40 companies in 2026. We rate Nvidia overweight with a $300 price target. "
            "Shares could surge 40% and the probability of a rally is 70%. The survey covered 1,200 consumers in the US.")
    doc = run(tmp_path, {}, [note, pub], {"ms": [entry("Semiconductors: weekly note", "https://ms/n", text)],
                                          "gs": [entry("AI data center spending survey", "https://gs/n", text)]})
    by = {r["sourceRefs"][0]["publisher"]: r for r in doc["records"]}
    assert by["Morgan Stanley"]["summary"] == "" and by["Morgan Stanley"]["sourceRefs"][0]["access"] == "Dla klientów"
    public = by["Goldman Sachs"]["summary"]
    assert "measures data center spending" in public and "1,200 consumers" in public
    raw = (tmp_path / "tech-radar.json").read_text(encoding="utf-8")
    for banned in ("price target", "overweight", "probability", "could surge"):
        assert banned not in raw
    assert set(doc["records"][0]) == set(tr.FIELDS)  # tylko znane pola
    assert not [r for r in doc["records"] if r["kind"] == "termin"]  # brak cyklu „co poniedziałek” bez ogłoszenia


def test_identity_needs_name_or_exchange_symbol():
    assert tr.match_entities("ANT Group expands payments in Asia", CAT) == []  # inny podmiot o tym samym skrócie
    assert [e["id"] for e in tr.match_entities("Anthropic signs compute deal", CAT)] == ["ANT"]
    assert [e["id"] for e in tr.match_entities("Memory maker (NASDAQ: MU) opens fab", CAT)] == ["MU"]
    assert tr.match_entities("MU football team wins", CAT) == []


def test_source_failure_keeps_records_and_last_success(tmp_path, monkeypatch):
    monkeypatch.setattr(tr, "catalog", lambda: CAT)
    state = {"source_status": {"SEC EDGAR": "OK"}, "companies": [{"ticker": "MU", "identity": {"verified": True, "cik": "1", "filings": [
        {"form": "10-Q", "opis": "Raport kwartalny", "date": "2026-12-10", "url": "https://sec/q", "accession": "A1"}]}}]}
    run(tmp_path, state, [MICRON], {"https://ir/rss": [entry("Micron opens fab", "https://ir/f")]})
    state["source_status"]["SEC EDGAR"] = "Błąd: HTTP Error 403: Forbidden"
    later = datetime(2026, 12, 18, 9, tzinfo=timezone.utc)
    doc = run(tmp_path, state, [MICRON], {"https://ir/rss": RuntimeError("HTTP 500")}, now=later)
    assert {r["id"][:4] for r in doc["records"]} == {"sec:", "doc:"}
    src = {s["id"]: s for s in doc["sources"]}
    assert "403" in src["sec"]["error"] and src["sec"]["okAt"].startswith("2026-12-17")
    assert src["micron"]["error"] == "HTTP 500" and src["micron"]["okAt"].startswith("2026-12-17")


def test_new_york_time_across_dst_mismatch_weeks():
    # 9-28 marca 2026 i 25 października - 1 listopada 2026: USA i Polska mają inną różnicę czasu niż zwykle
    assert tr.local_to_iso("2026-03-16", "16:30", "America/New_York") == "2026-03-16T16:30:00-04:00"
    assert tr.local_to_iso("2026-03-02", "16:30", "America/New_York") == "2026-03-02T16:30:00-05:00"
    assert tr.local_to_iso("2026-10-27", "16:30", "America/New_York") == "2026-10-27T16:30:00-04:00"
    assert tr.announced_date("Company to Report Results on Jan. 5", datetime(2026, 12, 20, tzinfo=timezone.utc)) == "2027-01-05"
    assert tr.canonical("HTTPS://IR.Example.com/a/?utm_source=x&id=7#top") == "https://ir.example.com/a?id=7"


def test_request_headers_are_ascii():
    for k, v in tr.UA.items():
        (k + v).encode("latin-1")  # nagłówki HTTP nie przyjmują polskich znaków
    assert (k + v).isascii()


def test_official_nasdaq_announcement_and_effective_date_are_distinct(tmp_path):
    cfg = tr.load_config()
    cfg["feeds"] = []
    state = {}
    path = tmp_path / "tech-radar.json"
    now = datetime(2026, 12, 17, 22, tzinfo=timezone.utc)
    tr.update(now, state, path, cfg=cfg, force=True)
    doc = json.loads(path.read_text())
    records = [r for r in doc["records"] if r["title"] == "Anthropic — wejście do Nasdaq-100"]
    event = next(r for r in records if r["kind"] == "termin")
    announcement = next(r for r in records if r["kind"] == "komunikat")
    assert event["scheduledAt"] == "2026-12-21" and event["publishedAt"] is None
    assert announcement["publishedAt"] == "2026-12-03" and announcement["scheduledAt"] is None
    assert event["relatedIds"] == [announcement["id"]] and announcement["relatedIds"] == [event["id"]]
    assert event["entities"][0]["id"] == "ANT"
    assert doc["companies"]["ANT"]["country"] == "USA"
    assert any("AAPL" in (r["from"], r["to"]) for r in doc["relationships"])
    tr.update(now, state, path, cfg=cfg, force=True)
    assert len(json.loads(path.read_text())["records"]) == len(doc["records"])


def test_failed_rss_response_is_not_reported_as_success(monkeypatch):
    from io import BytesIO

    monkeypatch.setattr("urllib.request.urlopen", lambda *args, **kw: BytesIO(b"<html>not an RSS feed</html>"))
    with pytest.raises(RuntimeError, match="poprawnego kanału"):
        tr.fetch_feed("https://publisher.example/rss")
    assert tr.UA["User-Agent"].isascii()


def test_general_company_newsroom_can_require_technology_topic():
    source = {"publisher": "Example", "kind": "komunikat", "entities": ["NVDA"], "require_topic": True}
    entries = [entry("Visiting city parks", "https://example.test/parks"),
               entry("The latest semiconductor release", "https://example.test/chip")]
    assert [r["title"] for r in tr.from_feed(source, entries, CAT, NOW)] == ["The latest semiconductor release"]


def test_stored_nontech_publication_is_removed_when_audience_filter_changes(tmp_path):
    source = {"id": "test", "publisher": "Example", "url": "https://example.test/rss", "kind": "komunikat", "entities": ["NVDA"]}
    state = {}
    local_entries = {"https://example.test/rss": [entry("City park grant", "https://example.test/parks")]}
    initial = run(tmp_path, state, [source], local_entries)
    assert len(initial["records"]) == 1
    updated = run(tmp_path, state, [{**source, "require_topic": True}], {"https://example.test/rss": []})
    assert updated["records"] == []


def test_curated_agenda_preserves_distinct_dates_and_attributes_press_items(tmp_path, monkeypatch):
    monkeypatch.setattr(tr, "catalog", lambda: CAT)
    config = cfg()
    config["confirmed"] = tr.load_config()["confirmed"]
    now = datetime(2026, 12, 18, 8, tzinfo=timezone.utc)
    out = tmp_path / "tech-radar.json"
    tr.update(now, {}, out, cfg=config, force=True)
    records = json.loads(out.read_text(encoding="utf-8"))["records"]
    anth = [r for r in records if any(e["id"] == "ANT" for e in r["entities"])]
    lockups = [r for r in anth if r["status"] == "termin z prospektu"]
    assert {r["scheduledAt"] for r in lockups} == {"2026-12-15", "2027-01-05"}
    assert len({r["id"] for r in lockups}) == 2
    assert len({r["sourceRefs"][0]["url"] for r in lockups}) == 1
    assert all(r["sourceRefs"][0]["role"] == "oryginał" for r in lockups)

    bank = next(r for r in anth if r["status"] == "według prasy")
    assert bank["kind"] == "research" and bank["publishedAt"] == "2026-12-14"
    assert bank["sourceRefs"][0]["role"] == "omówienie"
    assert len(bank["sourceRefs"]) == 2
    financing = next(r for r in anth if r["status"] == "doniesienie o rozmowach")
    assert financing["publishedAt"] == "2026-12-16" and financing["scheduledAt"] is None
    assert {e["id"] for e in financing["entities"]} == {"ANT", "NVDA"}
    assert next(r for r in anth if r["status"] == "data z kalendarza sesji")["scheduledAt"] == "2026-12-18"


def test_focus_reads_confirmed_agreements_and_labels_talks(tmp_path, monkeypatch):
    catalog = {**CAT, "ARM": {"name": "Arm Holdings", "sector": "Półprzewodniki"}}
    monkeypatch.setattr(tr, "catalog", lambda: catalog)
    arm = {**MICRON, "id": "arm", "entities": ["ARM"]}
    rows = [
        entry("Arm and Anthropic sign hardware agreement", "https://ir/agreement"),
        entry("Arm in talks with Nvidia on chip financing", "https://ir/talks"),
        entry("Arm denies it signed an agreement with Nvidia", "https://ir/denial"),
        entry("Interview with the head of engineering", "https://ir/interview"),
    ]
    doc = run(tmp_path, {}, [arm], {"https://ir/rss": rows})
    by_url = {row["sourceRefs"][0]["url"]: row for row in doc["records"]}
    signed, talks = by_url[rows[0]["link"]], by_url[rows[1]["link"]]
    assert signed["focusKind"] == "agreement"
    assert {e["id"] for e in signed["entities"]} == {"ARM", "ANT"}
    assert talks["focusKind"] == "talks"
    assert by_url[rows[2]["link"]]["focusKind"] == ""
    assert by_url[rows[3]["link"]]["focusKind"] == "statement"


def test_applications_are_sourced_and_whitelisted(tmp_path):
    cfg = tr.load_config()
    cfg["applications"].append({"id": "x", "supplier": "NIEZNANY", "technology": "t", "industry": "i", "user": "u",
                                "use": "", "status": "", "date": None, "source": "s", "url": "https://example.com/"})
    cfg["applications"][0]["prognoza"] = "wzrost"
    out = tmp_path / "tech-radar.json"
    tr.export({"records": {}, "sources": {}, "since": "2026-12-01"}, cfg, out, datetime(2026, 12, 18, tzinfo=timezone.utc))
    apps = json.loads(out.read_text(encoding="utf-8"))["applications"]
    assert len(apps) >= 10 and all(a["url"].startswith("https://") and a["source"] and a["checkedAt"] for a in apps)
    assert not any(a["supplier"] == "NIEZNANY" or "prognoza" in a for a in apps)
    assert any(a["user"] == "BYD" and a["supplier"] == "NVDA" and a["industry"] == "Motoryzacja" for a in apps)
