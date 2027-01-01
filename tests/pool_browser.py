"""Check pool, warnings and preparation brief against the local GRID build."""

from shutil import which

from playwright.sync_api import expect, sync_playwright


def check(browser, width):
    p = browser.new_page(viewport={"width": width, "height": 850})
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.set_default_timeout(8000)
    p.goto("http://127.0.0.1:3010/#pool", wait_until="networkidle")

    def click(text):
        p.get_by_role("button", name=text, exact=True).click()

    def label(text):
        return p.get_by_label(text, exact=True)

    def line(name):
        return p.locator(".poolRow").filter(has_text=name)

    stats = p.locator(".poolStats b")
    expect(stats).to_have_text(["33", "15", "15"])
    expect(p.locator(".poolRow")).to_have_count(15)
    expect(p.locator(".recentStrip button").first).to_contain_text("Nasus")
    assert p.evaluate("document.body.scrollWidth<=innerWidth")
    label("Coach tag for Shen").select_option("Comfort")
    label("Search champion pool").fill("Aatrox")
    label("Coach tag for Aatrox").select_option("Avoid")
    expect(line("Aatrox")).to_contain_text("Coach only")
    expect(stats).to_have_text(["33", "15", "15"])
    p.reload(wait_until="networkidle")
    click("Coach tags")
    expect(p.locator(".poolRow")).to_have_count(2)
    expect(label("Coach tag for Shen")).to_have_value("Comfort")
    click("All")
    p.locator(".patchRow").first.click()
    expect(stats).to_have_text(["3", "3", "3"])
    expect(line("Shen")).to_contain_text("Coach only")
    click("Show all patches")
    expect(stats).to_have_text(["33", "15", "15"])
    click("View Shen history")
    expect(p.locator(".pastPick")).to_have_count(3)
    expect(p.locator("dialog")).to_contain_text("2 of 5")
    click("Test Shen ban vs Vi")
    click("Try in Fearless draft")
    expect(p.locator(".riskNote")).to_have_count(0)
    click("Apply ban")
    risk = p.locator(".riskNote")
    expect(risk).to_contain_text("Response pool reduced")
    expect(risk).to_contain_text("Shen (2/5)")
    expect(risk).to_contain_text("Nasus")
    expect(risk).to_contain_text("comfort picks locked")
    click("Champion pool")
    expect(stats).to_have_text(["33", "15", "14"])
    click("Locked")
    expect(line("Shen")).to_contain_text("C9 ban #1")
    click("Open draft")
    click("Undo")
    expect(risk).to_have_count(0)
    click("Lock Vi")
    expect(risk).to_contain_text("Trigger unavailable")
    click("Undo")
    click("Lock Varus")
    click("#1 C9 ban Varus")
    label("Branch name").fill("Shen line")
    click("Create branch")
    click("ban Shen")
    expect(risk).to_contain_text("Response pool reduced")
    click("Compare")
    click("Prepare brief")
    expect(p.locator("dialog .briefSnapshot")).to_contain_text("14/15")
    p.get_by_role("textbox", name="Preparation action", exact=True).fill(
        "Private rehearsal"
    )
    p.emulate_media(media="print")
    expect(p.locator(".print")).not_to_contain_text("Private rehearsal")
    expect(p.locator(".print")).to_contain_text("C9 Varus")
    expect(p.locator(".print")).to_contain_text("C9 Shen")
    p.emulate_media(media="screen")
    click("Save locally")
    expect(p.get_by_text("Plan saved on this device")).to_be_visible()
    click("Undo")
    expect(risk).to_have_count(0)
    for i in range(6):
        p.locator(".champGrid button").first.click()
        expect(p.locator(".turnBar")).to_contain_text(f"Turn {i + 2} / 20")
    click("Pick Vi")
    click("pick Shen")
    expect(risk).to_contain_text("Player assignment is unknown")
    p.reload(wait_until="networkidle")
    p.locator("nav button").last.click()
    p.locator(".saved button").first.click()
    click("Review brief")
    expect(p.locator("dialog .briefSnapshot")).to_contain_text("C9 Shen")
    expect(
        p.get_by_role("textbox", name="Preparation action", exact=True)
    ).to_have_value("Private rehearsal")
    expect(p.get_by_role("checkbox")).not_to_be_checked()
    assert not errors, errors
    assert p.evaluate("document.body.scrollWidth<=innerWidth")
    print("Champion pool", width, "passed")
    p.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=which("chromium"))
    for size in [1280, 390]:
        check(b, size)
    b.close()
