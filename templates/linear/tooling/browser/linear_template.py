"""Verify the Linear todo template against its built app on localhost."""

import json
import os

from playwright.sync_api import Page, expect, sync_playwright

BASE = os.environ.get("UI_LAB_TEMPLATE_URL", "http://127.0.0.1:4177")
ROUTE = "/templates/linear"
STORAGE_KEY = "ui-lab:templates/linear:tasks"
SIZES = [(320, 568), (390, 844)]


def task_titles(page: Page) -> list[str]:
    return page.locator(".mobile-lab-task-title").all_inner_texts()


def add(page: Page, title: str) -> None:
    page.get_by_label("New task").fill(title)
    page.get_by_role("button", name="Add", exact=True).click()


def task_action(page: Page, title: str, action: str) -> None:
    page.get_by_role("button", name=f"Actions for {title}").click()
    page.get_by_role("menuitem", name=action, exact=True).click()
    expect(page.get_by_role("menu")).to_have_count(0)


def tab(page: Page, label: str):
    return page.get_by_role("navigation", name="Mobile destinations").get_by_role("link", name=label)


def heading(page: Page, title: str):
    return page.get_by_role("heading", level=1, name=title)


def verify_long_titles(page: Page, width: int, height: int) -> None:
    page.goto(BASE + ROUTE + "/")
    page.evaluate("() => localStorage.clear()")
    page.reload()
    for title in (
        "A long reminder to prepare all the documents before meeting with the team tomorrow morning",
        "Long task " + "unbroken" * 18,
        "a" * 165,
    ):
        add(page, title)
        label = page.locator(".mobile-lab-task-title").filter(has_text=title)
        expect(label).to_have_text(title)
        layout = label.evaluate("""el => ({
            height: el.getBoundingClientRect().height,
            lineHeight: parseFloat(getComputedStyle(el).lineHeight),
            contentWidth: el.scrollWidth,
            width: el.clientWidth,
            pageWidth: document.documentElement.scrollWidth,
        })""")
        assert layout["height"] > layout["lineHeight"], (width, title, layout)
        assert layout["contentWidth"] <= layout["width"], (width, title, layout)
        assert layout["pageWidth"] <= width, (width, title, layout)
        task_action(page, title, "Delete")
    print(f"{width}x{height}: long and unbroken task titles wrap without overflow", flush=True)


