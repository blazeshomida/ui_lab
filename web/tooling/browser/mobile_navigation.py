"""Verify the mobile navigation experiment against the built SPA on localhost."""

import json
import os
from pathlib import Path
from collections.abc import Callable

from playwright.sync_api import Locator, Page, expect, sync_playwright

BASE = os.environ.get("UI_LAB_URL", "http://127.0.0.1:4175")
ROUTE = "/experiments/mobile-navigation"
EVIDENCE = os.environ.get("UI_LAB_MOBILE_EVIDENCE")
SIZES = [(320, 568), (390, 844), (430, 932)]
SHEET = "[data-mobile-sheet]"
INDICATOR = "[data-mobile-indicator]"

# Capture CSS-space geometry directly on animation frames. The clipped viewport
# must not scroll when Base UI focuses the popup during its translated entry.
CAPTURE = """() => {
    window.__mobileFrames = [];
    const started = performance.now();
    function sample(now) {
        const sheet = document.querySelector('[data-mobile-sheet]');
        if (sheet) {
            const rect = sheet.getBoundingClientRect();
            const style = getComputedStyle(sheet);
            const viewport = sheet.closest('.mobile-lab-sheet-viewport');
            window.__mobileFrames.push({
                time: now - started, top: rect.top, bottom: rect.bottom,
                height: rect.height, transform: style.transform,
                translateY: style.transform === 'none' ? 0 :
                    new DOMMatrixReadOnly(style.transform).m42,
                pageScroll: window.scrollY, viewportScroll: viewport.scrollTop,
                contentScroll: sheet.querySelector('.mobile-lab-sheet-content').scrollTop
            });
        }
        if (now - started < 530) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
}"""


def heading(page: Page, label: str) -> None:
    expect(page.get_by_role("heading", name=label, exact=True)).to_be_visible()


def active(page: Page, slot: str) -> None:
    selected = page.locator("[data-mobile-slot][data-selected=true]")
    expect(selected).to_have_count(1)
    expect(selected).to_have_attribute("data-mobile-slot", slot)
    expect(page.locator(INDICATOR)).to_have_count(1)
    expect(selected.locator(INDICATOR)).to_have_count(1)
    # Wait for the shared indicator to settle at its destination.
    page.wait_for_function(
        """() => {
            const selected = document.querySelector('[data-mobile-slot][data-selected=true]');
            const a = selected.getBoundingClientRect();
            const b = selected.querySelector('[data-mobile-indicator]').getBoundingClientRect();
            return Math.abs(a.left - b.left) <= 2 && Math.abs(a.right - b.right) <= 2;
        }"""
    )


def no_overflow(page: Page) -> None:
    assert page.evaluate(
        """() => document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('[data-mobile-slot], .mobile-lab-create')].every(
             el => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 44 && r.width >= 44; })"""
    )


def evidence(page: Page, filename: str, frames: list | None = None) -> None:
    if EVIDENCE:
        directory = Path(EVIDENCE)
        directory.mkdir(parents=True, exist_ok=True)
        if frames is None:
            page.screenshot(path=directory / f"{filename}.png")
        else:
            (directory / f"{filename}.json").write_text(json.dumps(frames, indent=2))


def capture(page: Page, action: Callable[[], None]) -> list:
    page.evaluate(CAPTURE)
    action()
    # Coverage is based on all rAF samples, not a single screenshot or sleep.
    page.wait_for_timeout(570)
    return page.evaluate("window.__mobileFrames")


def motion_frames(frames: list, direction: str, resting_top: float, height: float, scroll: float) -> None:
    assert len(frames) >= 4, frames
    assert all(abs(f["height"] - height) <= 2 for f in frames), frames
    assert all(abs(f["bottom"] - f["top"] - height) <= 2 for f in frames), frames
    assert all(abs(f["pageScroll"] - scroll) <= 2 for f in frames), frames
    assert all(abs(f["viewportScroll"]) <= 1 and abs(f["contentScroll"]) <= 1 for f in frames), frames
    offsets = [f["translateY"] for f in frames]
    assert all(abs(f["top"] - resting_top - f["translateY"]) <= 2 for f in frames), frames
    assert all(-2 <= offset <= height + 2 for offset in offsets), frames
    if direction == "enter":
        assert offsets[0] >= height * 0.65 and abs(offsets[-1]) <= 2, frames
        assert all(b <= a + 2 for a, b in zip(offsets, offsets[1:])), frames
    else:
        assert abs(offsets[0]) <= 2 and offsets[-1] >= height * 0.85, frames
        assert all(b >= a - 2 for a, b in zip(offsets, offsets[1:])), frames


