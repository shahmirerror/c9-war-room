"""Generated observer rows for scoring checks only."""

import csv

import pytest

from tools.score_study import FLAGS, ORDER, TASKS, read_exports, summarize


def session(who):
    for i, task in enumerate(TASKS):
        method = ORDER[who][i] if i < 2 else "App A"
        sheet = method.startswith("Sheet")
        yield dict(
            id=who,
            task=task,
            method=method,
            build="test-build",
            total_s="150" if sheet else "90",
            evidence_s="70" if i < 2 else "",
            save_s=("80" if sheet else "20") if i < 2 else "",
            accuracy="Correct",
            plan="Pass" if i < 2 else "Not applicable",
            ease="6",
            outcome=("Over target" if sheet else "Under target") if i < 2 else "Pass",
            notes="Never print this",
            **dict.fromkeys(FLAGS, "false"),
        )


def export(path, rows):
    with path.open("w", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    return path


def test_cumulative_reports(tmp_path):
    rows = [r for who in ORDER for r in session(who)]
    pilot = dict(rows[0], id="Pilot")
    early = export(tmp_path / "early.csv", [pilot, *rows[:5]])
    rows[-4].update(assisted="true", outcome="Review")
    last = export(tmp_path / "last.csv", rows)
    report = summarize(read_exports([early, last]))
    assert "Complete sessions 6/6" in report
    assert "5/6 • 80% target met" in report
    assert "sheet minus app (s) 60.00 (n=5)" in report
    assert "Never print" not in report and "test-build" not in report
    assert "assisted 1" in report
    assert not read_exports([export(tmp_path / "pilot.csv", [pilot])])


def test_incomplete_and_timeout(tmp_path):
    row = next(session("P1"))
    row.update(
        total_s="180",
        evidence_s="",
        save_s="",
        outcome="Review",
        timeout="true",
        ease="",
    )
    report = summarize(read_exports([export(tmp_path / "run.csv", [row])]))
    assert "pilot only" in report and "Incomplete sessions" in report
    assert "timeout 1" in report and "missing split 1" in report
    assert "n/a (n=0)" in report


@pytest.mark.parametrize(
    "change",
    [
        {"method": "App B"},
        {"assisted": "true"},
        {"ease": "8"},
        {"save_s": "30"},
        {"total_s": "nan"},
        {"build": "other"},
        {"accuracy": "Incorrect"},
    ],
)
def test_invalid_or_mixed(tmp_path, change):
    rows = list(session("P1"))
    rows[0].update(**change)
    with pytest.raises(ValueError):
        read_exports([export(tmp_path / "bad.csv", rows)])


def test_conflict(tmp_path):
    row = next(session("P1"))
    with pytest.raises(ValueError, match="Conflicting"):
        read_exports([export(tmp_path / "conflict.csv", [row, dict(row, ease="4")])])
