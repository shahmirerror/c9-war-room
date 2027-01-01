"""Exercise the production UI against a local GRID snapshot on port 3010."""

from shutil import which

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    for width in (1280, 390):
        page = browser.new_page(viewport={"width": width, "height": 800})
        errors = []
        page.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
        page.set_default_timeout(6000)
        page.goto("http://127.0.0.1:3010/", wait_until="networkidle")

        def click(name, page=page):
            page.get_by_role("button", name=name, exact=True).click()

        def field(name, page=page):
            return page.get_by_label(name, exact=True)

        def visible(text, page=page):
            expect(page.get_by_text(text, exact=True).first).to_be_visible()

        click("Test ban on Shen")
        click("Try in Fearless draft")
        field("Series format").select_option("5")
        expect(field("Series format")).to_have_value("5")
        field("Map side").select_option("away")
        expect(field("Map side")).to_have_value("away")
        field("First pick").select_option("away")
        visible("FlyQuest ban")
        field("First pick").select_option("home")
        click("Apply ban")
        expect(page.locator(".closed")).to_contain_text("2 / 5")
        click("Undo")
        field("Search champions").fill("Varus")
        click("Lock Varus")
        click("Lock Aatrox")
        click("#1 C9 ban Varus")
        field("Branch name").fill("Shen line")
        click("Create branch")
        click("ban Shen")
        visible("Turn 2 / 20")
        click("Compare")
        cards = page.locator(".compareCard")
        expect(cards.first).to_contain_text("Shen (2/5)")
        expect(cards.last).to_contain_text("Open answers · 3")
        expect(cards.last).to_contain_text("Varus")
        expect(page.locator(".diffRow")).to_have_count(2)
        click("All turns")
        expect(page.locator(".diffRow")).to_have_count(20)
        assert page.evaluate(
            "document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth"
        )
        click("Close")
        page.reload(wait_until="networkidle")
        visible("Turn 2 / 20")
        expect(page.locator(".closed")).to_contain_text("Shen")
        click("Inspect evidence")
        expect(page.locator(".dock")).to_contain_text("3/4 observed answers")
        click("Return to draft")
        field("Active branch").select_option(label="Main line")
        visible("Turn 3 / 20")
        for i in range(3, 21):
            if i == 7:
                click("Pick Vi")
            else:
                page.locator(".champGrid button").first.click()
            if i < 20:
                visible(f"Turn {i + 1} / 20")
        click("C9 win")
        click("Start game 2")
        visible("Turn 1 / 20")
        field("Search champions").fill("Vi")
        expect(page.locator(".lockWarning").filter(has_text="Vi · G1")).to_contain_text(
            "pick #7"
        )
        field("Search champions").fill("")
        click("Locked · 10")
        expect(page.locator(".lockList button")).to_have_count(10)
        expect(page.locator(".lockList")).to_contain_text("Vi")
        expect(page.locator(".lockList")).not_to_contain_text("Varus")
        click("Available · 146")
        click("Lock Varus")
        visible("Turn 2 / 20")
        click("G1")
        click("#7 C9 pick Vi")
        click("Create branch")
        visible("Turn 7 / 20")
        expect(page.get_by_role("button", name="G2", exact=True)).to_be_disabled()
        click("Compare")
        expect(page.locator(".compareCard").first).to_contain_text("Main line")
        click("Close")
        field("Active branch").select_option(label="Main line")
        expect(page.locator(".gameTabs button").nth(1)).to_have_attribute(
            "aria-pressed", "true"
        )
        visible("Turn 2 / 20")
        click("Load replay")
        page.locator(".replayChoice").first.click()
        expect(page.locator(".draftHint")).to_contain_text("GRID replay")
        click("G2")
        expect(page.locator(".draftSlot.filled")).to_have_count(20)
        page.locator(".draftSlot.filled[aria-label^='#7 ']").click()
        click("Create branch")
        expect(page.locator(".gameTabs button").nth(1)).to_have_attribute(
            "aria-pressed", "true"
        )
        expect(page.locator(".draftSlot.filled")).to_have_count(6)
        assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
        assert not errors, errors
        print("Fearless draft", width, "passed")
        page.close()
    browser.close()
