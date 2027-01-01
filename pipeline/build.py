"""Build a local read-only scouting database from a separate GRID checkout."""

import argparse
import csv
import io
import json
import os
import subprocess
import tempfile
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from datetime import UTC, datetime
from pathlib import Path

import duckdb
import zstandard as zstd

PIN = "af2355877299e99b27e247951415e6fb5a40fc82"
DB = Path(os.getenv("WAR_ROOM_DB", "local/war-room.duckdb"))
ORDER = "ABABABABBAABBABABAAB"
TYPES = "bbbbbbppppppbbbbpppp"
SCHEMA = """
CREATE TABLE build(revision VARCHAR, parser INTEGER, created TIMESTAMPTZ);
CREATE TABLE games(
  series VARCHAR, session VARCHAR, game VARCHAR, number INTEGER, patch VARCHAR,
  started TIMESTAMPTZ, ended TIMESTAMPTZ, event VARCHAR, format VARCHAR,
  blue VARCHAR, red VARCHAR, first_pick VARCHAR, winner VARCHAR, rejected VARCHAR,
  PRIMARY KEY(series, session, game)
);
CREATE TABLE actions(
  series VARCHAR, session VARCHAR, game VARCHAR, seq INTEGER,
  kind VARCHAR, team VARCHAR, team_name VARCHAR, champion VARCHAR,
  name VARCHAR, player VARCHAR, player_name VARCHAR,
  PRIMARY KEY(series, session, game, seq)
);
"""
VIEWS = """
CREATE VIEW appearances AS
 SELECT a.*, g.number, g.patch, g.started, g.ended, g.event,
        CASE WHEN a.team = g.blue THEN 'blue' ELSE 'red' END AS side
 FROM actions a JOIN games g USING(series, session, game)
 WHERE a.kind='pick' AND g.rejected IS NULL;
CREATE TABLE responses AS
 SELECT a.series,a.session,a.game,a.player,a.team,a.champion AS answer,
        b.champion AS trigger_id,b.seq AS trigger_seq,a.seq AS answer_seq,
        a.seq-b.seq AS gap,b.team_name AS opponent
 FROM appearances a JOIN appearances b USING(series,session,game)
 WHERE a.team <> b.team;
CREATE UNIQUE INDEX unique_response ON responses(series,session,game,player,trigger_id);
"""


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            if row.get("title", "lol") == "lol":
                yield row


def game_key(row):
    return row["series_id"], row["session"], row["game_id"]


def final_games(path):
    """Stream compact JSONL. Keep only the last full state per feed, never deltas."""
    result = []
    session = 1
    last = end = None

    def finish():
        if last is None:
            return
        for e in reversed(json.loads(last)["events"]):
            state = e.get("seriesState")
            if e.get("includesFullState") and state and "games" in state:
                for game in state["games"]:
                    actions = sorted(
                        game.get("draftActions", []), key=lambda a: a["sequenceNumber"]
                    )
                    draft = [
                        (
                            a["sequenceNumber"],
                            a["type"],
                            a["drafter"]["id"],
                            a["draftable"]["id"],
                            a["draftable"]["name"],
                        )
                        for a in actions
                    ]
                    result.append(
                        (str(session), game["id"], draft, end, state.get("format"))
                    )
                return

    with path.open("rb") as f, zstd.ZstdDecompressor().stream_reader(f) as reader:
        for line in io.BufferedReader(reader, 1024 * 1024):
            # The starter uses compact JSON. Skip large partial states without decoding them.
            if b'"type":"grid-started-feed"' in line and last is not None:
                finish()
                session += 1
                last = end = None
            if (
                b'"type":"grid-ended-feed"' in line
                or b'"type":"tournament-ended-series"' in line
            ):
                end = json.loads(line)["occurredAt"]
            if b'"includesFullState":true' in line and b'"seriesState":' in line:
                last = line
    finish()
    return result


def reject(draft):
    if len(draft) != 20:
        return "incomplete"
    if len({a[3] for a in draft}) != 20 or [a[0] for a in draft] != list(range(1, 21)):
        return "invalid sequence"
    if "".join(a[1][0] for a in draft) != TYPES:
        return "action order"
    if "".join("A" if a[2] == draft[6][2] else "B" for a in draft) != ORDER:
        return "team order"
    return None


