"""Fictional practice must work without a GRID checkout, cache or token."""

import pytest
from fastapi.testclient import TestClient

from app.api import main
from pipeline.practice import REVISION


@pytest.fixture
def practice(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "PRACTICE", True)
    monkeypatch.setattr(main, "DB", tmp_path / "absent.duckdb")
    return TestClient(main.app)


@pytest.mark.parametrize(
    "team,player,trigger,counts,earlier,immediate",
    [
        ("harbor", "Piper", "anchor", {"Tide": 3, "Kite": 2, "Flint": 1}, ["Cove"], 3),
        (
            "summit",
            "Vale",
            "ember",
            {"Bloom": 2, "Ivy": 1, "Gale": 1, "Reed": 1},
            ["Pond", "Cliff"],
            3,
        ),
    ],
)
def test_scenarios(practice, team, player, trigger, counts, earlier, immediate):
    cat = practice.get("/api/catalog").json()
    assert cat["practice"] and cat["games"] == 32 and cat["revision"] == REVISION
    scope = {
        "team": team,
        "player": team + "-" + player,
        "trigger": trigger,
        "cutoff": "2026-05-23T20:00:00Z",
        "revision": REVISION,
    }
    r = practice.post("/api/stress", json=scope).json()
    assert (r["games"], r["exposures"], r["n"], r["immediate"]) == (
        16,
        7,
        sum(counts.values()),
        immediate,
    )
    assert {a["name"]: a["count"] for a in r["pool"]} == counts
    assert [g["name"] for g in r["earlier"]] == earlier
    for match in r["earlier"] + r["matches"]:
        evidence = practice.post(
            "/api/evidence", json={**scope, "key": match["key"]}
        ).json()
        assert (
            len(evidence) == 20
            and evidence[match["trigger_seq"] - 1]["name"].lower() == trigger
        )
    replays = practice.post("/api/replays", json=scope).json()
    assert len(replays) == 8
    assert all(
        practice.post("/api/draft", json=ex["series"]).json()["states"][-1]["finished"]
        for ex in replays
    )
    assert (
        practice.post("/api/stress", json={**scope, "revision": "other"}).status_code
        == 409
    )