def verify_sheet(page: Page, trigger: Locator, variant: str, label: str, width: int, height: int) -> None:
    # Playwright scrolls a trigger into view before clicking; do it first so the
    # baseline reflects the scroll position the sheet must preserve.
    trigger.evaluate("(el) => el.scrollIntoView({ block: 'center' })")
    start_scroll = page.evaluate("scrollY")
    enter = capture(page, trigger.click)
    sheet = page.locator(SHEET)
    expect(sheet).to_be_visible()
    expect(sheet).to_have_attribute("data-mobile-sheet", variant)
    expect(sheet).to_be_focused()
    rect = sheet.bounding_box()
    assert rect is not None
    assert abs(rect["y"] + rect["height"] - height) <= 2, rect
    assert abs(rect["width"] - width) <= 2, rect
    assert sheet.evaluate("(el) => el.scrollWidth <= el.clientWidth")
    if variant == "full":
        assert abs(rect["height"] - height) <= 2, rect
    else:
        assert 0 < rect["height"] < height - 12, rect
    motion_frames(enter, "enter", rect["y"], rect["height"], start_scroll)
    evidence(page, f"{width}x{height}-{label}-enter", enter)
    evidence(page, f"{width}x{height}-{label}")
    # Focus cannot escape the modal by normal keyboard traversal.
    for _ in range(6):
        page.keyboard.press("Tab")
        # Base UI's focus guards may receive focus briefly before redirecting.
        page.wait_for_function(
            "() => document.querySelector('[data-mobile-sheet]').contains(document.activeElement)",
            timeout=1000,
        )
    # Move focus back to the popup without changing its scroll for exit sampling.
    sheet.focus()
    exit_frames = capture(page, lambda: page.keyboard.press("Escape"))
    expect(sheet).to_have_count(0)
    expect(trigger).to_be_focused()
    assert abs(page.evaluate("scrollY") - start_scroll) <= 2
    motion_frames(exit_frames, "exit", rect["y"], rect["height"], start_scroll)
    evidence(page, f"{width}x{height}-{label}-exit", exit_frames)
    print(f"{width}x{height} {label}: {len(enter)} entry / {len(exit_frames)} exit frames; stable height {rect['height']:.1f}, scroll {start_scroll}", flush=True)


ROUTES = [
    ("", "Inbox", "inbox"), ("/reviews", "Reviews", "reviews"),
    ("/my-issues", "My Issues", "my-issues"), ("/favorites", "Favorites", "more"),
    ("/drafts", "Drafts", "more"), ("/workspace", "Workspace", "more"),
    ("/teams", "Teams", "more"), ("/settings", "Settings", "more"),
    ("/search", "Search", "more"), ("/settings/tabs", "Customize tabs", "more"),
    ("/settings/notifications", "Notifications", "more"),
]


def bar_link(page: Page, label: str) -> Locator:
    return page.get_by_label("Mobile destinations").get_by_role("link", name=label, exact=True)


def verify_more_sheets(page: Page, more: Locator) -> None:
    """The More header closes the expanded bar, then opens its sheet; focus returns to More."""
    sheet = page.locator(SHEET)
    panel = page.locator(".mobile-lab-expanded")
    more.click()
    page.get_by_role("button", name="Customize tabs").click()
    expect(sheet).to_be_visible()
    expect(panel).to_have_attribute("aria-hidden", "true")
    expect(sheet).to_have_attribute("data-mobile-sheet", "full")
    expect(page.get_by_role("heading", name="Customize", exact=True)).to_be_visible()
    expect(sheet.locator("[data-customize-row]")).to_have_count(9)
    page.wait_for_timeout(450)
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)
    expect(more).to_be_focused()
    more.click()
    page.get_by_role("button", name="Switch workspace, Fieldnotes").click()
    expect(sheet).to_be_visible()
    expect(panel).to_have_attribute("aria-hidden", "true")
    expect(sheet).to_have_attribute("data-mobile-sheet", "partial")
    page.wait_for_timeout(350)
    page.get_by_role("button", name="Fieldnotes, current workspace").click()
    expect(sheet).to_have_count(0)
    expect(more).to_be_focused()


def verify_settings(page: Page) -> None:
    """Customize tabs is a pushed page from Settings; Display drives the scoped theme."""
    theme = page.locator(".mobile-lab-theme")
    page.get_by_role("link", name="Customize tabs").click()
    heading(page, "Customize tabs")
    active(page, "more")
    expect(page.locator("[data-customize-row]")).to_have_count(9)
    expect(page.locator(SHEET)).to_have_count(0)
    page.get_by_role("link", name="Back to Settings").click()
    heading(page, "Settings")
    page.get_by_role("link", name="Notifications").click()
    heading(page, "Notifications")
    page.go_back()
    heading(page, "Settings")
    page.get_by_role("button", name="Display: Light").click()
    page.get_by_role("menuitemradio", name="Dark").click()
    expect(theme).to_have_class("mobile-lab-theme dark")
    page.get_by_role("button", name="Display: Dark").click()
    page.get_by_role("menuitemradio", name="Light").click()
    expect(theme).to_have_class("mobile-lab-theme")


BAR_GEOMETRY = """() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
    const bar = document.querySelector('.mobile-lab-bar');
    return {
        bar: box(bar),
        panel: box(document.querySelector('.mobile-lab-expanded')),
        create: box(document.querySelector('.mobile-lab-create')),
        radius: parseFloat(getComputedStyle(bar).borderTopLeftRadius),
        track: getComputedStyle(document.querySelector('.mobile-lab-track')).opacity,
        visibility: getComputedStyle(document.querySelector('.mobile-lab-expanded')).visibility,
    };
}"""