def verify_lists(page: Page, width: int, height: int) -> None:
    page.goto(BASE + ROUTE + "/")
    page.evaluate("() => localStorage.clear()")
    page.reload()
    expect(heading(page, "Inbox")).to_be_visible()
    expect(page.get_by_text("Nothing in Inbox yet.")).to_be_visible()

    # 16px text in the fields keeps iOS from zooming when one is focused.
    size = page.get_by_label("New task").evaluate("(el) => getComputedStyle(el).fontSize")
    assert size == "16px", size

    for title in ("Buy milk", "Call Sam", "Book flights"):
        add(page, title)
    add(page, "   ")
    assert task_titles(page) == ["Buy milk", "Call Sam", "Book flights"], task_titles(page)
    expect(page.get_by_text("3 open")).to_be_visible()

    page.get_by_role("checkbox", name="Buy milk").click()
    expect(page.get_by_role("checkbox", name="Buy milk")).to_be_checked()
    expect(page.get_by_text("2 open")).to_be_visible()

    task_action(page, "Buy milk", "Move down")
    assert task_titles(page) == ["Call Sam", "Buy milk", "Book flights"], task_titles(page)
    page.get_by_role("button", name="Actions for Call Sam").click()
    expect(page.get_by_role("menuitem", name="Move up")).to_be_disabled()
    page.keyboard.press("Escape")

    task_action(page, "Call Sam", "Rename")
    field = page.get_by_role("textbox", name="Rename Call Sam")
    expect(field).to_be_focused()
    field.fill("Call Sam back")
    field.press("Enter")
    assert task_titles(page) == ["Call Sam back", "Buy milk", "Book flights"], task_titles(page)

    # The page's own menu hides and clears completed tasks.
    page.get_by_role("button", name="List actions").click()
    page.get_by_role("menuitem", name="Hide completed").click()
    assert task_titles(page) == ["Call Sam back", "Book flights"], task_titles(page)
    expect(page.get_by_text("2 open, completed hidden")).to_be_visible()
    page.get_by_role("button", name="List actions").click()
    page.get_by_role("menuitem", name="Show completed").click()
    assert task_titles(page) == ["Call Sam back", "Buy milk", "Book flights"], task_titles(page)

    task_action(page, "Book flights", "Move to Today")
    tab(page, "Today").click()
    page.wait_for_url(BASE + ROUTE + "/today")
    expect(heading(page, "Today")).to_be_visible()
    assert task_titles(page) == ["Book flights"], task_titles(page)

    # A reload of a deep link comes back to the same list with the tasks saved.
    page.reload()
    expect(heading(page, "Today")).to_be_visible()
    assert task_titles(page) == ["Book flights"], task_titles(page)
    expect(page.locator('[data-mobile-slot="today"][data-selected="true"]')).to_have_count(1)

    # Completed gathers done tasks from both lists and names each one's list.
    page.get_by_role("checkbox", name="Book flights").click()
    tab(page, "Completed").click()
    expect(heading(page, "Completed")).to_be_visible()
    assert task_titles(page) == ["Buy milk", "Book flights"], task_titles(page)
    expect(page.locator(".mobile-lab-row-detail")).to_have_text(["Inbox", "Today"])
    page.get_by_role("checkbox", name="Book flights").click()
    assert task_titles(page) == ["Buy milk"], task_titles(page)

    tab(page, "Inbox").click()
    page.get_by_role("button", name="List actions").click()
    page.get_by_role("menuitem", name="Clear completed").click()
    assert task_titles(page) == ["Call Sam back"], task_titles(page)

    task_action(page, "Call Sam back", "Delete")
    expect(page.get_by_text("Nothing in Inbox yet.")).to_be_visible()

    saved = page.evaluate("() => Object.keys(localStorage)")
    assert saved == [STORAGE_KEY], saved
    tasks = json.loads(page.evaluate(f"() => localStorage.getItem('{STORAGE_KEY}')"))
    assert [(task["title"], task["list"], task["done"]) for task in tasks] == [
        ("Book flights", "today", False)
    ], tasks

    # Nothing sticks out past the screen, even at 320px.
    overflow = page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
    assert overflow <= 0, (width, overflow)
    print(
        f"{width}x{height}: add, complete, reorder, rename, hide and clear completed, move between lists, "
        "deep-link reload, Completed across lists, delete and saved storage passed",
        flush=True,
    )


def verify_create_and_search(page: Page) -> None:
    page.goto(BASE + ROUTE + "/")
    page.evaluate("() => localStorage.clear()")
    page.reload()

    # Create opens a list with its field focused for a new task.
    page.get_by_role("button", name="Create").click()
    page.get_by_role("menuitem", name="New task in Today").click()
    page.wait_for_url(BASE + ROUTE + "/today")
    field = page.get_by_label("New task")
    expect(field).to_be_focused()
    field.fill("Water plants")
    field.press("Enter")
    assert task_titles(page) == ["Water plants"], task_titles(page)

    # Choosing the same row again focuses the field again.
    page.get_by_role("heading", level=1).click()
    page.get_by_role("button", name="Create").click()
    page.get_by_role("menuitem", name="New task in Inbox").click()
    page.wait_for_url(BASE + ROUTE + "/")
    expect(page.get_by_label("New task")).to_be_focused()
    add(page, "Plan the week")

    # More holds every destination as a link in its menu; Search is under it.
    page.get_by_role("button", name="More").click()
    menu = page.get_by_role("menu", name="All destinations")
    expect(menu.locator("a[role=menuitem][href]")).to_have_text(["Inbox", "Today", "Completed", "Search", "Settings"])
    menu.get_by_role("menuitem", name="Search").click()
    page.wait_for_url(BASE + ROUTE + "/search")
    expect(heading(page, "Search")).to_be_visible()
    expect(page.locator('[data-mobile-slot="more"][data-selected="true"]')).to_have_count(1)
    page.get_by_label("Search tasks").fill("week")
    assert task_titles(page) == ["Plan the week"], task_titles(page)
    expect(page.locator(".mobile-lab-row-detail")).to_have_text(["Inbox"])
    page.get_by_label("Search tasks").fill("nothing like this")
    expect(page.get_by_text("No tasks match.")).to_be_visible()
    print("Create opens a list with its field focused; More lists every destination; Search finds tasks", flush=True)


