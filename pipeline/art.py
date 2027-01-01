"""Optional local portrait cache. Never sends scouting data to the CDN."""

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

BASE = "https://ddragon.leagueoflegends.com/cdn/"
PATCH = "16.10.1"
ART = Path("local/art")


def slug(name):
    return re.sub("[^a-z0-9]", "", name.casefold())


def cache(splash):
    ART.mkdir(parents=True, exist_ok=True)
    with urlopen(f"{BASE}{PATCH}/data/en_US/champion.json", timeout=30) as f:
        champions = json.load(f)["data"]

    def download(item):
        filename, url = item
        if not (ART / filename).is_file():
            try:
                with urlopen(BASE + url, timeout=20) as response:
                    data = response.read()
                if not data.startswith((b"\x89PNG", b"\xff\xd8")):
                    raise ValueError("Invalid image")
                (ART / filename).write_bytes(data)
            except (URLError, TimeoutError, ValueError) as error:
                print(filename, error)

    tasks = []
    for cid, champ in champions.items():
        if not re.fullmatch("[A-Za-z0-9]+", cid):
            continue
        name = slug(champ["name"])
        tasks.append((name + ".png", f"{PATCH}/img/champion/{cid}.png"))
        if splash or cid == "Vi":
            tasks.append((name + ".jpg", f"img/champion/splash/{cid}_0.jpg"))
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(download, tasks))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--all-splashes", action="store_true")
    cache(cli.parse_args().all_splashes)