def settle_bar(page: Page) -> dict:
    """Wait until the bar's height stops changing between animation frames."""
    page.wait_for_function(
        """() => new Promise((resolve) => {
            const bar = document.querySelector('.mobile-lab-bar');
            let last = bar.getBoundingClientRect().height, stable = 0;
            const tick = () => {
                const now = bar.getBoundingClientRect().height;
                stable = Math.abs(now - last) < 0.25 ? stable + 1 : 0;
                last = now;
                if (stable >= 6) resolve(true); else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        })"""
    )
    return page.evaluate(BAR_GEOMETRY)


def verify_expansion(page: Page, height: int) -> None:
    """The open menu is the bar itself, grown upward at the bar's width beside Create."""
    expanded = settle_bar(page)
    bar, panel, create = expanded["bar"], expanded["panel"], expanded["create"]
    # The menu fills the bar inside its 1px glass border.
    assert abs(panel["width"] - (bar["width"] - 2)) <= 1, expanded
    assert abs(panel["left"] - bar["left"] - 1) <= 1 and abs(bar["right"] - panel["right"] - 1) <= 1, expanded
    assert abs(create["left"] - bar["right"] - 8) <= 1, expanded
    assert abs(create["bottom"] - bar["bottom"]) <= 1, expanded
    assert bar["height"] > 200, expanded
    assert bar["height"] <= height - 100 + 1, expanded
    assert abs(expanded["radius"] - 32) <= 0.5 and expanded["track"] == "0" and expanded["visibility"] == "visible", expanded
    page.keyboard.press("Escape")
    closed = settle_bar(page)
    assert abs(closed["bar"]["width"] - bar["width"]) <= 1, (closed, expanded)
    assert abs(closed["bar"]["bottom"] - bar["bottom"]) <= 1 and abs(closed["bar"]["height"] - 60) <= 1, closed
    assert abs(closed["radius"] - 30) <= 0.5 and closed["track"] == "1", closed
    page.wait_for_function("() => getComputedStyle(document.querySelector('.mobile-lab-expanded')).visibility === 'hidden'")
    page.locator('[data-mobile-slot="more"]').click()


