"""Local-only pre-match scouting. Serve on loopback, never as a public data API."""

from collections import Counter
from contextlib import contextmanager
from os import environ
from pathlib import Path
from typing import Literal

import duckdb
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.api.draft import Series, historical_series, replay
from app.api.practice_art import emblem
from pipeline.art import ART
from pipeline.build import DB
from pipeline.practice import HOME, practice_db

PRACTICE = environ.get("WAR_ROOM_MODE") == "practice"

app = FastAPI(title="C9 War Room")


class Scope(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=100)
    team: str
    player: str
    trigger: str
    cutoff: AwareDatetime
    excluded_series: str | None = None
    patch: str | None = None
    game: int | None = Field(default=None, ge=1, le=5)
    side: Literal["red", "blue"] | None = None
    revision: str | None = None
    banned: str | None = None


class Evidence(Scope):
    key: tuple[str, str, str]


@contextmanager
def connect():
    if PRACTICE:
        with practice_db().cursor() as db:
            db.execute("SET TimeZone='UTC'")
            yield db
        return
    if not DB.exists():
        raise HTTPException(
            503, "Run uv run python -m pipeline.build PATH_TO_GRID, then reload."
        )
    with duckdb.connect(str(DB), read_only=True) as db:
        db.execute("SET TimeZone='UTC'")
        yield db


def records(db, sql, params=()):
    result = db.execute(sql, params)
    names = [c[0] for c in result.description]
    return [dict(zip(names, r, strict=True)) for r in result.fetchall()]


@app.get("/api/catalog")
def catalog():
    with connect() as db:
        build = records(db, "SELECT * FROM build")[0]
        return {
            **build,
            "practice": PRACTICE,
            "teams": records(
                db,
                "SELECT team id, arg_max(team_name, started) AS name FROM appearances GROUP BY team ORDER BY name",
            ),
            "players": records(
                db,
                "SELECT team,player id,arg_max(player_name,started) AS name FROM appearances GROUP BY team,player ORDER BY name",
            ),
            "champions": records(
                db,
                "SELECT champion id, max(name) AS name FROM actions GROUP BY champion ORDER BY name",
            ),
            "patches": [
                r[0]
                for r in db.execute(
                    "SELECT patch FROM appearances GROUP BY patch ORDER BY max(started) DESC"
                ).fetchall()
            ],
            "games": db.execute(
                "SELECT count(*) FROM games WHERE rejected IS NULL"
            ).fetchone()[0],
            "last": db.execute(
                "SELECT max(ended) FROM games WHERE rejected IS NULL"
            ).fetchone()[0],
        }


def scoped(db, s):
    revision = db.execute("SELECT revision FROM build").fetchone()[0]
    if s.revision and revision != s.revision:
        raise HTTPException(409, "The data revision changed. Reload the catalog.")
    if s.trigger == s.banned:
        raise HTTPException(422, "The trigger cannot also be the proposed ban.")
    if not db.execute(
        "SELECT 1 FROM appearances WHERE team=? AND player=? LIMIT 1",
        [s.team, s.player],
    ).fetchone():
        raise HTTPException(422, "Choose a player who appeared on this team.")
    for cid in (s.trigger, s.banned):
        if (
            cid is not None
            and not db.execute(
                "SELECT 1 FROM actions WHERE champion=? LIMIT 1", [cid]
            ).fetchone()
        ):
            raise HTTPException(422, "Unknown champion.")
    filters = ["team=?", "player=?"]
    params = [s.team, s.player]
    for column, op, value in [
        ("series", "<>", s.excluded_series),
        ("patch", "=", s.patch),
        ("number", "=", s.game),
        ("side", "=", s.side),
    ]:
        if value is not None:
            filters.append(column + op + "?")
            params.append(value)
    population = records(
        db,
        f"""
      SELECT a.series,a.session,a.game,a.started,a.ended,a.number,a.patch,a.event,a.side,
             a.name,a.champion,a.seq,other.opponent,r.trigger_seq,r.gap
      FROM (SELECT * FROM appearances WHERE {" AND ".join(filters)}) a
      LEFT JOIN (
          SELECT series,session,game,team,max(team_name) AS opponent
          FROM appearances GROUP BY ALL
      ) other ON other.series=a.series AND other.session=a.session
        AND other.game=a.game AND other.team<>a.team
      LEFT JOIN responses r ON r.series=a.series AND r.session=a.session
        AND r.game=a.game AND r.player=a.player AND r.trigger_id=?
      WHERE a.ended < ? OR a.ended IS NULL
      ORDER BY a.started DESC,a.series,a.session,a.game
      """,
        [*params, s.trigger, s.cutoff],
    )
    return revision, population


def champion_history(eligible):
    """Count all final assignments, including drafts without the trigger."""
    by_champion = {}
    for game in eligible:  # scoped() returns most recent first
        cid = game["champion"]
        item = by_champion.setdefault(
            cid,
            {
                "id": cid,
                "name": game["name"],
                "games": [],
            },
        )
        item["games"].append(
            {
                key: game[key]
                for key in ("started", "number", "patch", "side", "opponent", "seq")
            }
        )
    return sorted(
        by_champion.values(),
        key=lambda c: (
            -len(c["games"]),
            -c["games"][0]["started"].timestamp(),
            c["id"],
        ),
    )


