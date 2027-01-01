"""Start the release client on loopback, with synthetic practice as the default."""

import argparse
import os
from pathlib import Path

import uvicorn


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--grid", action="store_true", help="Open the separately built local GRID index"
    )
    parser.add_argument(
        "--port", type=int, help="Override the default port (practice 3011, GRID 3010)"
    )
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    os.chdir(root)
    if not (root / "app/web/out/index.html").is_file():
        parser.error(
            "Missing web build. Use the release ZIP or run make web in the source tree."
        )
    if (
        args.grid
        and not Path(os.getenv("WAR_ROOM_DB", "local/war-room.duckdb")).is_file()
    ):
        parser.error(
            "Missing GRID index. See README.md for licensed setup, or omit --grid to practice."
        )
    os.environ["WAR_ROOM_MODE"] = "grid" if args.grid else "practice"
    port = args.port if args.port is not None else (3010 if args.grid else 3011)
    if not 1024 <= port <= 65535:
        parser.error("Choose a port between 1024 and 65535.")
    print(
        f"Open http://127.0.0.1:{port}  •  {'GRID' if args.grid else 'Synthetic practice'}",
        flush=True,
    )
    uvicorn.run("app.api.main:app", host="127.0.0.1", port=port)


if __name__ == "__main__":
    main()