def verify(page: Page, width: int, height: int) -> None:
    for suffix, label, slot in ROUTES:
        page.goto(BASE + ROUTE + suffix)
        heading(page, label)
        active(page, slot)
        page.reload()
        heading(page, label)
        active(page, slot)
        no_overflow(page)

    bar_link(page, "Inbox").click()
    heading(page, "Inbox")
    active(page, "inbox")
    bar_link(page, "Reviews").click()
    bar_link(page, "My Issues").click()
    heading(page, "My Issues")
    active(page, "my-issues")
    page.go_back()
    heading(page, "Reviews")
    page.go_forward()
    heading(page, "My Issues")
    active(page, "my-issues")
    more = page.locator('[data-mobile-slot="more"]')
    more.focus()
    page.keyboard.press("Enter")
    # Opening focuses the current destination; Shift+Tab reaches the header controls.
    menu = page.get_by_label("All destinations")
    expect(menu.get_by_role("link", name="My Issues", exact=True)).to_be_focused()
    page.keyboard.press("Tab")
    expect(menu.get_by_role("link", name="Favorites", exact=True)).to_be_focused()
    for _ in range(4):
        page.keyboard.press("Shift+Tab")
    expect(page.get_by_role("button", name="Customize tabs")).to_be_focused()
    page.keyboard.press("Shift+Tab")
    expect(page.get_by_role("button", name="Switch workspace, Fieldnotes")).to_be_focused()
    page.keyboard.press("Escape")
    expect(more).to_be_focused()
    # Closing returns the indicator to the route's slot.
    active(page, "my-issues")
    search = page.get_by_role("link", name="Search", exact=True)
    expect(search).to_have_count(0)
    more.click()
    # Outside press dismisses; the tall menu can cover the page title on small screens.
    page.mouse.click(8, 8)
    expect(search).to_have_count(0)
    more.click()
    # The indicator follows the open menu to the More slot.
    page.wait_for_function(
        """() => {
            const slot = document.querySelector('[data-mobile-slot="more"]');
            const indicator = slot.querySelector('[data-mobile-indicator]');
            if (!indicator) return false;
            const a = slot.getBoundingClientRect(), b = indicator.getBoundingClientRect();
            return Math.abs(a.left - b.left) <= 2 && Math.abs(a.right - b.right) <= 2;
        }"""
    )
    expect(page.locator(INDICATOR)).to_have_count(1)
    # Pointer opens focus the current destination too.
    expect(menu.get_by_role("link", name="My Issues", exact=True)).to_be_focused()
    verify_expansion(page, height)
    # Every destination is listed, and the current bar destination is marked.
    expect(menu.get_by_role("link")).to_have_count(9)
    expect(menu.get_by_role("link", name="My Issues", exact=True)).to_have_attribute("aria-current", "page")
    evidence(page, f"{width}x{height}-overflow")
    menu.get_by_role("link", name="Favorites", exact=True).click()
    heading(page, "Favorites")
    active(page, "more")
    expect(more).to_have_accessible_name("More, current destination: Favorites")
    expect(page.get_by_text("Your favorites will appear here.")).to_be_visible()
    more.click()
    expect(search).to_be_visible()
    search.click()
    heading(page, "Search")
    active(page, "more")
    more.click()
    expect(search).to_have_attribute("aria-current", "page")
    settings = page.get_by_role("link", name="Settings", exact=True)
    settings.click()
    heading(page, "Settings")
    active(page, "more")
    page.go_back()
    heading(page, "Search")
    page.go_forward()
    heading(page, "Settings")
    active(page, "more")
    verify_more_sheets(page, more)
    verify_settings(page)

    full = page.get_by_role("button", name="Full-screen sheet")
    verify_sheet(page, full, "full", "full", width, height)

    partial = page.get_by_role("button", name="Partial-height sheet")
    verify_sheet(page, partial, "partial", "partial", width, height)
    partial.click()
    expect(page.locator(SHEET)).to_have_count(1)
    page.keyboard.press("Escape")
    page.keyboard.press("Escape")
    expect(page.locator(SHEET)).to_have_count(0)
    expect(partial).to_be_focused()
    partial.click()
    expect(page.locator(SHEET)).to_be_visible()
    page.wait_for_timeout(320)
    # An outside tap dismisses rather than activating the background.
    page.mouse.click(8, 8)
    expect(page.locator(SHEET)).to_have_count(0)
    expect(partial).to_be_focused()

    long = page.get_by_role("button", name="Long partial sheet")
    long.click()
    expect(page.locator(SHEET)).to_be_visible()
    page.wait_for_timeout(320)
    content = page.locator(".mobile-lab-sheet-content")
    assert content.evaluate("(el) => el.scrollHeight > el.clientHeight")
    content.evaluate("(el) => el.scrollTop = el.scrollHeight")
    assert content.evaluate("(el) => el.scrollTop > 0")
    close = page.get_by_role("button", name="Close sheet")
    expect(close).to_be_in_viewport()
    evidence(page, f"{width}x{height}-long")
    close.click()
    expect(page.locator(SHEET)).to_have_count(0)
    expect(long).to_be_focused()

    bar_link(page, "Inbox").click()
    heading(page, "Inbox")
    page.evaluate("scrollTo(0, document.documentElement.scrollHeight)")
    last = page.locator(".mobile-lab-items li").last.bounding_box()
    chrome = page.locator(".mobile-lab-chrome").bounding_box()
    assert last and chrome and last["y"] + last["height"] <= chrome["y"], (last, chrome)
    page.evaluate("scrollTo(0, 180)")
    assert page.evaluate("scrollY") > 0
    create = page.get_by_role("button", name="Create")
    verify_sheet(page, create, "partial", "create", width, height)
    active(page, "inbox")
    no_overflow(page)
    # Escape during entry; immediately reopen when the first exit completes.
    for _ in range(2):
        create.click()
        expect(page.locator(SHEET)).to_have_count(1)
        page.keyboard.press("Escape")
        page.keyboard.press("Escape")
        expect(page.locator(SHEET)).to_have_count(0)
        expect(create).to_be_focused()
    # Reopen overflow then press Create; no overlapping popover and dialog.
    more.click()
    expect(search).to_be_visible()
    create.click()
    expect(search).to_have_count(0)
    expect(page.locator(SHEET)).to_be_visible()
    # A mock create action dismisses the sheet without changing the route.
    page.get_by_role("button", name="New note").click()
    expect(page.locator(SHEET)).to_have_count(0)
    expect(create).to_be_focused()
    active(page, "inbox")
    print(f"{width}x{height}: routes, history, overflow, More sheets, Settings pages, keyboard, long content, interrupted entry and focus passed", flush=True)



def verify_indicator_motion(page: Page) -> None:
    page.goto(BASE + ROUTE)
    heading(page, "Inbox")
    active(page, "inbox")
    start = page.locator(INDICATOR).bounding_box()
    target = page.locator('[data-mobile-slot="my-issues"]').bounding_box()
    assert start and target
    page.evaluate("""() => {
        window.__indicatorFrames = [];
        const started = performance.now();
        function sample(now) {
            const indicator = document.querySelector('[data-mobile-indicator]');
            if (indicator) window.__indicatorFrames.push(indicator.getBoundingClientRect().left);
            if (now - started < 430) requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
    }""")
    bar_link(page, "My Issues").click()
    active(page, "my-issues")
    page.wait_for_timeout(450)
    frames = page.evaluate("window.__indicatorFrames")
    assert any(start["x"] + 3 < x < target["x"] - 3 for x in frames), frames
    assert abs(frames[-1] - target["x"]) <= 2, frames
    print("Motion: shared indicator sampled at intermediate and target positions", flush=True)


