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


def verify(page: Page, width: int, height: int) -> None:
    for suffix, label, slot in [
        ("", "Home", "home"), ("/inbox", "Inbox", "inbox"),
        ("/activity", "Activity", "activity"), ("/search", "Search", "more"),
        ("/settings", "Settings", "more"),
    ]:
        page.goto(BASE + ROUTE + suffix)
        heading(page, label)
        active(page, slot)
        page.reload()
        heading(page, label)
        active(page, slot)
        no_overflow(page)

    page.get_by_role("link", name="Home", exact=True).click()
    heading(page, "Home")
    active(page, "home")
    page.get_by_role("link", name="Inbox", exact=True).click()
    page.get_by_role("link", name="Activity", exact=True).click()
    heading(page, "Activity")
    active(page, "activity")
    page.go_back()
    heading(page, "Inbox")
    page.go_forward()
    heading(page, "Activity")
    active(page, "activity")
    more = page.locator('[data-mobile-slot="more"]')
    more.focus()
    page.keyboard.press("Enter")
    search = page.get_by_role("link", name="Search", exact=True)
    expect(search).to_be_focused()
    page.keyboard.press("Tab")
    settings = page.get_by_role("link", name="Settings", exact=True)
    expect(settings).to_be_focused()
    page.keyboard.press("Escape")
    expect(more).to_be_focused()
    expect(search).to_have_count(0)
    more.click()
    page.get_by_role("heading", name="Activity", exact=True).click()
    expect(search).to_have_count(0)
    more.click()
    # Pointer opens focus the popup itself, so no destination looks highlighted.
    page.wait_for_function(
        "() => document.activeElement?.classList.contains('mobile-lab-popover')", timeout=1000
    )
    evidence(page, f"{width}x{height}-overflow")
    search.click()
    heading(page, "Search")
    active(page, "more")
    expect(more).to_have_accessible_name("More, current destination: Search")
    more.click()
    expect(search).to_have_attribute("aria-current", "page")
    settings.click()
    heading(page, "Settings")
    active(page, "more")
    page.go_back()
    heading(page, "Search")
    page.go_forward()
    heading(page, "Settings")
    active(page, "more")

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

    page.get_by_role("link", name="Home", exact=True).click()
    heading(page, "Home")
    page.evaluate("scrollTo(0, document.documentElement.scrollHeight)")
    last = page.locator(".mobile-lab-items li").last.bounding_box()
    chrome = page.locator(".mobile-lab-chrome").bounding_box()
    assert last and chrome and last["y"] + last["height"] <= chrome["y"], (last, chrome)
    page.evaluate("scrollTo(0, 180)")
    assert page.evaluate("scrollY") > 0
    create = page.get_by_role("button", name="Create")
    verify_sheet(page, create, "partial", "create", width, height)
    active(page, "home")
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
    active(page, "home")
    print(f"{width}x{height}: routes, history, overflow, keyboard, long content, interrupted entry and focus passed", flush=True)


def verify_indicator_motion(page: Page) -> None:
    page.goto(BASE + ROUTE)
    heading(page, "Home")
    active(page, "home")
    start = page.locator(INDICATOR).bounding_box()
    target = page.locator('[data-mobile-slot="activity"]').bounding_box()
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
    page.get_by_role("link", name="Activity", exact=True).click()
    active(page, "activity")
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
    page.get_by_role("link", name="Inbox", exact=True).click()
    active(page, "inbox")
    no_overflow(page)
    print("Reduced motion: sheets have zero CSS duration, indicator settles, focus restored", flush=True)


def verify_appearance(page: Page) -> None:
    """Capture matched light and dark states; the scoped theme must reach portaled overlays."""
    theme = page.locator(".mobile-lab-theme")
    toggle = page.get_by_role("button", name="Dark appearance")
    more = page.locator('[data-mobile-slot="more"]')
    page.goto(BASE + ROUTE)
    heading(page, "Home")
    expect(toggle).to_have_attribute("aria-pressed", "false")
    assert "dark" not in (theme.get_attribute("class") or "")
    surfaces = {}
    for mode in ["light", "dark"]:
        if mode == "dark":
            toggle.click()
            expect(toggle).to_have_attribute("aria-pressed", "true")
            expect(theme).to_have_class("mobile-lab-theme dark")
        page.get_by_role("link", name="Home", exact=True).click()
        active(page, "home")
        evidence(page, f"390x844-{mode}-default")
        page.get_by_role("link", name="Inbox", exact=True).click()
        active(page, "inbox")
        evidence(page, f"390x844-{mode}-primary-selected")
        more.click()
        popover = page.locator(".mobile-lab-popover")
        expect(popover).to_be_visible()
        assert popover.evaluate("(el) => !!el.closest('.mobile-lab-theme')")
        surfaces[mode] = popover.evaluate("(el) => getComputedStyle(el).backgroundColor")
        page.wait_for_timeout(100)
        evidence(page, f"390x844-{mode}-overflow-open")
        page.get_by_role("link", name="Search", exact=True).click()
        active(page, "more")
        evidence(page, f"390x844-{mode}-overflow-selected")
        page.get_by_role("button", name="Create").click()
        sheet = page.locator(SHEET)
        expect(sheet).to_be_visible()
        assert sheet.evaluate("(el) => !!el.closest('.mobile-lab-theme')")
        page.wait_for_timeout(450)
        evidence(page, f"390x844-{mode}-create")
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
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
    print("Appearance: light default, scoped dark reaches overflow and sheets", flush=True)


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
