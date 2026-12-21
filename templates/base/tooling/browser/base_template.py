"""Verify the base todo template against its built app on localhost."""

import json
import os

from playwright.sync_api import Page, expect, sync_playwright

BASE = os.environ.get("UI_LAB_TEMPLATE_URL", "http://127.0.0.1:4176")
ROUTE = "/templates/base"
STORAGE_KEY = "ui-lab:templates/base:tasks"
SIZES = [(320, 568), (390, 844)]


def task_titles(page: Page) -> list[str]:
    return page.locator("ol > li label").all_inner_texts()


def add(page: Page, title: str) -> None:
    page.get_by_label("New task").fill(title)
    page.get_by_role("button", name="Add", exact=True).click()


def verify_tasks(page: Page, width: int, height: int) -> None:
    page.goto(BASE + ROUTE + "/")
    page.evaluate("() => localStorage.clear()")
    page.reload()
    expect(page.get_by_role("heading", name="Inbox")).to_be_visible()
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

    page.get_by_role("button", name="Move Buy milk down").click()
    assert task_titles(page) == ["Call Sam", "Buy milk", "Book flights"], task_titles(page)
    expect(page.get_by_role("button", name="Move Call Sam up")).to_be_disabled()
    expect(page.get_by_role("button", name="Move Book flights down")).to_be_disabled()

    page.get_by_role("button", name="Rename Call Sam").click()
    field = page.get_by_role("textbox", name="Rename Call Sam")
    expect(field).to_be_focused()
    field.fill("Call Sam back")
    field.press("Enter")
    assert task_titles(page) == ["Call Sam back", "Buy milk", "Book flights"], task_titles(page)

    page.get_by_role("button", name="Rename Book flights").click()
    page.get_by_role("textbox", name="Rename Book flights").fill("Ignored")
    page.get_by_role("textbox", name="Rename Book flights").press("Escape")
    assert task_titles(page) == ["Call Sam back", "Buy milk", "Book flights"], task_titles(page)

    page.get_by_role("button", name="Move Book flights to Today").click()
    page.get_by_role("link", name="Today").click()
    page.wait_for_url(BASE + ROUTE + "/today")
    assert task_titles(page) == ["Book flights"], task_titles(page)

    # A reload of a deep link comes back to the same list with the tasks saved.
    page.reload()
    expect(page.get_by_role("heading", name="Today")).to_be_visible()
    assert task_titles(page) == ["Book flights"], task_titles(page)

    page.get_by_role("button", name="Delete Book flights").click()
    expect(page.get_by_text("Nothing in Today yet.")).to_be_visible()
    page.get_by_role("link", name="Inbox").click()
    expect(page.get_by_role("checkbox", name="Buy milk")).to_be_checked()

    saved = page.evaluate("() => Object.keys(localStorage)")
    assert saved == [STORAGE_KEY], saved
    tasks = json.loads(page.evaluate(f"() => localStorage.getItem('{STORAGE_KEY}')"))
    assert [task["title"] for task in tasks] == ["Call Sam back", "Buy milk"], tasks

    # Nothing in a row sticks out past the screen, even at 320px.
    overflow = page.evaluate("() => document.documentElement.scrollWidth - innerWidth")
    assert overflow <= 0, (width, overflow)
    print(f"{width}x{height}: add, complete, reorder, rename, cancel, move between lists, deep-link reload, delete and saved storage passed", flush=True)


def verify_two_tabs(first: Page, second: Page) -> None:
    first.goto(BASE + ROUTE + "/")
    first.evaluate("() => localStorage.clear()")
    first.reload()
    second.goto(BASE + ROUTE + "/")

    # Each tab takes what the other saved, so neither writes over the other's changes.
    add(first, "From the first tab")
    expect(second.get_by_role("checkbox", name="From the first tab")).to_be_visible()
    add(second, "From the second tab")
    expect(first.get_by_role("checkbox", name="From the second tab")).to_be_visible()
    first.get_by_role("button", name="Delete From the first tab").click()
    expect(second.get_by_role("checkbox", name="From the first tab")).to_have_count(0)
    second.get_by_role("checkbox", name="From the second tab").click()
    expect(first.get_by_role("checkbox", name="From the second tab")).to_be_checked()

    first.reload()
    assert task_titles(first) == ["From the second tab"], task_titles(first)
    tasks = json.loads(first.evaluate(f"() => localStorage.getItem('{STORAGE_KEY}')"))
    assert tasks == [{**tasks[0], "title": "From the second tab", "done": True}], tasks
    print("Two tabs: adds, deletes and completions in one tab show in the other and both survive a reload", flush=True)


def verify_late_storage_event(first: Page, second: Page) -> None:
    # Two tabs saving at once: storage already holds the newer list when an event
    # with an older one arrives. The tab must show what's saved and write nothing.
    newer = [{"id": "n", "title": "Newer save", "done": False, "list": "inbox"}]
    older = [{"id": "o", "title": "Older save", "done": False, "list": "inbox"}]
    first.evaluate(
        """([key, newer, older]) => {
            window.__writes = 0;
            const setItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (...args) { window.__writes += 1; return setItem.apply(this, args); };
            setItem.call(localStorage, key, JSON.stringify(newer));
            dispatchEvent(new StorageEvent("storage", {
                key, newValue: JSON.stringify(older), storageArea: localStorage,
            }));
        }""",
        [STORAGE_KEY, newer, older],
    )
    expect(first.get_by_role("checkbox", name="Newer save")).to_be_visible()
    expect(first.get_by_role("checkbox", name="Older save")).to_have_count(0)
    first.wait_for_timeout(500)
    assert first.evaluate("() => window.__writes") == 0, "a list taken from storage was written back"
    assert json.loads(second.evaluate(f"() => localStorage.getItem('{STORAGE_KEY}')")) == newer
    print("Late storage event: the tab shows the newest save and writes nothing back", flush=True)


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
            verify_tasks(page, width, height)
            page.close()
        context = browser.new_context(viewport={"width": 390, "height": 844})
        first, second = context.new_page(), context.new_page()
        for tab in (first, second):
            tab.on("pageerror", lambda error: errors.append(str(error)))
        verify_two_tabs(first, second)
        verify_late_storage_event(first, second)
        context.close()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_home_screen_setup(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844}, color_scheme="dark")
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_dark(page)
        page.close()
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