def verify_safe_area(page: Page) -> None:
    page.goto(BASE + ROUTE + "/settings")
    heading(page, "Settings")
    session = page.context.new_cdp_session(page)
    session.send("Emulation.setSafeAreaInsetsOverride", {
        "insets": {"top": 24, "bottom": 34, "left": 8, "right": 20},
    })
    page.wait_for_function("""() => getComputedStyle(document.querySelector('.mobile-lab')).paddingTop === '24px'""")
    chrome = page.locator(".mobile-lab-chrome").bounding_box()
    assert chrome
    assert abs(chrome["x"] - 12) <= 2
    assert abs(chrome["x"] + chrome["width"] - (390 - 20)) <= 2
    assert abs(chrome["y"] + chrome["height"] - (844 - 34 - 12)) <= 2
    for name in ["Partial-height sheet", "Full-screen sheet", "Create"]:
        page.get_by_role("button", name=name).click()
        sheet = page.locator(SHEET)
        expect(sheet).to_be_visible()
        page.wait_for_timeout(320)
        assert sheet.evaluate("(el) => getComputedStyle(el).paddingBottom") == "34px"
        assert sheet.evaluate("(el) => getComputedStyle(el).paddingRight") == "20px"
        if name == "Full-screen sheet":
            assert sheet.evaluate("(el) => getComputedStyle(el).paddingTop") == "24px"
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
    no_overflow(page)
    print("Emulated asymmetric safe-area insets passed for chrome and sheets", flush=True)


def verify_reduced(page: Page) -> None:
    page.goto(BASE + ROUTE + "/settings")
    heading(page, "Settings")
    for name in ["Partial-height sheet", "Full-screen sheet", "Create"]:
        trigger = page.get_by_role("button", name=name)
        trigger.click()
        sheet = page.locator(SHEET)
        expect(sheet).to_be_visible()
        assert sheet.evaluate("(el) => getComputedStyle(el).transitionDuration") == "0s"
        expect(sheet).to_be_focused()
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
        expect(trigger).to_be_focused()
    bar_link(page, "Inbox").click()
    active(page, "inbox")
    no_overflow(page)
    # The bar expands into the menu without a spring.
    page.locator('[data-mobile-slot="more"]').click()
    first = page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.querySelector('.mobile-lab-bar').getBoundingClientRect().height))))")
    settled = settle_bar(page)["bar"]["height"]
    assert first > 200 and abs(first - settled) <= 1, (first, settled)
    page.keyboard.press("Escape")
    print("Reduced motion: sheets have zero CSS duration, the bar expands instantly, indicator settles, focus restored", flush=True)


# Resolve each surface's colour, composited over the page, to a 0-255 grey level.
SURFACE_LEVELS = """() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const page = getComputedStyle(document.querySelector('.mobile-lab-theme')).backgroundColor;
    const level = (color) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = page; ctx.fillRect(0, 0, 1, 1);
        ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const bg = (selector) => getComputedStyle(document.querySelector(selector)).backgroundColor;
    return { page: level(page), bar: level(bg('.mobile-lab-bar')), indicator: level(bg('[data-mobile-indicator]')) };
}"""


def set_appearance(page: Page, current: str, choice: str) -> None:
    page.goto(BASE + ROUTE + "/settings")
    heading(page, "Settings")
    page.get_by_role("button", name=f"Display: {current}").click()
    page.get_by_role("menuitemradio", name=choice).click()
    expect(page.get_by_role("button", name=f"Display: {choice}")).to_be_visible()


def verify_appearance(page: Page) -> None:
    """Capture matched light and dark states; the scoped theme must reach portaled overlays."""
    theme = page.locator(".mobile-lab-theme")
    more = page.locator('[data-mobile-slot="more"]')
    sheet = page.locator(SHEET)
    page.goto(BASE + ROUTE)
    heading(page, "Inbox")
    assert "dark" not in (theme.get_attribute("class") or "")
    surfaces = {}
    for mode in ["light", "dark"]:
        if mode == "dark":
            # Client-side navigation keeps the session-only appearance.
            set_appearance(page, "Light", "Dark")
            expect(theme).to_have_class("mobile-lab-theme dark")
        else:
            page.goto(BASE + ROUTE + "/settings")
            heading(page, "Settings")
        evidence(page, f"390x844-{mode}-settings")
        page.get_by_role("link", name="Customize tabs").click()
        heading(page, "Customize tabs")
        evidence(page, f"390x844-{mode}-customize-page")
        bar_link(page, "Inbox").click()
        active(page, "inbox")
        evidence(page, f"390x844-{mode}-default")
        bar_link(page, "Reviews").click()
        active(page, "reviews")
        evidence(page, f"390x844-{mode}-primary-selected")
        # The selection must read against the glass bar at a glance in both modes.
        levels = page.evaluate(SURFACE_LEVELS)
        assert levels["indicator"] - levels["bar"] >= (6 if mode == "light" else 18), (mode, levels)
        assert levels["bar"] - levels["page"] >= (-30 if mode == "light" else 10), (mode, levels)
        more.click()
        expanded = page.locator('.mobile-lab-bar[data-expanded="true"]')
        expect(expanded).to_be_visible()
        assert expanded.evaluate("(el) => !!el.closest('.mobile-lab-theme')")
        surfaces[mode] = expanded.evaluate("(el) => getComputedStyle(el).backgroundColor")
        page.wait_for_timeout(700)
        evidence(page, f"390x844-{mode}-overflow-open")
        page.get_by_label("All destinations").get_by_role("link", name="Favorites", exact=True).click()
        active(page, "more")
        evidence(page, f"390x844-{mode}-overflow-selected")
        more.click()
        page.get_by_role("button", name="Switch workspace, Fieldnotes").click()
        expect(sheet).to_be_visible()
        page.wait_for_timeout(400)
        evidence(page, f"390x844-{mode}-workspaces")
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
        more.click()
        page.get_by_role("button", name="Customize tabs").click()
        expect(sheet).to_be_visible()
        page.wait_for_timeout(450)
        evidence(page, f"390x844-{mode}-customize-sheet")
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
        page.get_by_role("button", name="Create").click()
        expect(sheet).to_be_visible()
        assert sheet.evaluate("(el) => !!el.closest('.mobile-lab-theme')")
        page.wait_for_timeout(400)
        evidence(page, f"390x844-{mode}-create")
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
        if mode == "light":
            page.goto(BASE + ROUTE + "/settings")
            heading(page, "Settings")
        else:
            more.click()
            page.get_by_role("link", name="Settings", exact=True).click()
            heading(page, "Settings")
        page.get_by_role("button", name="Full-screen sheet").click()
        expect(sheet).to_be_visible()
        page.wait_for_timeout(450)
        evidence(page, f"390x844-{mode}-full")
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
    assert surfaces["light"] != surfaces["dark"], surfaces
    print("Appearance: light default, Display menu dark reaches overflow and sheets", flush=True)



