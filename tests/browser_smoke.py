"""Optional local browser smoke test. Start the service on port 3010 first."""

from shutil import which

from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=which("chromium"))
    for width in [1366, 390]:
        p = b.new_page(viewport={"width": width, "height": 840})
        errors = []
        p.on("pageerror", lambda e, errors=errors: errors.append(str(e)))
        p.set_default_timeout(8000)
        p.goto("http://127.0.0.1:3010", wait_until="networkidle")

        def button(text, p=p):
            return p.get_by_role("button", name=text, exact=True)

        def wait(text, p=p):
            expect(p.get_by_text(text, exact=True).first).to_be_visible()

        wait("Limited sample")
        p.locator(".match").first.click()
        expect(p.locator(".turn")).to_have_count(20)
        expect(p.locator(".turn.trigger")).to_contain_text("Vi")
        expect(p.locator(".turn.response")).to_contain_text("Nasus")

        button("Close").click()
        p.locator(".excluded").click()
        p.locator(".earlier .match").click()
        expect(p.locator(".turn.response")).to_contain_text("Trundle")
        p.keyboard.press("Escape")
        button("Show Shen matches").click()
        expect(p.locator(".match")).to_have_count(2)
        button("Show all").click()
        button("Test ban on Shen").click()
        wait("Proposed ban · Shen")
        expect(p.locator(".blocked .ratio")).to_contain_text("2 / 5")
        button("Save plan").click()
        p.get_by_label("Owner", exact=True).fill("Analyst")
        p.get_by_label("Preparation action").fill("Review the Nasus contingency.")
        p.emulate_media(media="print")
        expect(p.locator(".print")).not_to_contain_text("Nasus contingency")
        p.emulate_media(media="screen")
        p.get_by_role("checkbox").check()
        p.emulate_media(media="print")
        expect(p.locator(".print")).to_contain_text("Nasus contingency")
        expect(p.locator(".print")).to_be_visible()
        p.emulate_media(media="screen")
        button("Save locally").click()
        wait("Plan saved on this device")
        p.reload(wait_until="networkidle")
        p.locator("nav button").last.click()
        p.locator(".saved button").first.click()
        wait("Proposed ban · Shen")
        p.locator(".filterBtn").click()
        p.locator("select[name=patch]").select_option("16.10")
        button("Apply filters").click()
        wait("Examples only")
        expect(p.locator(".match")).to_have_count(1)
        button("Clear filters").click()
        wait("Limited sample")
        p.locator(".field").nth(2).locator("button").first.click()
        p.get_by_role("textbox").fill("Varus")
        button("Varus").click()
        expect(p.locator(".hero h2")).to_contain_text("Varus")
        p.locator(".field").first.locator("button").first.click()
        button("Cloud9 Kia").click()
        expect(p.locator(".hero p")).to_contain_text("Cloud9 Kia")
        p.locator(".ghost").click()
        wait("Limited sample")
        expect(p.locator(".hero h2")).to_contain_text("Vi")
        print(width, "passed. errors", errors)
        assert not errors
        assert p.evaluate("document.body.scrollWidth <= window.innerWidth")
        p.close()
    b.close()