def summarize(population, ban):
    eligible = [g for g in population if g["ended"] is not None]
    exposed = [g for g in eligible if g["gap"] is not None]
    answers = [g for g in exposed if g["gap"] > 0]
    earlier = [g for g in exposed if g["gap"] < 0]
    counts = Counter(g["champion"] for g in answers)
    n = len(answers)

    def info(g):
        return {
            "key": [g["series"], g["session"], g["game"]],
            **{
                k: g[k]
                for k in (
                    "started",
                    "number",
                    "patch",
                    "event",
                    "side",
                    "name",
                    "champion",
                    "seq",
                    "opponent",
                    "trigger_seq",
                    "gap",
                )
            },
        }

    pool = []
    for cid, total in counts.items():
        rows = [g for g in answers if g["champion"] == cid]
        pool.append(
            {
                "id": cid,
                "name": rows[0]["name"],
                "count": total,
                "last": rows[0]["started"],
                "blocked": cid == ban,
                "immediate": sum(g["gap"] == 1 for g in rows),
            }
        )
    pool.sort(
        key=lambda r: (r["blocked"], -r["count"], -r["last"].timestamp(), r["id"])
    )
    return {
        "games": len(eligible),
        "history": champion_history(eligible),
        "unknown_end": len(population) - len(eligible),
        "exposures": len(exposed),
        "n": n,
        "immediate": sum(g["gap"] == 1 for g in answers),
        "label": "No matches"
        if not n
        else "Examples only"
        if n < 3
        else "Limited sample"
        if n < 10
        else "Historical sample",
        "pool": pool,
        "matches": [info(g) for g in answers],
        "earlier": [info(g) for g in earlier],
        "recent": [g["name"] for g in reversed(answers[:3])] if n >= 3 else [],
    }


@app.post("/api/stress")
def stress(s: Scope):
    with connect() as db:
        rev, results = scoped(db, s)
        return {"revision": rev, **summarize(results, s.banned)}


@app.post("/api/evidence")
def evidence(s: Evidence):
    with connect() as db:
        _, population = scoped(db, s)
        if not any(
            (g["series"], g["session"], g["game"]) == s.key
            and g["ended"]
            and g["gap"] is not None
            for g in population
        ):
            raise HTTPException(404, "No evidence in this scope.")
        return records(
            db,
            "SELECT seq, kind, team, team_name, name FROM actions WHERE series=? AND session=? AND game=? ORDER BY seq",
            s.key,
        )


def draft_catalog(db, revision):
    if revision != db.execute("SELECT revision FROM build").fetchone()[0]:
        raise HTTPException(409, "Draft data changed. Reload the catalog.")
    return {
        r[0] for r in db.execute("SELECT DISTINCT champion FROM actions").fetchall()
    }


@app.post("/api/draft")
def draft(series: Series):
    with connect() as db:
        champions = draft_catalog(db, series.revision)
    try:
        return replay(series, champions)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


SERIES_SQL = """
SELECT series, number, format, blue, red, first_pick, winner, started,
       list(champion ORDER BY seq) picks, list(team ORDER BY seq) actors,
       list(kind ORDER BY seq) kinds, list(seq ORDER BY seq) steps
FROM games JOIN actions USING(series,session,game)
WHERE rejected IS NULL AND format IN ('best-of-3','best-of-5')
"""


@app.post("/api/replays")
def replays(scope: Scope):
    # Historical examples are independent of player and patch filters. Only
    # completed C9 series before the scouting cutoff can seed a new branch.
    home = HOME if PRACTICE else "47351"
    with connect() as db:
        champions = draft_catalog(db, scope.revision)
        rows = records(
            db,
            SERIES_SQL
            + """
          AND ((blue=? AND red=?) OR (red=? AND blue=?))
          AND ended < ? AND series IS DISTINCT FROM ?
          GROUP BY ALL ORDER BY series,number""",
            [home, scope.team, home, scope.team, scope.cutoff, scope.excluded_series],
        )
    grouped = {}
    for row in rows:
        grouped.setdefault(row["series"], []).append(row)
    examples = []
    for key, games in grouped.items():
        try:
            reviewed = historical_series(games, home, scope.revision, champions)
        except ValueError:
            continue
        examples.append(
            {"id": key, "date": games[0]["started"], "series": reviewed["series"]}
        )
    return sorted(examples, key=lambda x: x["date"], reverse=True)


if PRACTICE:
    app.get("/art/{asset}")(emblem)

    @app.get("/observer", include_in_schema=False)
    def observer():
        return FileResponse(
            Path(__file__).resolve().parents[2] / "docs" / "SESSION-LOG.html"
        )
elif ART.exists():
    app.mount("/art", StaticFiles(directory=ART))
web = Path(__file__).resolve().parents[1] / "web/out"
if web.exists():
    app.mount("/", StaticFiles(directory=web, html=True))