def bar_ids(page: Page) -> list[str]:
    return page.locator(".mobile-lab-bar [data-mobile-slot]").evaluate_all(
        "(els) => els.map((el) => el.dataset.mobileSlot)"
    )


def verify_bar_fit(page: Page, slots: int) -> None:
    """The bar sizes to its slots: no empty space, Create beside it, the group centered."""
    page.wait_for_timeout(320)  # width transition
    geometry = page.evaluate("""() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        const slots = [...document.querySelectorAll('.mobile-lab-bar [data-mobile-slot]')];
        return {
            bar: box('.mobile-lab-bar'), create: box('.mobile-lab-create'), chrome: box('.mobile-lab-chrome'),
            last: slots.at(-1).getBoundingClientRect(), count: slots.length,
            widths: slots.map((slot) => slot.getBoundingClientRect().width),
        };
    }""")
    bar, create, chrome, last = geometry["bar"], geometry["create"], geometry["chrome"], geometry["last"]
    assert geometry["count"] == slots, geometry
    assert bar["right"] - last["right"] <= 6, geometry
    assert abs(create["left"] - bar["right"] - 8) <= 1, geometry
    assert abs((bar["left"] - chrome["left"]) - (chrome["right"] - create["right"])) <= 2, geometry
    assert max(geometry["widths"]) - min(geometry["widths"]) <= 1 and min(geometry["widths"]) >= 44, geometry


def drag_grip(page: Page, row: str, target: str, offset: float) -> None:
    """Drag a Customize row by its grip to `offset` px from the centre of the `target` element."""
    page.locator(target).evaluate("(el) => el.scrollIntoView({ block: 'center' })")
    grip = page.locator(f'[data-customize-row="{row}"] .mobile-lab-grip')
    source, goal = grip.bounding_box(), page.locator(target).bounding_box()
    assert source and goal
    x, y = source["x"] + source["width"] / 2, source["y"] + source["height"] / 2
    target_y = goal["y"] + goal["height"] / 2 + offset
    page.mouse.move(x, y)
    page.mouse.down()
    steps = 30
    for step in range(1, steps + 1):
        page.mouse.move(x, y + (target_y - y) * step / steps)
        page.wait_for_timeout(16)
    page.mouse.up()
    page.wait_for_timeout(450)


def visible_order(page: Page) -> list[str]:
    return page.locator('[data-section="visible"]').evaluate_all("(els) => els.map((el) => el.dataset.customizeRow)")