def verify_top_actions_after_history(page: Page) -> None:
    # A page's menu left open by Back must not keep the previous page's capsule hidden.
    page.goto(BASE + ROUTE + "/completed")
    tab(page, "Inbox").click()
    page.wait_for_url(BASE + ROUTE + "/")
    page.get_by_role("button", name="List actions").click()
    expect(page.get_by_role("menu")).to_be_visible()
    page.go_back()
    page.wait_for_url(BASE + ROUTE + "/completed")
    capsule = page.locator(".mobile-lab-top-actions")
    expect(capsule).to_have_attribute("data-menu-open", "false")
    expect(capsule).to_have_css("opacity", "1")
    page.get_by_role("button", name="Completed actions").click()
    expect(page.get_by_role("menuitem", name="Clear all completed")).to_be_visible()
    print("Top actions: Back with a menu open leaves the next page's actions usable", flush=True)


def verify_settings(page: Page) -> None:
    page.goto(BASE + ROUTE + "/settings")
    expect(heading(page, "Settings")).to_be_visible()
    html = page.locator("html")
    expect(html).not_to_have_class("dark")

    # Display changes the whole page, including the colour the browser chrome uses.
    page.get_by_role("button", name="Display: System").click()
    page.get_by_role("menuitemradio", name="Dark").click()
    expect(html).to_have_class("dark")
    colors = page.evaluate(
        "() => [...document.querySelectorAll('meta[name=\"theme-color\"]')].map((meta) => meta.content)"
    )
    assert colors == ["#0a0a0a", "#0a0a0a"], colors
    scheme = page.evaluate("() => getComputedStyle(document.documentElement).colorScheme")
    assert scheme == "dark", scheme

    page.get_by_role("link", name="Customize tabs").click()
    page.wait_for_url(BASE + ROUTE + "/settings/tabs")
    expect(heading(page, "Customize tabs")).to_be_visible()
    expect(page.get_by_role("link", name="Back to Settings")).to_be_visible()
    page.get_by_role("link", name="Back to Settings").click()
    page.wait_for_url(BASE + ROUTE + "/settings")
    print("Settings: Display switches the page and theme-color to dark; Customize tabs opens and returns", flush=True)


def verify_navigation_composition(page: Page) -> None:
    page.goto(BASE + ROUTE + "/")
    # Scrub from Inbox to Today without clicking a route link.
    expect(tab(page, "Inbox")).to_be_visible()
    inbox = tab(page, "Inbox").bounding_box()
    today = tab(page, "Today").bounding_box()
    assert inbox and today
    start = {"x": inbox["x"] + inbox["width"] / 2, "y": inbox["y"] + inbox["height"] / 2}
    end = {"x": today["x"] + today["width"] / 2, "y": today["y"] + today["height"] / 2}
    touch = page.context.new_cdp_session(page)
    touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [start]})
    for step in range(1, 9):
        point = {"x": start["x"] + (end["x"] - start["x"]) * step / 8, "y": start["y"]}
        touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [point]})
    expect(page.locator(".mobile-lab-track")).to_have_attribute("data-scrubbing", "true")
    touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    touch.detach()
    page.wait_for_url(BASE + ROUTE + "/today", timeout=5000)
    expect(page.locator('[data-mobile-slot="today"]')).to_have_attribute("data-selected", "true")

    more = page.get_by_role("button", name="More")
    menu = page.get_by_role("menu", name="All destinations")
    # Back with the menu open closes it and brings the bar back.
    more.click()
    expect(menu).to_be_visible()
    page.go_back()
    page.wait_for_url(BASE + ROUTE + "/")
    expect(menu).to_have_count(0)
    expect(page.locator(".mobile-lab-bar-frame")).to_have_css("opacity", "1")
    page.go_forward()
    page.wait_for_url(BASE + ROUTE + "/today")

    # The menu opens on the current destination; arrow keys move on from it.
    more.click()
    expect(menu.get_by_role("menuitem", name="Today")).to_be_focused()
    expect(menu.get_by_role("menuitem", name="Today")).to_have_attribute("aria-current", "page")
    page.keyboard.press("ArrowDown")
    expect(menu.get_by_role("menuitem", name="Completed")).to_be_focused()
    page.keyboard.press("Escape")
    expect(more).to_be_focused()
    expect(more).to_have_attribute("aria-expanded", "false")
    expect(menu).to_have_count(0)

    # More's editor commits to the same session preferences used by Settings.
    more.click()
    page.get_by_role("menuitem", name="Customize tabs").click()
    dialog = page.get_by_role("dialog", name="Customize")
    expect(dialog).to_be_visible()
    search_grip = dialog.get_by_role("button", name="Reorder Search", exact=False)
    search_grip.focus()
    search_grip.press("ArrowUp")
    expect(dialog.locator('[data-customize-row="search"]')).to_have_attribute("data-in-bar", "true")
    expect(search_grip).to_be_focused()
    dialog.get_by_role("button", name="Hide Inbox").click()
    expect(dialog.get_by_role("button", name="Show Inbox")).to_be_focused()
    dialog.get_by_role("button", name="Hide Completed").click()
    expect(dialog.get_by_role("button", name="Hide Today")).to_be_disabled()
    dialog.get_by_role("button", name="Close sheet").click()
    expect(dialog).to_have_count(0)
    expect(more).to_be_focused()
    more.click()
    expect(menu.locator("a[role=menuitem][href]")).to_have_text(["Today", "Search", "Settings"])
    menu.get_by_role("menuitem", name="Settings").click()
    page.wait_for_url(BASE + ROUTE + "/settings")
    page.get_by_role("link", name="Customize tabs").click()
    page.wait_for_url(BASE + ROUTE + "/settings/tabs")
    expect(page.get_by_role("button", name="Show Inbox")).to_be_visible()
    page.get_by_role("button", name="Reset tabs").click()
    expect(page.get_by_role("button", name="Hide Inbox")).to_be_enabled()
    expect(page.locator('[data-customize-row="inbox"]')).to_have_attribute("data-in-bar", "true")
    print("Navigation composition: scrub, More menu Back/focus/arrows/Escape, drawer keyboard reorder, hide floor, shared Settings/reset passed", flush=True)


