"""Summarize private SESSION-LOG.html exports locally. Never print free text."""

import argparse
import csv
from pathlib import Path
from statistics import median

ORDER = {
    "P1": ("App A", "Sheet B"),
    "C1": ("Sheet A", "App B"),
    "P2": ("Sheet B", "App A"),
    "C2": ("App B", "Sheet A"),
    "P3": ("App B", "Sheet A"),
    "C3": ("Sheet B", "App A"),
}
TASKS = ("Timed 1", "Timed 2", "Branches", "Role task", "Patch")
FLAGS = ("assisted", "miscount", "critical", "technical", "timeout")
TIMES = ("evidence_s", "save_s", "total_s")
COLUMNS = {
    "id",
    "build",
    "task",
    "method",
    "accuracy",
    "plan",
    "ease",
    "outcome",
    *FLAGS,
    *TIMES,
}


def seconds(value):
    try:
        number = float(value)
    except ValueError:
        raise ValueError("Expected seconds.") from None
    if not 0 <= number <= 180:
        raise ValueError("Invalid duration.")
    return number


def validate(row):
    who, task = row["id"], row["task"]
    if who not in ORDER or task not in TASKS:
        raise ValueError("Unknown participant code or task.")
    index = TASKS.index(task)
    timed = index < 2
    if row["method"] != (ORDER[who][index] if timed else "App A"):
        raise ValueError("Method does not match the assigned case.")
    if any(row[k] not in ("true", "false") for k in FLAGS):
        raise ValueError("Invalid flag.")
    if row["ease"] not in ("", *"1234567") or row["accuracy"] not in (
        "Correct",
        "Incorrect",
        "Incomplete",
    ):
        raise ValueError("Invalid ease or accuracy.")
    if row["plan"] not in (
        ("Pass", "Fail", "Incomplete") if timed else ("Not applicable",)
    ):
        raise ValueError("Invalid plan score.")
    total = seconds(row["total_s"])
    split = bool(row["evidence_s"])
    if split != bool(row["save_s"]) or (split and not timed):
        raise ValueError("Invalid evidence split.")
    if (
        split
        and abs(seconds(row["evidence_s"]) + seconds(row["save_s"]) - total) > 0.011
    ):
        raise ValueError("Evidence and saving intervals disagree with total.")
    if row["timeout"] == "true" and total != 180:
        raise ValueError("Invalid timeout.")
    correct = (
        row["accuracy"] == "Correct"
        and (not timed or (split and row["plan"] == "Pass"))
        and all(row[k] == "false" for k in FLAGS if k != "miscount")
    )
    # The observer compares unrounded time, then exports hundredths of a second.
    if not correct:
        allowed = {"Review"}
    elif not timed:
        allowed = {"Pass"}
    elif total == 120:
        allowed = {"Under target", "Over target"}
    else:
        allowed = {"Under target" if total < 120 else "Over target"}
    if row["outcome"] not in allowed:
        raise ValueError("Outcome disagrees with recorded scores.")


def read_exports(paths):
    trials = {}
    builds = set()
    for number, path in enumerate(paths, 1):
        with path.open(encoding="utf-8-sig", newline="") as source:
            reader = csv.DictReader(source, strict=True)
            if not COLUMNS.issubset(reader.fieldnames or []):
                raise ValueError(f"File {number} is missing observer columns.")
            for raw in reader:
                if None in raw or None in raw.values():
                    raise ValueError(
                        f"File {number}, line {reader.line_num} has malformed fields."
                    )
                if raw["id"] == "Pilot":
                    continue
                row = {key: raw[key] for key in COLUMNS}
                try:
                    validate(row)
                except ValueError as error:
                    raise ValueError(
                        f"File {number}, line {reader.line_num} • {error}"
                    ) from None
                builds.add(row["build"].strip())
                key = row["id"], row["task"]
                if trials.setdefault(key, row) != row:
                    raise ValueError(
                        f"Conflicting scores for {key[0]} {key[1]}. Review the exports."
                    )
    if "" in builds or len(builds) > 1:
        raise ValueError("Use one identified build per report.")
    return list(trials.values())