def verify_customization(page: Page) -> None:
    """The top three of one ordered list fill the bar; both Customize presentations share state."""
    more = page.locator('[data-mobile-slot="more"]')
    menu = page.get_by_label("All destinations")
    sheet = page.locator(SHEET)
    page.goto(BASE + ROUTE)
    heading(page, "Inbox")
    bar_link(page, "Reviews").click()
    heading(page, "Reviews")
    more.click()
    page.get_by_role("link", name="Settings", exact=True).click()
    heading(page, "Settings")
    page.get_by_role("link", name="Customize tabs").click()
    heading(page, "Customize tabs")
    assert bar_ids(page) == ["inbox", "reviews", "my-issues", "more"], bar_ids(page)
    expect(page.get_by_role("heading", name="Pinned")).to_be_visible()
    # "Other" sits after the third row inside the same list.
    after_third = page.locator('[data-section="visible"]').nth(2).evaluate("(el) => el.nextElementSibling?.dataset.listBreak")
    assert after_third == "other", after_third
    expect(page.locator('[data-in-bar="true"]')).to_have_count(3)
    expect(page.get_by_role("button", name="Pin Favorites")).to_have_count(0)

    # Keyboard reorder within Pinned; focus stays on the moved row's grip.
    grip = page.locator('[data-customize-row="my-issues"] .mobile-lab-grip')
    grip.focus()
    page.keyboard.press("ArrowUp")
    expect(page.locator('[data-customize-row="my-issues"] .mobile-lab-grip')).to_be_focused()
    expect(page.get_by_text("My Issues moved to position 2, in the tab bar")).to_be_attached()
    page.wait_for_function("() => document.querySelectorAll('.mobile-lab-bar [data-mobile-slot]')[1]?.dataset.mobileSlot === 'my-issues'")

    # Keyboard across the boundary: Favorites moves up into Pinned, Reviews drops to Other.
    page.locator('[data-customize-row="favorites"] .mobile-lab-grip').focus()
    page.keyboard.press("ArrowUp")
    expect(page.get_by_text("Favorites moved to position 3, in the tab bar")).to_be_attached()
    expect(page.locator('[data-customize-row="favorites"] .mobile-lab-grip')).to_be_focused()
    assert bar_ids(page) == ["inbox", "my-issues", "favorites", "more"], bar_ids(page)
    expect(page.locator('[data-customize-row="reviews"][data-in-bar="false"]')).to_have_count(1)

    # More lists every visible destination in order; the sheet shows the same state.
    more.click()
    expect(menu.get_by_role("link")).to_have_count(9)
    order = menu.get_by_role("link").evaluate_all("(els) => els.map((el) => el.dataset.menuDestination)")
    assert order[:4] == ["inbox", "my-issues", "favorites", "reviews"], order
    page.get_by_role("button", name="Customize tabs").click()
    expect(sheet).to_be_visible()
    expect(sheet.locator('[data-customize-row="favorites"][data-in-bar="true"]')).to_have_count(1)
    page.wait_for_timeout(450)
    evidence(page, "390x844-customize-sheet-edited")
    page.keyboard.press("Escape")
    expect(sheet).to_have_count(0)

    # Pointer drag by the grip across the Other label: Search moves into Pinned.
    source = page.locator('[data-customize-row="search"] .mobile-lab-grip').bounding_box()
    target = page.locator('[data-customize-row="my-issues"]').bounding_box()
    assert source and target
    page.mouse.move(source["x"] + source["width"] / 2, source["y"] + source["height"] / 2)
    page.mouse.down()
    steps = 30
    end_y = target["y"] + target["height"] / 2
    for step in range(1, steps + 1):
        y = source["y"] + source["height"] / 2 + (end_y - source["y"] - source["height"] / 2) * step / steps
        page.mouse.move(source["x"] + source["width"] / 2, y)
        page.wait_for_timeout(16)
    page.mouse.up()
    page.wait_for_function("() => document.querySelectorAll('.mobile-lab-bar [data-mobile-slot]')[1]?.dataset.mobileSlot === 'search'")
    page.wait_for_timeout(500)
    order = visible_order(page)
    assert order[:4] == ["inbox", "search", "my-issues", "favorites"], order
    assert bar_ids(page) == ["inbox", "search", "my-issues", "more"], bar_ids(page)
    evidence(page, "390x844-customize-page-edited")

    # Hidden destinations leave the bar and More; the next visible one moves up into the bar.
    page.get_by_role("button", name="Hide Drafts").click()
    expect(page.get_by_role("button", name="Show Drafts")).to_be_focused()
    expect(page.locator('[data-customize-row="drafts"][data-section="hidden"]')).to_have_count(1)
    page.get_by_role("button", name="Hide My Issues").click()
    assert bar_ids(page) == ["inbox", "search", "favorites", "more"], bar_ids(page)
    more.click()
    expect(menu.get_by_role("link")).to_have_count(7)
    expect(menu.get_by_role("link", name="Drafts", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="Customize tabs")).to_be_visible()
    page.keyboard.press("Escape")
    evidence(page, "390x844-customize-hidden")
    page.get_by_role("button", name="Show My Issues").click()
    assert visible_order(page)[-1] == "my-issues", visible_order(page)

    # Hiding stops at three visible destinations, so the bar stays full.
    for label in ["Favorites", "Reviews", "Workspace", "Teams", "Settings"]:
        page.get_by_role("button", name=f"Hide {label}").click()
    assert visible_order(page) == ["inbox", "search", "my-issues"], visible_order(page)
    expect(page.get_by_role("button", name="Hide Inbox")).to_be_disabled()
    assert bar_ids(page) == ["inbox", "search", "my-issues", "more"], bar_ids(page)
    expect(page.get_by_text("No other destinations")).to_be_visible()
    expect(page.get_by_text("keep at least 3 visible")).to_be_visible()
    verify_bar_fit(page, 4)
    evidence(page, "390x844-customize-floor")

    # A hidden destination reached through history keeps More selected.
    page.go_back()
    heading(page, "Settings")
    page.go_back()
    heading(page, "Reviews")
    expect(more).to_have_accessible_name("More, current destination: Reviews")
    active(page, "more")

    # Settings is hidden now, so return to Customize through history.
    page.go_forward()
    heading(page, "Settings")
    page.go_forward()
    heading(page, "Customize tabs")
    page.get_by_role("button", name="Reset tabs").click()
    expect(page.get_by_text("No hidden items")).to_be_visible()
    assert bar_ids(page) == ["inbox", "reviews", "my-issues", "more"], bar_ids(page)
    verify_bar_fit(page, 4)

    # Dragging a row past the Hidden label hides it, and dragging it back shows it.
    drag_grip(page, "drafts", '[data-list-break="hidden"]', 40)
    expect(page.locator('[data-customize-row="drafts"][data-section="hidden"]')).to_have_count(1)
    expect(page.get_by_text("Drafts hidden", exact=True)).to_be_attached()
    expect(page.get_by_role("button", name="Show Drafts")).to_be_visible()
    evidence(page, "390x844-customize-dragged-hidden")
    drag_grip(page, "drafts", '[data-list-break="hidden"]', -40)
    expect(page.locator('[data-customize-row="drafts"][data-section="visible"]')).to_have_count(1)
    expect(page.get_by_text("No hidden items")).to_be_visible()
    # Arrow keys cross the Hidden label too.
    last = visible_order(page)[-1]
    page.locator(f'[data-customize-row="{last}"] .mobile-lab-grip').focus()
    page.keyboard.press("ArrowDown")
    expect(page.locator(f'[data-customize-row="{last}"][data-section="hidden"]')).to_have_count(1)
    expect(page.locator(f'[data-customize-row="{last}"] .mobile-lab-grip')).to_be_focused()
    page.keyboard.press("ArrowUp")
    expect(page.locator(f'[data-customize-row="{last}"][data-section="visible"]')).to_have_count(1)
    # At three visible, a drag into Hidden springs back and the hint explains why.
    page.get_by_role("button", name="Reset tabs").click()
    for label in ["Favorites", "Drafts", "Workspace", "Teams", "Settings", "Search"]:
        page.get_by_role("button", name=f"Hide {label}").click()
    assert visible_order(page) == ["inbox", "reviews", "my-issues"], visible_order(page)
    drag_grip(page, "reviews", '[data-customize-row="favorites"]', 0)
    page.wait_for_timeout(400)
    assert visible_order(page) == ["inbox", "reviews", "my-issues"], visible_order(page)
    expect(page.locator('[data-floor-blocked="true"]')).to_have_text("The tab bar always shows 3, so keep at least 3 visible.")
    assert bar_ids(page) == ["inbox", "reviews", "my-issues", "more"], bar_ids(page)
    # Empty sections are dashed shadcn Empty blocks that also take drops.
    other_empty = page.locator('[data-empty-section="other"] [data-slot="empty"]')
    expect(other_empty).to_be_visible()
    assert other_empty.evaluate("(el) => getComputedStyle(el).borderTopStyle") == "dashed"
    evidence(page, "390x844-customize-empty-other")
    drag_grip(page, "favorites", '[data-empty-section="other"]', 0)
    assert visible_order(page) == ["inbox", "reviews", "my-issues", "favorites"], visible_order(page)
    expect(page.locator('[data-empty-section="other"]')).to_have_count(0)
    page.get_by_role("button", name="Reset tabs").click()
    expect(page.get_by_text("No hidden items")).to_be_visible()
    assert page.locator('[data-empty-section="hidden"] [data-slot="empty"]').evaluate("(el) => getComputedStyle(el).borderTopStyle") == "dashed"
    # Grouped rows use inset separators, not a border on each row's rounded top.
    separators = page.evaluate(
        """() => [...document.querySelectorAll('.mobile-lab-row')].filter((row) => row.previousElementSibling?.classList.contains('mobile-lab-row')).map((row) => ({
            border: getComputedStyle(row).borderTopWidth,
            line: getComputedStyle(row, '::before').height,
        }))"""
    )
    assert separators and all(s["border"] == "0px" and s["line"] == "1px" for s in separators), separators
    print("Customization: always three bar tabs from one ordered list (Pinned is the top three), keyboard and pointer moves across Other, hidden section with a three-visible floor, drag and arrow keys in and out of Hidden, dashed Empty sections that take drops, inset row separators, shared sheet and page state, reset passed", flush=True)


def main() -> None:
    with sync_playwright() as playwright:
        # Normally use Playwright's pinned browser. Permit an externally
        # provisioned executable for local isolated environments without CDN access.
        executable = os.environ.get("UI_LAB_CHROMIUM_EXECUTABLE")
        browser = playwright.chromium.launch(executable_path=executable)
        print(f"Chromium {browser.version}", flush=True)
        errors: list[str] = []
        for width, height in SIZES:
            page = browser.new_page(viewport={"width": width, "height": height})
            page.on("pageerror", lambda error: errors.append(str(error)))
            verify(page, width, height)
            page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_indicator_motion(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_appearance(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_customization(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_safe_area(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_reduced(page)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