def verify_home_screen_setup(page: Page) -> None:
    page.goto(BASE + ROUTE + "/")
    viewport = page.locator('meta[name="viewport"]').get_attribute("content") or ""
    assert "viewport-fit=cover" in viewport, viewport
    style = page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').get_attribute("content")
    assert style == "default", style
    href = page.locator('link[rel="manifest"]').get_attribute("href")
    assert href == ROUTE + "/manifest.webmanifest", href
    response = page.request.get(BASE + href)
    assert response.ok, response.status
    manifest = response.json()
    assert manifest["scope"] == ROUTE + "/" and manifest["start_url"] == ROUTE + "/", manifest
    for icon in [*(BASE + ROUTE + "/" + i["src"] for i in manifest["icons"]), BASE + ROUTE + "/apple-touch-icon.png"]:
        icon_response = page.request.get(icon)
        assert icon_response.ok and icon_response.headers["content-type"] == "image/png", icon
    print("Home Screen setup: viewport-fit=cover, status bar style, manifest scoped to the template, icons served", flush=True)


def verify_dark(page: Page) -> None:
    page.goto(BASE + ROUTE + "/")
    expect(page.locator("html")).to_have_class("dark")
    scheme = page.evaluate("() => getComputedStyle(document.documentElement).colorScheme")
    assert scheme == "dark", scheme
    print("Dark mode follows the device", flush=True)


def main() -> None:
    with sync_playwright() as playwright:
        # Normally use Playwright's pinned browser. Permit an externally
        # provisioned executable for local isolated environments without CDN access.
        executable = os.environ.get("UI_LAB_CHROMIUM_EXECUTABLE")
        browser = playwright.chromium.launch(executable_path=executable)
        print(f"Chromium {browser.version}", flush=True)
        errors: list[str] = []
        for width, height in SIZES:
            page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True)
            page.on("pageerror", lambda error: errors.append(str(error)))
            verify_lists(page, width, height)
            page.close()
            for scheme in ("light", "dark"):
                page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=True, has_touch=True, color_scheme=scheme)
                page.on("pageerror", lambda error: errors.append(str(error)))
                verify_long_titles(page, width, height)
                page.close()
        for check in (
            verify_create_and_search,
            verify_top_actions_after_history,
            verify_settings,
            verify_navigation_composition,
            verify_home_screen_setup,
        ):
            page = browser.new_page(viewport={"width": 390, "height": 844}, color_scheme="light", is_mobile=check is verify_navigation_composition, has_touch=check is verify_navigation_composition)
            page.on("pageerror", lambda error: errors.append(str(error)))
            check(page)
            page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844}, color_scheme="dark")
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_dark(page)
        page.close()
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
