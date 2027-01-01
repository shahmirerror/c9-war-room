"""Fictional two-case scrimmages. Never opens a file or queries GRID."""

from datetime import UTC, datetime, timedelta
from functools import lru_cache
from random import Random

import duckdb

from pipeline.build import ORDER, SCHEMA, TYPES, VIEWS

REVISION = "practice-v1"
HOME = "studio"
CASES = {
    "harbor": (
        "Harbor",
        "Piper",
        "Anchor",
        ["Tide", "Kite", "Tide", "Flint", "Kite", "Tide"],
    ),
    "summit": ("Summit", "Vale", "Ember", ["Bloom", "Reed", "Gale", "Ivy", "Bloom"]),
}
FILLERS = [
    "Amber",
    "Arrow",
    "Atlas",
    "Aurora",
    "Basin",
    "Beacon",
    "Birch",
    "Bolt",
    "Breeze",
    "Briarbrook",
    "Brook",
    "Cairn",
    "Canyon",
    "Cascade",
    "Castle",
    "Cobalt",
    "Comet",
    "Coral",
    "Crest",
    "Dagger",
    "Dawn",
    "Delta",
    "Dune",
    "Echo",
    "Elm",
    "Fable",
    "Falcon",
    "Feather",
    "Fern",
    "Fjord",
    "Flux",
    "Frost",
    "Gem",
    "Glade",
    "Glass",
    "Grove",
    "Gust",
    "Halo",
    "Haze",
    "Heron",
    "Hill",
    "Hollow",
    "Indigo",
    "Jade",
    "Jasper",
    "Juniper",
    "Lagoon",
    "Lake",
    "Laurel",
    "Leaf",
    "Lily",
    "Lotus",
    "Lunar",
    "Maple",
    "Marble",
    "Marsh",
    "Mesa",
    "Mist",
    "Moss",
    "Night",
    "North",
    "Oak",
    "Oasis",
    "Ocean",
    "Onyx",
    "Orbit",
    "Pearl",
    "Pine",
    "Prism",
    "Quartz",
    "Raven",
    "Ridge",
    "Ripple",
    "River",
    "Rose",
    "Rune",
    "Sable",
    "Sand",
    "Shell",
    "Silk",
    "Slate",
    "Snow",
    "Solar",
    "Spark",
    "Spruce",
    "Stone",
    "Storm",
    "Sun",
    "Terra",
    "Valecrest",
    "Wave",
    "West",
    "Willow",
    "Wind",
    "Wing",
    "Winter",
    "Wisp",
    "Zenith",
]


def scrims():
    """Eight BO3 sweeps per opponent. Trigger appears once in seven series."""
    random = Random(317)
    for opponent, (name, focus, trigger, answers) in CASES.items():
        for i in range(8):
            series = f"{opponent}-{i + 1}"
            drawn = random.sample(FILLERS, 40)
            for number in (1, 2):
                start = datetime(2026, 4, 1, 14, tzinfo=UTC) + timedelta(
                    days=4 * i, hours=number
                )
                first = HOME if number == 1 else opponent
                red, blue = (HOME, opponent) if i % 2 else (opponent, HOME)
                key = (series, "1", str(number))
                game = (
                    *key,
                    number,
                    "2.1" if i < 4 else "2.2",
                    start,
                    start + timedelta(minutes=31),
                    "Practice Cup",
                    "best-of-3",
                    blue,
                    red,
                    first,
                    HOME,
                    None,
                )
                names = drawn[(number - 1) * 20 : number * 20]
                focus_turn = 8 if number == 1 else 7
                if number == 1 and i < 7:
                    if i < len(answers):
                        focus_turn = 8 if i % 2 == 0 else 12
                        names[6] = trigger
                        names[focus_turn - 1] = answers[i]
                    else:
                        names[9] = trigger
                        names[7] = (
                            "Cove"
                            if opponent == "harbor"
                            else ("Cliff" if i == 5 else "Pond")
                        )
                actions = []
                slots = {HOME: 0, opponent: 0}
                for seq, (letter, kind, champ) in enumerate(
                    zip(ORDER, TYPES, names, strict=True), 1
                ):
                    actor = (
                        first
                        if letter == "A"
                        else (HOME if first == opponent else opponent)
                    )
                    player = None
                    if kind == "p":
                        if actor == opponent and seq == focus_turn:
                            player = focus
                        else:
                            slots[actor] += 1
                            player = f"Squad {slots[actor]}"
                    actions.append(
                        (
                            *key,
                            seq,
                            "pick" if kind == "p" else "ban",
                            actor,
                            "Studio" if actor == HOME else name,
                            champ.lower(),
                            champ,
                            f"{actor}-{player}" if player else None,
                            player,
                        )
                    )
                yield game, actions


@lru_cache(maxsize=1)
def practice_db():
    db = duckdb.connect(":memory:")
    db.execute(SCHEMA)
    db.execute("INSERT INTO build VALUES (?,1,now())", [REVISION])
    games, actions = zip(*scrims(), strict=True)
    db.executemany("INSERT INTO games VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", games)
    db.executemany(
        "INSERT INTO actions VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        [a for group in actions for a in group],
    )
    db.execute(VIEWS)
    return db
