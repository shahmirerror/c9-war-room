"""Compare the deployed browser engine with the local practice API using Node 24."""

import json
import subprocess

from fastapi.encoders import jsonable_encoder

from app.api import main
from app.api.draft import Series
from pipeline.practice import CASES, REVISION
from tools.build_demo import WEB, fixture


def check():
    data = fixture()
    requests = []
    for team, (_, player, trigger, answers) in CASES.items():
        scope = main.Scope(
            team=team,
            player=team + "-" + player,
            trigger=trigger.lower(),
            cutoff="2026-05-23T20:00:00Z",
            revision=REVISION,
        )
        for fields in (
            {},
            {"patch": "2.1"},
            {"side": "blue"},
            {"side": "red"},
            {"game": 2},
            {"excluded_series": team + "-4"},
            {"banned": answers[0].lower()},
            {"trigger": "amber"},
            {"cutoff": data["games"][-1]["ended"]},
        ):
            current = main.Scope.model_validate({**scope.model_dump(), **fields})
            expected = main.stress(current)
            expected.pop("revision")
            # Timestamps per match are compared below. Result.pool omits the API-only sort key.
            for response in expected["pool"]:
                response.pop("last")
            requests.append(["stress", current, expected])
            requests.append(["replays", current, main.replays(current)])
        for item in data["replays"][team]:
            series = Series.model_validate(item["series"])
            requests.append(["draft", series, main.draft(series)])
    script = """
      import {query} from './practice.ts';
      import {readFileSync} from 'node:fs';
      import {deepStrictEqual,throws} from 'node:assert/strict';
      const {data,requests}=JSON.parse(readFileSync(0,'utf8'));
      for (const [path,body,expected] of requests)
        deepStrictEqual(query(data,path,body),expected);
      const series=data.replays.harbor[0].series;
      series.games[1].actions[0]=series.games[0].actions[6];
      throws(()=>query(data,'draft',series),/unavailable/);
    """
    subprocess.run(
        ["node", "--input-type=module", "-e", script],
        input=json.dumps(jsonable_encoder({"data": data, "requests": requests})),
        text=True,
        cwd=WEB / "app",
        check=True,
    )
    print(
        f"{len(requests)} browser/API comparisons passed, plus illegal carryover rejection."
    )


if __name__ == "__main__":
    check()
