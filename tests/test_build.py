import json

import zstandard

from pipeline.build import ORDER, TYPES, final_games, reject


def test_compact_stream_preserves_final_state_and_resets(tmp_path):
    def event(kind, game=None, full=False):
        e = {"type": kind, "includesFullState": full}
        if game:
            e["seriesState"] = {
                "games": [{"id": game, "teams": [], "draftActions": []}]
            }
        return (
            json.dumps(
                {"occurredAt": "2026-01-01T00:00:00Z", "events": [e]},
                separators=(",", ":"),
            ).encode()
            + b"\n"
        )

    feed = (
        event("start", "old", True)
        + event("state", "first", True)
        + event("state", "delta")
        + event("grid-ended-feed", full=True)
        + event("grid-started-feed")
        + event("state", "second", True)
    )
    path = tmp_path / "sample.zst"
    path.write_bytes(zstandard.ZstdCompressor().compress(feed))
    rows = final_games(path)
    assert [(r[0], r[1]) for r in rows] == [("1", "first"), ("2", "second")]
    assert rows[0][3] and rows[1][3] is None


def test_sequence():
    draft = [
        (i, "pick" if t == "p" else "ban", side, str(i), "Name")
        for i, (t, side) in enumerate(zip(TYPES, ORDER), 1)
    ]
    assert reject(draft) is None
    assert reject(draft[:-1]) == "incomplete"
    assert reject([draft[1], *draft[1:]]) == "invalid sequence"
    draft[0] = (1, "ban", "B", "1", "Name")
    assert reject(draft) == "team order"
    draft[0] = (1, "pick", "A", "1", "Name")
    assert reject(draft) == "action order"
