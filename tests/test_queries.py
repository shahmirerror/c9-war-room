"""Synthetic end-to-end SQL checks. No external checkout is necessary."""

import duckdb

from app.api.main import Scope, scoped, summarize
from pipeline.build import SCHEMA, VIEWS


def test_cutoff_team_and_exclusion_boundaries():
    with duckdb.connect() as db:
        db.execute("SET TimeZone='UTC'")
        db.execute(SCHEMA)
        db.execute("INSERT INTO build VALUES ('test',1,now())")
        for i, end in enumerate(["2026-01-01", "2026-01-02", "2026-01-03", None]):
            db.execute(
                """INSERT INTO games VALUES
                   (?, '1', 'game', 1, '1.0','2025-12-31',?, 'League','best-of-1',
                    'a','b','b','a',NULL)""",
                [str(i), end],
            )
            db.execute(
                """INSERT INTO actions VALUES
                 (?, '1','game',7,'pick','b','Opponent','X','Strike','a1','First'),
                 (?, '1','game',8,'pick','a','Team','Y','Guard','a2','Second')""",
                [str(i), str(i)],
            )
        db.execute(VIEWS)
        s = Scope(team="a", player="a2", trigger="X", cutoff="2026-01-02T00:00:00Z")
        _, population = scoped(db, s)
        result = summarize(population, None)
        assert result["games"] == result["immediate"] == 1
        assert result["unknown_end"] == 1
        assert result["matches"][0]["key"] == ["0", "1", "game"]
        s.excluded_series = "0"
        assert summarize(scoped(db, s)[1], None)["games"] == 0
        s.excluded_series = None
        s.side = "red"
        assert scoped(db, s)[1] == []
