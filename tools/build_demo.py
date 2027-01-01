"""Build a self-contained static practice site in a new directory."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.encoders import jsonable_encoder

from app.api import main
from app.api.practice_art import emblem
from pipeline.build import ORDER, TYPES
from pipeline.practice import CASES, REVISION, scrims

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "app/web"
VIDEO_SHA = "8eb28080d631c27582913d8e8a6adbb707646849f07c52440024d0a6911cbcd3"


def fixture():
    if not main.PRACTICE:
        raise RuntimeError("Set WAR_ROOM_MODE=practice before running the exporter.")
    catalog = main.catalog()
    assert catalog["practice"] and catalog["revision"] == REVISION
    catalog.pop("created")
    games = []
    for game, actions in scrims():
        games.append(
            {
                "key": game[:3],
                "number": game[3],
                "patch": game[4],
                "started": game[5],
                "ended": game[6],
                "event": game[7],
                "blue": game[9],
                "actions": [
                    {
                        "seq": a[3],
                        "kind": a[4],
                        "team": a[5],
                        "team_name": a[6],
                        "champion": a[7],
                        "name": a[8],
                        "player": a[9],
                    }
                    for a in actions
                ],
            }
        )
    examples = {}
    for team, (_, player, trigger, _) in CASES.items():
        examples[team] = main.replays(
            main.Scope(
                team=team,
                player=team + "-" + player,
                trigger=trigger.lower(),
                cutoff="2026-05-23T20:00:00Z",
                revision=REVISION,
            )
        )
    games.sort(key=lambda g: (g["started"], g["key"]), reverse=True)
    return jsonable_encoder(
        {
            "catalog": catalog,
            "games": games,
            "order": ORDER,
            "types": TYPES,
            "replays": examples,
        }
    )


def build(target, video):
    if hashlib.sha256(video.read_bytes()).hexdigest() != VIDEO_SHA:
        raise ValueError("Use the reviewed narrated synthetic recording.")
    data = fixture()
    if len(data["games"]) != 32 or not data["catalog"]["practice"]:
        raise ValueError("Unexpected practice dataset.")
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        for name in [
            "package.json",
            "package-lock.json",
            "tsconfig.json",
            "next.config.mjs",
            "next-env.d.ts",
        ]:
            shutil.copyfile(WEB / name, work / name)
        (work / "app").mkdir()
        for path in (WEB / "app").iterdir():
            if path.suffix in {".css", ".tsx", ".ts", ".svg"} and not path.is_symlink():
                shutil.copyfile(path, work / "app" / path.name)
        subprocess.run(
            ["npm", "ci", "--no-audit", "--no-fund", "--prefer-offline"],
            cwd=work,
            check=True,
        )
        subprocess.run(
            ["npm", "run", "build"],
            cwd=work,
            check=True,
            env={
                **os.environ,
                "NEXT_PUBLIC_PRACTICE_ONLY": "1",
                "NEXT_TELEMETRY_DISABLED": "1",
            },
        )
        shutil.copytree(work / "out", target)
        licenses = [(ROOT / "LICENSE").read_text()]
        for path in sorted((work / "node_modules").glob("**/LICENSE*")):
            if path.is_file() and path.suffix in ("", ".txt", ".md"):
                licenses.append(
                    str(path.relative_to(work / "node_modules"))
                    + "\n"
                    + path.read_text(errors="replace")
                )
        (target / "licenses.txt").write_text("\n\n".join(licenses))
    (target / "practice.json").write_text(json.dumps(data, separators=(",", ":")))
    (target / "art").mkdir()
    for champion in data["catalog"]["champions"]:
        for ext in ("png", "jpg"):
            asset = champion["id"] + "." + ext
            (target / "art" / (asset + ".svg")).write_bytes(emblem(asset).body)
    (target / "demo").mkdir()
    shutil.copyfile(ROOT / "tools/demo.html", target / "demo/index.html")
    shutil.copyfile(video, target / "demo.mp4")
    print(f"Ready at {target}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", type=Path)
    parser.add_argument("video", type=Path)
    args = parser.parse_args()
    build(args.target, args.video)
