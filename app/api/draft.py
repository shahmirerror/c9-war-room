"""Replay the ordered log for a Fearless series. Never trust saved derived state."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from pipeline.build import ORDER, TYPES

Side = Literal["home", "away"]


class Game(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=100)
    blue: Side = "home"
    first: Side = "home"
    actions: list[str] = Field(default_factory=list, max_length=len(ORDER))
    winner: Side | None = None


class Series(BaseModel):
    model_config = ConfigDict(extra="forbid")
    revision: str = Field(max_length=100)
    best_of: Literal[3, 5]
    games: list[Game] = Field(min_length=1, max_length=5)


def replay(series: Series, champions: set[str]):
    """Each input is a champion ID. The slot determines both actor and action."""
    score = {"home": 0, "away": 0}
    target = series.best_of // 2 + 1
    carried = {}
    states = []
    for number, game in enumerate(series.games, 1):
        if target in score.values():
            raise ValueError("The series already has a winner.")
        if len(game.actions) != len(ORDER) and game.winner:
            raise ValueError("Finish all 20 actions before recording a winner.")
        if number < len(series.games) and not game.winner:
            raise ValueError("Record a winner before starting the next game.")
        other = "away" if game.first == "home" else "home"
        locks = carried.copy()
        turns = []
        for i, (letter, code) in enumerate(zip(ORDER, TYPES, strict=True)):
            actor = game.first if letter == "A" else other
            kind = "pick" if code == "p" else "ban"
            turns.append({"actor": actor, "kind": kind})
            if i >= len(game.actions):
                continue
            champ = game.actions[i]
            if champ not in champions:
                raise ValueError(f"Unknown champion in game {number}, turn {i + 1}.")
            if champ in locks:
                prev = locks[champ]
                raise ValueError(
                    f"Game {number}, turn {i + 1} repeats a game {prev['game']} {prev['kind']}."
                )
            locks[champ] = {"game": number, "turn": i + 1, "kind": kind, "actor": actor}
            if kind == "pick":
                carried[champ] = locks[champ]
        if game.winner:
            score[game.winner] += 1
        states.append(
            {
                "turns": turns,
                "locks": locks,
                "score": score.copy(),
                "finished": target in score.values(),
            }
        )
    return {"series": series, "states": states}


def historical_series(rows, home, revision, champions):
    """Fail closed on gaps, mixed teams, corrupt order and partial series."""
    games = []
    sides = {home: "home"}
    best_of = int(rows[0]["format"].removeprefix("best-of-"))
    for number, row in enumerate(rows, 1):
        teams = {row["blue"], row["red"]}
        if number == 1 and home in teams and len(teams) == 2:
            sides[(teams - {home}).pop()] = "away"
        if (
            teams != set(sides)
            or row["number"] != number
            or row["format"] != rows[0]["format"]
            or row["first_pick"] not in sides
            or row["winner"] not in sides
        ):
            raise ValueError("Invalid game sequence.")
        games.append(
            Game(
                blue=sides[row["blue"]],
                first=sides[row["first_pick"]],
                winner=sides[row["winner"]],
                actions=row["picks"],
            )
        )
    result = replay(Series(revision=revision, best_of=best_of, games=games), champions)
    if not result["states"][-1]["finished"]:
        raise ValueError("Incomplete series.")
    for row, state in zip(rows, result["states"], strict=True):
        for i, turn in enumerate(state["turns"]):
            if (
                row["steps"][i] != i + 1
                or row["kinds"][i] != turn["kind"]
                or sides.get(row["actors"][i]) != turn["actor"]
            ):
                raise ValueError("Invalid action order.")
    return result