def collect(root, workers):
    series = list(rows(root / "lol/series.csv"))
    metadata = list(rows(root / "meta/games.csv"))
    valid = {
        game_key(g) for g in metadata if g["session_valid"] == g["finished"] == "True"
    }
    rosters = defaultdict(dict)
    for p in rows(root / "meta/rosters.csv"):
        key = game_key(p)
        if key in valid and p["participation_status"] == "active" and p["character_id"]:
            slot = p["team_id"], p["character_id"]
            if slot in rosters[key]:
                raise ValueError(f"Ambiguous assignment in {key}")
            rosters[key][slot] = p["player_id"], p["player_name"].strip()
    drafts = {}
    with ProcessPoolExecutor(max_workers=workers) as pool:
        results = pool.map(final_games, (root / s["file"] for s in series))
        for s, group in zip(series, results):
            for session, gid, draft, end, fmt in group:
                key = s["series_id"], session, gid
                if key in drafts:
                    raise ValueError(f"Duplicate game {key}")
                drafts[key] = draft, end, fmt, s["event"]
    games, actions = [], []
    for g in metadata:
        key = game_key(g)
        names = {g[t + "_id"]: g[t + "_name"].strip() for t in ("team1", "team2")}
        sides = {g[t + "_side"]: g[t + "_id"] for t in ("team1", "team2")}
        draft, end, fmt, event = drafts.get(key, ([], None, None, None))
        first = None
        reason = "invalid session or unfinished"
        if key in valid:
            picks = [(a[2], a[3]) for a in draft if a[1] == "pick"]
            if (
                len(picks) != 10
                or set(picks) != rosters[key].keys()
                or len(set(rosters[key].values())) != 10
            ):
                raise ValueError(
                    f"Unresolved picks in {key}. Verify source revision and format."
                )
            if set(names) != {a[2] for a in draft} or set(sides) != {"red", "blue"}:
                raise ValueError(f"Unknown side or team in {key}")
            reason = reject(draft)
            if not reason:
                first = draft[6][2]
                for seq, kind, team, cid, name in draft:
                    player = rosters[key][team, cid] if kind == "pick" else (None, None)
                    actions.append(
                        (*key, seq, kind, team, names[team], cid, name, *player)
                    )
        games.append(
            (
                *key,
                int(g["game_number"]),
                g["patch"],
                g["started_at"] or None,
                end,
                event,
                fmt,
                sides.get("blue"),
                sides.get("red"),
                first,
                g["winner_team_id"],
                reason,
            )
        )
    return games, actions


def build(root, output, workers=3):
    root = root.resolve()
    revision = (
        subprocess.run(
            ["git", "-C", str(root), "rev-parse", "HEAD"],
            check=False,
            capture_output=True,
            text=True,
        ).stdout.strip()
        or "unversioned"
    )
    games, actions = collect(root, workers)
    if not actions:
        raise ValueError("No standard drafts found")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        path = Path(temp) / "build.duckdb"
        with duckdb.connect(str(path)) as db:
            db.execute("SET TimeZone='UTC'")
            db.execute("BEGIN")
            db.execute(SCHEMA)
            db.execute(
                "INSERT INTO build VALUES (?,1,?)",
                [revision, datetime.now(UTC)],
            )
            # Bulk load typed columns in one statement per table.
            for table, records in [("games", games), ("actions", actions)]:
                staging = Path(temp) / f"{table}.csv"
                with staging.open("w", newline="", encoding="utf8") as f:
                    csv.writer(f).writerows(records)
                db.execute(
                    f"INSERT INTO {table} SELECT * FROM read_csv(?, header=false, all_varchar=true, delim=',')",
                    [str(staging)],
                )
            db.execute(VIEWS)
            strict = db.execute(
                "SELECT count(*) FROM games WHERE rejected IS NULL"
            ).fetchone()[0]
            pairs = db.execute("SELECT count(*) FROM responses").fetchone()[0]
            if pairs != strict * 50 or (
                revision == PIN and (len(games), strict) != (1741, 1682)
            ):
                raise ValueError(
                    "Unexpected game or response totals. Preserving previous build."
                )
            print(
                "Game audit:",
                db.execute(
                    "SELECT coalesce(rejected,'standard'), count(*) FROM games GROUP BY 1 ORDER BY 1"
                ).fetchall(),
            )
            db.execute("COMMIT")
        os.replace(path, output)
        print(f"{strict} standard drafts, {pairs} directed pairs, revision {revision}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "source",
        type=Path,
        nargs="?",
        default=os.getenv("STL_DATA_DIR", "../stl-hackathon-2026-grid-starter"),
    )
    parser.add_argument("--output", type=Path, default=DB)
    parser.add_argument("--workers", type=int, default=3)
    args = parser.parse_args()
    build(args.source, args.output, args.workers)