def middle(values):
    return f"{median(values):.2f}" if values else "n/a"


def summarize(rows):
    if not rows:
        return "No scored trials. Pilot rows are excluded."
    codes = {r["id"] for r in rows}
    complete = sum(sum(r["id"] == code for r in rows) == len(TASKS) for code in codes)
    lines = [f"Complete sessions {complete}/{len(codes)} • planned 6 • pilot excluded"]
    if complete != len(codes):
        lines.append(
            "Incomplete sessions. Review missing tasks before interpreting results."
        )
    if any(r["technical"] == "true" or r["critical"] == "true" for r in rows):
        lines.append("Review flagged critical or technical failures before release.")
    timed = [r for r in rows if r["task"] in TASKS[:2]]
    app = [r for r in timed if r["method"].startswith("App")]
    hits = sum(r["outcome"] == "Under target" for r in app)
    status = (
        "pilot only"
        if len(app) < 5
        else "incomplete"
        if complete != len(codes)
        else "met"
        if hits * 5 >= len(app) * 4
        else "missed"
    )
    lines.append(
        f"Correct unassisted app runs under 120 s {hits}/{len(app)} • 80% target {status}"
    )
    ratings = [int(r["ease"]) for r in app if r["ease"]]
    lines.append(f"Median app ease {middle(ratings)} of 7 (n={len(ratings)})")
    paired = {}
    for method in ("App", "Sheet"):
        runs = [r for r in timed if r["method"].startswith(method)]
        good = [r for r in runs if r["outcome"] != "Review"]
        paired[method] = {r["id"]: float(r["total_s"]) for r in good}
        medians = " / ".join(middle([float(r[k]) for r in good]) for k in TIMES)
        lines.append(
            f"{method} correct unassisted {len(good)}/{len(runs)} • median evidence / save / total (s) {medians}"
        )
        for case in "AB":
            for order in TASKS[:2]:
                subset = [
                    r for r in runs if r["method"].endswith(case) and r["task"] == order
                ]
                if subset:
                    lines.append(
                        f"  Case {case} • {order} • correct unassisted {sum(r in good for r in subset)}/{len(subset)}"
                    )
    pairs = paired["Sheet"].keys() & paired["App"].keys()
    diff = [paired["Sheet"][code] - paired["App"][code] for code in pairs]
    lines.append(f"Median paired sheet minus app (s) {middle(diff)} (n={len(diff)})")
    for prefix, role in (("P", "Players"), ("C", "Coaches")):
        lines.append(role)
        for group in ("App", "Sheet", *TASKS[2:]):
            sample = [
                r
                for r in rows
                if r["id"].startswith(prefix)
                and (
                    r["method"].startswith(group)
                    if r["task"] in TASKS[:2]
                    else r["task"] == group
                )
            ]
            passed = sum(r["outcome"] != "Review" for r in sample)
            flags = {k: sum(r[k] == "true" for r in sample) for k in FLAGS}
            flags["accuracy missed"] = sum(r["accuracy"] != "Correct" for r in sample)
            flags["plan missed"] = sum(
                r["plan"] in ("Fail", "Incomplete") for r in sample
            )
            flags["missing split"] = sum(
                r["task"] in TASKS[:2] and not r["evidence_s"] for r in sample
            )
            flags["over target"] = sum(r["outcome"] == "Over target" for r in sample)
            details = ", ".join(f"{k} {v}" for k, v in flags.items() if v)
            lines.append(
                f"  {group} correct unassisted {passed}/{len(sample)}"
                + (f" • {details}" if details else "")
            )
    return "\n".join(lines)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exports", type=Path, nargs="+")
    args = parser.parse_args()
    try:
        print(summarize(read_exports(args.exports)))
    except (ValueError, csv.Error, OSError) as error:
        parser.error(str(error))
