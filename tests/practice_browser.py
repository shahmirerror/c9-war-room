"""Run with a clean synthetic server on port 3011 (or PRACTICE_URL)."""

import os
from shutil import which
from statistics import median

from playwright.sync_api import expect, sync_playwright


def check(browser, width):
    p = browser.new_page(viewport={"width": width, "height": 880})
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.set_default_timeout(9000)
    p.goto(
        os.environ.get("PRACTICE_URL", "http://127.0.0.1:3011"),
        wait_until="networkidle",
    )

    def click(name):
        p.get_by_role("button", name=name, exact=True).click()

    expect(p.locator(".practiceNote")).to_be_visible()
    expect(p.locator(".hero")).to_contain_text("Piper")
    expect(p.locator(".metrics b")).to_have_text(["16", "7", "6"])
    expect(p.locator(".answer").first).to_contain_text("Tide")
    p.locator(".excluded").click()
    p.locator(".earlier .match").first.click()
    expect(p.locator(".turn.response")).to_contain_text("Cove")
    click("Close")
    click("Opponent Harbor")
    click("Summit")
    expect(p.locator(".metrics b")).to_have_text(["16", "7", "5"])
    expect(p.locator(".hero")).to_contain_text("Ember")
    click("Test ban on Bloom")
    click("Try in Fearless draft")
    click("Apply ban")
    expect(p.locator(".riskNote")).to_contain_text("Bloom (2/5)")
    click("#1 Studio ban Bloom")
    click("Create branch")
    click("Lock Amber")
    click("Compare")
    click("Prepare brief")
    click("Save locally")
    expect(p.get_by_text("Plan saved on this device")).to_be_visible()
    p.reload(wait_until="networkidle")
    p.locator("nav button").last.click()
    p.locator(".saved button").first.click()
    click("Review brief")
    expect(p.locator("dialog .briefSnapshot")).to_contain_text("Studio Bloom")
    click("Close")
    assert not errors, errors
    assert p.evaluate("document.body.scrollWidth<=innerWidth")
    if width == 1280:
        timings = []
        for i in range(55):
            p.locator(".field").first.locator("button").first.click()
            team = "Harbor" if i % 2 == 0 else "Summit"
            # Start on the choice event, end after the new result has had a paint.
            ms = p.evaluate(
                """async team=>{
              const button=[...document.querySelectorAll('dialog .option')].find(el=>el.innerText.trim()===team);
              const start=performance.now();
              button.click();
              const until=async()=>{
                if(performance.now()-start>5000)throw Error("Timeout");
                if(!document.querySelector(".hero p")?.innerText.includes(team)){
                  await new Promise(requestAnimationFrame);
                  return until();
                }
                await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                return performance.now()-start;
              };
              return until()
            }""",
                team,
            )
            if i >= 5:
                timings.append(ms)
        print(
            "Synthetic team switch, 50 warm renders, median / p95 (ms)",
            round(median(timings)),
            round(sorted(timings)[47]),
        )
    print(width, "practice passed")
    p.close()


with sync_playwright() as pw:
    instance = pw.chromium.launch(executable_path=which("chromium"))
    for size in (1280, 390):
        check(instance, size)
    instance.close()
