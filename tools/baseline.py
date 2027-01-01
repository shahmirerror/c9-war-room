"""Generate a long-format spreadsheet input using only fictional scrims."""

import csv
from io import StringIO

from pipeline.practice import scrims


def worksheet(team):
    text = StringIO()
    writer = csv.writer(text, delimiter="\t", lineterminator="\n")
    writer.writerow(
        [
            "Series",
            "Game",
            "Date (UTC)",
            "Patch",
            "Turn",
            "Action",
            "Team",
            "Champion",
            "Final player",
        ]
    )
    for game, actions in scrims():
        if team not in (game[9], game[10]):
            continue
        for row in actions:
            writer.writerow(
                [
                    game[0],
                    game[3],
                    game[5].date(),
                    game[4],
                    row[3],
                    row[4],
                    row[6],
                    row[8],
                    row[10],
                ]
            )
    return text.getvalue()
