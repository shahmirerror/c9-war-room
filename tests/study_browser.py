"""Rehearse both study cases. Script timings are never participant observations."""

import os
from shutil import which
from statistics import median
from time import perf_counter

from playwright.sync_api import expect, sync_playwright

CASES = [
    ("Harbor", "Piper", "Anchor", ["Cove"], "Tide", "3 / 6", "Kite"),
    ("Summit", "Vale", "Ember", ["Pond", "Cliff"], "Bloom", "2 / 5", "Ivy"),
]


def rehearse(page, team, player, trigger, earlier, ban, ratio, alternate):
    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    page.goto(
        os.getenv("PRACTICE_URL", "http://127.0.0.1:3011"), wait_until="networkidle"
    )
    expect(page.locator(".practiceNote")).to_be_visible()
    if team == "Summit":
        click("Opponent Harbor")
        click("Summit")
    expect(page.locator(".hero")).to_contain_text(player)
    expect(page.locator(".hero")).to_contain_text(trigger)
    start = perf_counter()
    expect(page.locator(".metrics b")).to_have_text(["16", "7", str(7 - len(earlier))])
    expect(page.locator(".answer").first).to_contain_text(ban)
    expect(page.locator(".answer").first).to_contain_text(ratio)
    page.locator(".excluded").click()
    rows = page.locator(".earlier .match")
    expect(rows).to_have_count(len(earlier))
    for index, champion in enumerate(earlier):
        expect(rows.nth(index)).to_contain_text(champion)
        rows.nth(index).click()
        expect(page.locator(".turn")).to_have_count(20)
        expect(page.locator(".turn.response b")).to_have_text(champion)
        expect(page.locator(".turn.trigger b")).to_have_text(trigger)
        expect(page.locator(".turn.response span").first).to_have_text("08")
        expect(page.locator(".turn.trigger span").first).to_have_text("10")
        if index < len(earlier) - 1:
            click("Close")
    split = perf_counter()
    click("Close")
    click(f"Test ban on {ban}")
    click("Save plan")
    fields = {
        "Plan name": f"{team} rehearsal",
        "Owner": "Analyst",
        "Preparation action": f"Ban {ban} and prepare for {alternate}.",
    }
    for label, value in fields.items():
        page.get_by_role("textbox", name=label, exact=True).fill(value)
    click("Save locally")
    expect(page.get_by_text("Plan saved on this device")).to_be_visible()
    stop = perf_counter()
    page.reload(wait_until="networkidle")
    page.locator("nav button").last.click()
    page.locator(".saved button").first.click()
    expect(page.get_by_text(f"Proposed ban · {ban}", exact=True)).to_be_visible()
    click("Save plan")
    for label, value in fields.items():
        expect(page.get_by_role("textbox", name=label, exact=True)).to_have_value(value)
    expect(page.get_by_role("checkbox")).not_to_be_checked()
    page.emulate_media(media="print")
    expect(page.locator(".print")).to_be_visible()
    expect(page.locator(".print")).not_to_contain_text(fields["Preparation action"])
    expect(page.locator(".print")).not_to_contain_text(fields["Owner"])
    assert not errors, errors
    return split - start, stop - split, stop - start


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        print(
            "Chromium",
            browser.version,
            "• Automated interaction medians (ms), 5 fresh profiles each",
        )
        print("Width  Case  Evidence  Save  Total")
        for width in (1366, 390):
            for case in CASES:
                runs = []
                for _ in range(5):
                    page = browser.new_page(viewport={"width": width, "height": 900})
                    runs.append(rehearse(page, *case))
                    page.close()
                print(
                    width,
                    case[0],
                    *(round(1000 * median(group)) for group in zip(*runs)),
                    flush=True,
                )
        browser.close()
