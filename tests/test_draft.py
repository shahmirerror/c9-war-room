from collections import defaultdict

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.api.draft import Game, Series, historical_series, replay
from app.api.main import DB, SERIES_SQL, app, connect, draft_catalog, records

CHAMPS = [str(i) for i in range(100)]


def complete(i, winner="home"):
    return Game(actions=CHAMPS[i * 20 : i * 20 + 20], winner=winner)


def review(*games, best_of=3):
    return replay(
        Series(revision="test", games=list(games), best_of=best_of), set(CHAMPS)
    )["states"]


def test_first_pick_independent_of_blue_and_turn_order():
    state = review(Game(blue="home", first="away"))[0]
    turns = state["turns"]
    assert "".join(t["kind"][0] for t in turns) == "bbbbbbppppppbbbbpppp"
    assert "".join(t["actor"][0] for t in turns) == "ahahahahhaahhahahaah"
    assert turns[6] == {"kind": "pick", "actor": "away"}
    with pytest.raises(ValidationError):
        Game(actions=[{"actor": "away", "kind": "pick", "id": "6"}])


def test_fearless_carry_and_reset():
    g1, g2 = review(complete(0), Game(actions=["0", "1"]))
    assert len(g1["locks"]) == 20
    assert len(g2["locks"]) == 12
    assert g2["locks"]["0"]["game"] == 2
    assert g2["locks"]["6"] == {"actor": "home", "kind": "pick", "turn": 7, "game": 1}
    assert g2["locks"]["7"]["actor"] == "away"
    assert "2" not in g2["locks"]
    for previous in ("6", "7"):
        for turn in (0, 1, 6, 7):
            with pytest.raises(ValueError, match="game 1 pick"):
                review(complete(0), Game(actions=CHAMPS[20 : 20 + turn] + [previous]))


@pytest.mark.parametrize(
    "actions,reason",
    [
        (["0", "0"], "repeats"),
        (["unknown"], "Unknown champion"),
        (["0", "1", "2", "3", "4", "5", "0"], "game 1 ban"),
    ],
)
def test_illegal_transitions(actions, reason):
    with pytest.raises(ValueError, match=reason):
        review(Game(actions=actions))


def test_series_completion_and_winner_rules():
    with pytest.raises(ValueError, match="20 actions"):
        review(Game(winner="home"))
    with pytest.raises(ValueError, match="Record a winner"):
        review(complete(0, None), Game())
    with pytest.raises(ValueError, match="already has a winner"):
        review(complete(0), complete(1), Game())
    with pytest.raises(ValidationError):
        Game(actions=CHAMPS[:21])
    for n in [3, 5]:
        games = [complete(i, "away" if i % 2 else "home") for i in range(n)]
        states = review(*games, best_of=n)
        assert not any(s["finished"] for s in states[:-1])
        assert states[-1]["finished"] and states[-1]["score"]["home"] == n // 2 + 1
        assert len(states[-1]["locks"]) == 10 * (n + 1)
        assert states[0]["score"] == {"home": 1, "away": 0}


@pytest.mark.skipif(not DB.is_file(), reason="Requires local GRID build")
def test_snapshot_series_replay():
    with connect() as db:
        revision = db.execute("SELECT revision FROM build").fetchone()[0]
        champs = draft_catalog(db, revision)
        series = defaultdict(list)
        for row in records(db, SERIES_SQL + " GROUP BY ALL ORDER BY series,number"):
            series[row["series"]].append(row)
    accepted = 0
    for rows in series.values():
        try:
            historical_series(rows, rows[0]["blue"], revision, champs)
        except ValueError as exc:
            assert str(exc) in {"Incomplete series.", "Invalid game sequence."}
        else:
            accepted += 1
    assert accepted == 543
    rows = series["2911126"]
    rows[0]["actors"][0] = "wrong"
    with pytest.raises(ValueError, match="Invalid action order"):
        historical_series(rows, "47351", revision, champs)


@pytest.mark.skipif(not DB.is_file(), reason="Requires local GRID build")
def test_replay_cutoff_exclusion_and_draft_validation():
    client = TestClient(app)
    cat = client.get("/api/catalog").json()
    params = {
        "revision": cat["revision"],
        "team": "340",
        "player": "23645",
        "trigger": cat["champions"][0]["id"],
        "cutoff": "2026-05-23T20:00:00Z",
    }
    examples = client.post("/api/replays", json=params).json()
    assert examples[0]["id"] == "2911126"
    excluded = client.post(
        "/api/replays", json={**params, "excluded_series": "2911126"}
    ).json()
    assert excluded == examples[1:]
    body = examples[0]["series"]
    assert client.post("/api/draft", json=body).json()["states"][-1]["finished"]
    assert (
        client.post("/api/draft", json={**body, "revision": "old"}).status_code == 409
    )
    actions = body["games"][0]["actions"]
    actions[1] = actions[0]
    assert client.post("/api/draft", json=body).status_code == 422
