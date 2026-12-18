import json

from market_reporter import enthusiasm, world


def chart(tmp_path, ticker, closes):
    rows = [[d, c, c, c, c, 1] for d, c in closes]
    (tmp_path / world.chart_name(ticker)).write_text(json.dumps({"candles": rows}), encoding="utf-8")


def test_history_counts_each_company_against_its_own_previous_close(tmp_path):
    chart(tmp_path, "AAA", [("2026-12-15", 10), ("2026-12-16", 11), ("2026-12-17", 11), ("2026-12-18", 9)])
    chart(tmp_path, "BBB", [("2026-12-15", 5), ("2026-12-17", 4), ("2026-12-18", None)])  # inny kalendarz i brak notowania
    rows = enthusiasm.history(tmp_path, ["AAA", "BBB", "BRAK"])
    assert rows == [{"d": "2026-12-16", "up": 1, "down": 0, "flat": 0},
                    {"d": "2026-12-17", "up": 0, "down": 1, "flat": 1},
                    {"d": "2026-12-18", "up": 0, "down": 1, "flat": 0}]
