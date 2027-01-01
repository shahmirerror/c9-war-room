from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient

from app.api.main import DB, app, summarize


def example(i):
    return {
        "series": str(i),
        "session": "1",
        "game": str(i),
        "started": datetime(2026, 1, i + 1, tzinfo=UTC),
        "ended": datetime(2026, 1, i + 1, tzinfo=UTC),
        "number": 1,
        "patch": "X",
        "event": "Test",
        "side": "red",
        "name": "Alpha",
        "champion": "a",
        "seq": 9,
        "opponent": "Test",
        "trigger_seq": 8,
        "gap": 1,
    }


@pytest.mark.parametrize(
    "n,label",
    [
        (0, "No matches"),
        (1, "Examples only"),
        (2, "Examples only"),
        (3, "Limited sample"),
        (9, "Limited sample"),
        (10, "Historical sample"),
    ],
)
def test_sample_rules(n, label):
    rows = [example(i) for i in reversed(range(n))]
    got = summarize(
        rows + [dict(example(0), gap=-1), dict(example(0), ended=None)], "a"
    )
    assert got["label"] == label
    assert got["n"] == n and got["exposures"] == n + 1
    assert got["unknown_end"] == 1 and len(got["earlier"]) == 1
    assert len(got["recent"]) == (3 if n >= 3 else 0)
    if n:
        assert got["pool"][0]["count"] == n and got["pool"][0]["blocked"]


@pytest.mark.skipif(not DB.is_file(), reason="Requires local GRID build")
def test_flyquest():
    client = TestClient(app)
    cat = client.get("/api/catalog").json()
    ids = {c["name"]: c["id"] for c in cat["champions"]}
    body = {
        "team": "340",
        "player": "23645",
        "trigger": ids["Vi"],
        "cutoff": "2026-05-23T20:00:00Z",
        "excluded_series": "2953533",
    }

    def test(**change):
        r = client.post("/api/stress", json={**body, **change})
        assert r.status_code == 200, r.text
        return r.json()

    x = test()
    assert [x[k] for k in ["games", "exposures", "n", "immediate"]] == [33, 6, 5, 3]
    assert x["recent"] == ["Shen", "Shen", "Nasus"]
    assert x["earlier"][0]["name"] == "Trundle"
    assert {p["name"]: p["count"] for p in x["pool"]} == {
        "Shen": 2,
        "Nasus": 1,
        "Qiyana": 1,
        "Xin Zhao": 1,
    }
    assert test(patch="16.10")["n"] == 1
    assert test(patch="16.10")["recent"] == []
    assert test(game=5)["n"] == 0
    assert test(banned=ids["Shen"])["pool"][-1]["count"] == 2
    assert test(side="red")["n"] + test(side="blue")["n"] == 5
    assert test(cutoff="2026-05-01T00:00Z")["n"] == 2
    assert test(trigger=ids["Vi"], cutoff="2026-01-01T00:00Z")["games"] == 0
    assert test(trigger=ids["Varus"]) != x
    key = x["matches"][0]["key"]
    e = client.post("/api/evidence", json=dict(body, key=key)).json()
    assert len(e) == 20 and e[16]["name"] == "Vi" and e[17]["name"] == "Nasus"
    assert (
        client.post(
            "/api/evidence", json=dict(body, key=key, excluded_series=key[0])
        ).status_code
        == 404
    )
    assert (
        client.post("/api/stress", json=dict(body, revision="stale")).status_code == 409
    )
    assert client.post("/api/stress", json=dict(body, team="999999")).status_code == 422


def test_pool_independent_of_trigger_position_and_ban():
    earlier = dict(example(1), gap=-1)
    missing = dict(example(2), gap=None, trigger_seq=None, champion="b", name="Beta")
    unknown = dict(example(3), ended=None)
    games = [unknown, missing, earlier, example(0)]
    result = summarize(games, "a")
    assert result["games"] == 3 and result["n"] == 1
    assert [(row["name"], len(row["games"])) for row in result["history"]] == [
        ("Alpha", 2),
        ("Beta", 1),
    ]
    assert result["history"][0]["games"][0]["started"] == earlier["started"]
    assert result["history"] == summarize(games, None)["history"]
    assert not summarize([unknown], None)["history"]


@pytest.mark.skipif(not DB.is_file(), reason="Requires local GRID build")
def test_flyquest_player_history():
    client = TestClient(app)
    catalog = client.get("/api/catalog").json()
    ids = {c["name"]: c["id"] for c in catalog["champions"]}
    scope = {
        "team": "340",
        "player": "23645",
        "trigger": ids["Vi"],
        "cutoff": "2026-05-23T20:00:00Z",
        "excluded_series": "2953533",
    }

    def history(**changes):
        response = client.post("/api/stress", json={**scope, **changes})
        assert response.status_code == 200
        data = response.json()
        assert sum(len(row["games"]) for row in data["history"]) == data["games"]
        return data["history"]

    rows = history()
    assert rows == history(trigger=ids["Varus"], banned=ids["Shen"])
    assert len(rows) == 15
    assert [(r["name"], len(r["games"])) for r in rows[:4]] == [
        ("Ambessa", 4),
        ("Pantheon", 4),
        ("Jarvan IV", 3),
        ("Shen", 3),
    ]
    assert all(
        g["opponent"] and g["opponent"] != "FlyQuest" for c in rows for g in c["games"]
    )
    assert [r["name"] for r in history(patch="16.10")] == [
        "Nasus",
        "Jarvan IV",
        "Ambessa",
    ]
    assert all(
        g["side"] == "red" and g["number"] == 1
        for c in history(side="red", game=1)
        for g in c["games"]
    )
    assert history(cutoff="2000-01-01T00:00:00Z") == []
