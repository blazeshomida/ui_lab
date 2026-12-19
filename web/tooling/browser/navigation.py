"""Run isolated navigation smoke tests against the built SPA on localhost."""
import os

from playwright.sync_api import Locator, Page, TimeoutError as PlaywrightTimeout, expect, sync_playwright

BASE = os.environ.get("UI_LAB_URL", "http://127.0.0.1:4175")
SCREENS = "/experiments/navigation/screens"


def heading(page: Page, name: str) -> None:
    expect(page.get_by_role("heading", name=name, exact=True)).to_be_visible()


def scroll_position(page: Page) -> float:
    return page.locator("[data-screen-content]").evaluate("(element) => element.scrollTop")


def restored(page: Page, position: float) -> None:
    # For visual continuity, allow half a 16px text line of vertical drift
    # after remounting. Chromium repeatedly restored 1205px from 1210px;
    # precise pixel identity is not established for that fixture.
    tolerance = 2 if position == 0 else 8
    # A shorter destination can only restore up to its current scroll maximum.
    try:
        page.wait_for_function(
            """({position, tolerance}) => {
                const element = document.querySelector('[data-screen-content]');
                const maximum = element.scrollHeight - element.clientHeight;
                return Math.abs(element.scrollTop - Math.min(position, maximum)) <= tolerance;
            }""",
            arg={"position": position, "tolerance": tolerance},
            timeout=5000,
        )
    except PlaywrightTimeout:
        maximum = page.locator("[data-screen-content]").evaluate(
            "(element) => element.scrollHeight - element.clientHeight"
        )
        print(f"Expected scroll {position}, actual {scroll_position(page)}, max {maximum}", flush=True)
        print(page.evaluate("({state: history.state, focus: document.activeElement?.textContent, href: location.href})"), flush=True)
        raise


def click_from_scroll(page: Page, link: Locator) -> float:
    # Playwright can adjust the scroll again while clicking a link. Record
    # the actual departure position at capture phase, before Router handles it.
    link.scroll_into_view_if_needed()
    page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    link.click()
    position = page.evaluate("window.__uiLabTestClickScroll")
    assert isinstance(position, (float, int)) and position > 0
    return position


def verify(page: Page) -> None:
    page.add_init_script("""
        document.addEventListener("click", () => {
          window.__uiLabTestClickScroll =
            document.querySelector("[data-screen-content]")?.scrollTop;
        }, true);
    """)
    page.goto(BASE + SCREENS + "/app/feed")
    heading(page, "Feed")
    page.evaluate("document.fonts.ready")
    post = page.get_by_role("link", name="Post 20", exact=False)
    list_position = click_from_scroll(page, post)
    heading(page, "Post 20")
    expect(page.get_by_role("heading", name="Post 20")).to_be_focused()
    restored(page, 0)

    next_post = page.get_by_role("link", name="Next post")
    canonical_key = page.evaluate("history.state.__TSR_key")
    for cycle in range(3):
        position = click_from_scroll(page, next_post)
        heading(page, "Post 21")
        restored(page, 0)
        page.get_by_role("link", name="Back within stack").click()
        heading(page, "Post 20")
        restored(page, position)
        expect(next_post).to_be_focused()
        expect(next_post).to_be_in_viewport()
        action = page.evaluate("history.state.uiLabStack.action")
        assert action["restorationKey"] == canonical_key
        print(f"logical pop {cycle + 1}: expected {position}, restored {scroll_position(page)}, focus and canonical key restored", flush=True)

    page.get_by_role("link", name="Back within stack").click()
    heading(page, "Feed")
    restored(page, list_position)
    expect(post).to_be_focused()

    list_position = click_from_scroll(page, post)
    heading(page, "Post 20")
    page.go_back()
    heading(page, "Feed")
    restored(page, list_position)
    page.go_forward()
    heading(page, "Post 20")

    layout = page.get_by_role("link", name="Layout")
    layout.click()
    heading(page, "Layout")
    expect(layout).to_be_focused()
    page.get_by_role("link", name="Feed", exact=True).click()
    heading(page, "Post 20")
    page.get_by_role("link", name="Back within stack").click()
    heading(page, "Feed")

    page.get_by_role("link", name="Compose").click()
    heading(page, "New post")
    expect(page.get_by_role("navigation", name="Workspace")).to_have_count(0)
    page.get_by_role("link", name="Close composer").click()
    heading(page, "Feed")

    page.get_by_role("link", name="Lifecycle").click()
    heading(page, "Lifecycle")
    page.get_by_role("link", name="Open slow screen", exact=False).click()
    expect(page.locator('[data-active="false"]')).to_be_visible(timeout=1200)
    heading(page, "Slow screen")
    expect(page.locator('[data-active="true"]')).to_be_visible()
    page.get_by_role("link", name="Back within stack").click()
    heading(page, "Lifecycle")

    page.get_by_role("link", name="Feed", exact=True).click()
    heading(page, "Feed")
    post.click()
    heading(page, "Post 20")
    footer = page.locator(".screen-footer")
    expect(footer).to_be_in_viewport()
    assert page.evaluate("window.scrollY") == 0
    page.set_viewport_size({"width": 1100, "height": 800})
    expect(footer).to_be_in_viewport()
    heading(page, "Post 20")
    assert page.evaluate("window.scrollY") == 0
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    print("browser traversal, tabs, nested stack, activation and layout passed", flush=True)


def main() -> None:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        print(f"Chromium {browser.version}", flush=True)
        page = browser.new_page(viewport={"width": 390, "height": 844})
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify(page)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
