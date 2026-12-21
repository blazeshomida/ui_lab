"""Verify the mobile navigation experiment against the built SPA on localhost."""

import json
import os
import re
from pathlib import Path
from collections.abc import Callable

from playwright.sync_api import Locator, Page, expect, sync_playwright

BASE = os.environ.get("UI_LAB_URL", "http://127.0.0.1:4175")
ROUTE = "/experiments/mobile-navigation"
EVIDENCE = os.environ.get("UI_LAB_MOBILE_EVIDENCE")
SIZES = [(320, 568), (390, 844), (430, 932)]
SHEET = "[data-mobile-sheet]"
INDICATOR = "[data-mobile-indicator]"

DARK_CLASS = re.compile(r"(^|\s)dark(\s|$)")


def expect_theme(theme: Locator, dark: bool) -> None:
    """The experiment's appearance root carries shadcn's dark class only in dark mode."""
    if dark:
        expect(theme).to_have_class(DARK_CLASS)
    else:
        expect(theme).not_to_have_class(DARK_CLASS)


# Capture CSS-space geometry directly on animation frames. The clipped viewport
# must not scroll when Base UI focuses the popup during its translated entry.
CAPTURE = """() => {
    // Sample for 530ms from the sheet's first frame; a sheet opened from the More
    // header appears only once the bar has folded back, so wait up to 1.5s for it.
    window.__mobileFrames = [];
    window.__mobileDone = false;
    const started = performance.now();
    let appeared = null;
    function sample(now) {
        const sheet = document.querySelector('[data-mobile-sheet]');
        if (sheet) {
            if (appeared === null) appeared = now;
            const rect = sheet.getBoundingClientRect();
            const style = getComputedStyle(sheet);
            const viewport = sheet.closest('.mobile-lab-sheet-viewport');
            window.__mobileFrames.push({
                time: now - appeared, top: rect.top, bottom: rect.bottom,
                height: rect.height, transform: style.transform,
                translateY: style.transform === 'none' ? 0 :
                    new DOMMatrixReadOnly(style.transform).m42,
                pageScroll: window.scrollY, viewportScroll: viewport.scrollTop,
                contentScroll: sheet.querySelector('.mobile-lab-sheet-content').scrollTop
            });
        }
        const elapsed = appeared === null ? now - started : now - appeared;
        const limit = appeared === null ? 1500 : 530;
        if (elapsed < limit) requestAnimationFrame(sample);
        else window.__mobileDone = true;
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
    page.wait_for_function("() => window.__mobileDone", timeout=3000)
    page.wait_for_timeout(40)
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


def verify_sheet(
    page: Page, trigger: Locator, variant: str, label: str, width: int, height: int,
    opener: Callable[[], None] | None = None, returns_to: Locator | None = None,
) -> None:
    focus_target = returns_to or trigger
    if opener is None:
        # Playwright scrolls a trigger into view before clicking; do it first so the
        # baseline reflects the scroll position the sheet must preserve.
        trigger.evaluate("(el) => el.scrollIntoView({ block: 'center' })")
    else:
        opener()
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
    # The reference grabber bar sits centred above the header.
    grabber = sheet.locator("[data-mobile-grabber]")
    expect(grabber).to_have_count(1)
    expect(grabber).to_have_attribute("aria-hidden", "true")
    grab = grabber.bounding_box()
    assert grab and abs(grab["width"] - 36) <= 1 and abs(grab["height"] - 5) <= 1, grab
    assert abs(grab["x"] + grab["width"] / 2 - (rect["x"] + rect["width"] / 2)) <= 1, (grab, rect)
    title = sheet.locator(".mobile-lab-sheet-header").bounding_box()
    assert title and grab["y"] + grab["height"] <= title["y"] + 2, (grab, title)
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
    expect(focus_target).to_be_focused()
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
    # System is the default and follows the browser, which is light here.
    page.get_by_role("button", name="Display: System").click()
    expect(page.get_by_role("menuitemradio", name="System")).to_be_visible()
    labels = page.get_by_role("menuitemradio").all_inner_texts()
    assert [label.strip() for label in labels] == ["System", "Light", "Dark"], labels
    page.get_by_role("menuitemradio", name="Dark").click()
    expect_theme(theme, True)
    page.get_by_role("button", name="Display: Dark").click()
    page.get_by_role("menuitemradio", name="System").click()
    expect_theme(theme, False)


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
            const track = document.querySelector('.mobile-lab-track');
            const panel = document.querySelector('.mobile-lab-expanded');
            const size = () => { const r = bar.getBoundingClientRect(); return [r.width, r.height]; };
            const resting = (el) => ['0', '1'].includes(getComputedStyle(el).opacity);
            let last = size(), stable = 0;
            const tick = () => {
                const now = size();
                const still = Math.abs(now[0] - last[0]) < 0.25 && Math.abs(now[1] - last[1]) < 0.25;
                stable = still && resting(track) && resting(panel) ? stable + 1 : 0;
                last = now;
                if (stable >= 8) resolve(true); else requestAnimationFrame(tick);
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


MORE_SAMPLER = """() => {
    window.__moreFrames = [];
    const started = performance.now();
    const bar = document.querySelector('.mobile-lab-bar');
    const track = document.querySelector('.mobile-lab-track');
    function sample(now) {
        const r = bar.getBoundingClientRect();
        const rows = [...document.querySelectorAll('.mobile-lab-expanded .mobile-lab-menu-link')];
        const ts = getComputedStyle(track);
        window.__moreFrames.push({
            time: now - started, width: r.width, height: r.height, center: (r.left + r.right) / 2, bottom: r.bottom,
            trackScale: ts.transform === 'none' ? 1 : new DOMMatrixReadOnly(ts.transform).a,
            trackFilter: ts.filter, trackOpacity: parseFloat(ts.opacity),
            first: parseFloat(getComputedStyle(rows[0]).opacity),
            last: parseFloat(getComputedStyle(rows[rows.length - 1]).opacity),
        });
        if (now - started < 800) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
}"""


def verify_more_motion(page: Page, more: Locator, width: int, height: int) -> None:
    """Linear's More transition: the bar pinches toward its own centre, its tabs shrink and blur,
    then the surface springs up into the menu and the rows sharpen top to bottom."""
    page.wait_for_function("() => getComputedStyle(document.querySelector('.mobile-lab-expanded')).visibility === 'hidden'")
    settle_bar(page)
    rest = page.locator(".mobile-lab-bar").bounding_box()
    assert rest
    page.evaluate(MORE_SAMPLER)
    more.click()
    page.wait_for_timeout(840)
    frames = page.evaluate("window.__moreFrames")
    evidence(page, f"{width}x{height}-more-motion", frames)
    rest_center = rest["x"] + rest["width"] / 2
    assert all(abs(f["center"] - rest_center) <= 1 for f in frames), frames
    assert all(abs(f["bottom"] - (rest["y"] + rest["height"])) <= 1 for f in frames), frames
    narrowest = min(frames, key=lambda f: f["width"])
    assert narrowest["width"] <= rest["width"] * 0.75, narrowest
    # The pinch comes first: at its narrowest the surface has barely started to grow.
    assert narrowest["height"] < 160, narrowest
    assert abs(frames[-1]["width"] - rest["width"]) <= 1, frames[-1]
    assert any(f["trackScale"] < 0.9 and f["trackFilter"] != "blur(0px)" and f["trackOpacity"] > 0.05 for f in frames), frames
    peak = max(f["height"] for f in frames)
    assert peak > frames[-1]["height"] + 2, (peak, frames[-1])
    # More keeps its gentler spring: about 7% of its growth past the open height.
    more_overshoot = (peak - frames[-1]["height"]) / (frames[-1]["height"] - frames[0]["height"])
    assert 0.04 <= more_overshoot <= 0.09, more_overshoot
    middle = [f for f in frames if 0.05 < f["first"] < 0.95]
    assert middle and any(f["first"] > f["last"] + 0.05 for f in middle), frames
    assert frames[-1]["first"] == 1 and frames[-1]["last"] == 1, frames[-1]
    page.keyboard.press("Escape")
    settle_bar(page)
    print(f"{width}x{height} More motion: pinch toward the bar's centre {narrowest['width']:.0f}/{rest['width']:.0f}px, growth peak {peak:.0f}px settling at {frames[-1]['height']:.0f}px, rows staggered", flush=True)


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
    # The indicator stays on the route's slot throughout.
    active(page, "my-issues")
    search = page.get_by_role("link", name="Search", exact=True)
    expect(search).to_have_count(0)
    more.click()
    # Outside press dismisses; the tall menu can cover the page title on small screens.
    page.mouse.click(8, 8)
    expect(search).to_have_count(0)
    verify_more_motion(page, more, width, height)
    more.click()
    # Opening More leaves the indicator on the route's slot; only a new choice moves it.
    expect(page.locator(INDICATOR)).to_have_count(1)
    expect(page.locator(f'[data-mobile-slot="my-issues"] {INDICATOR}')).to_have_count(1)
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

    expect(page.get_by_text("Presentation examples")).to_have_count(0)
    customize = page.get_by_role("button", name="Customize tabs")
    verify_sheet(page, customize, "full", "customize", width, height, opener=more.click, returns_to=more)

    partial = page.get_by_role("button", name="Workspace: Fieldnotes")
    verify_sheet(page, partial, "partial", "workspace", width, height)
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

    bar_link(page, "Inbox").click()
    heading(page, "Inbox")
    page.evaluate("scrollTo(0, document.documentElement.scrollHeight)")
    last = page.locator(".mobile-lab-items li").last.bounding_box()
    chrome = page.locator(".mobile-lab-chrome").bounding_box()
    assert last and chrome and last["y"] + last["height"] <= chrome["y"], (last, chrome)
    page.evaluate("scrollTo(0, 180)")
    assert page.evaluate("scrollY") > 0
    verify_create_menu(page, more, width, height)
    verify_top_actions(page, width, height)
    print(f"{width}x{height}: routes, history, overflow, More sheets, Settings pages, keyboard, Create menu, top actions, interrupted entry and focus passed", flush=True)



CREATE_MENU = '[role="menu"][aria-label="Create"]'


def verify_create_menu(page: Page, more: Locator, width: int, height: int) -> None:
    """Create opens a compact menu at its own corner and the bottom chrome steps aside."""
    create = page.get_by_role("button", name="Create")
    menu = page.locator(CREATE_MENU)
    chrome = page.locator(".mobile-lab-chrome")
    resting = create.bounding_box()
    assert resting
    start_scroll = page.evaluate("scrollY")
    create.click()
    expect(menu).to_be_visible()
    expect(page.locator(SHEET)).to_have_count(0)
    expect(chrome).to_have_attribute("data-create-open", "true")
    expect(menu.get_by_role("menuitem")).to_have_count(4)
    expect(menu.get_by_role("separator")).to_have_count(1)
    labels = menu.get_by_role("menuitem").all_inner_texts()
    assert labels == ["Quick capture", "Note", "Draft", "Collection"], labels
    page.wait_for_timeout(700)
    box = menu.bounding_box()
    assert box
    # Anchored at the button's bottom-right corner, inside the viewport.
    assert abs(box["x"] + box["width"] - (resting["x"] + resting["width"])) <= 2, (box, resting)
    assert abs(box["y"] + box["height"] - (resting["y"] + resting["height"])) <= 2, (box, resting)
    assert box["x"] >= 0 and box["y"] >= 0, box
    # The bar and the Create button fade out and stop taking taps.
    for selector in [".mobile-lab-chrome > .mobile-lab-bar-frame", ".mobile-lab-chrome > .mobile-lab-create"]:
        style = page.locator(selector).evaluate("(el) => [getComputedStyle(el).opacity, getComputedStyle(el).pointerEvents]")
        assert style == ["0", "none"], (selector, style)
    # The bar zooms out toward its centre and blurs rather than only fading.
    # The bar shrinks and blurs away with the same values as the More tabs.
    frame_style = page.locator(".mobile-lab-bar-frame").evaluate(
        "(el) => [new DOMMatrixReadOnly(getComputedStyle(el).transform).a, getComputedStyle(el).filter]"
    )
    assert abs(frame_style[0] - 0.7) <= 0.01 and frame_style[1] == "blur(6px)", frame_style
    # At rest the glass surface fills the popup exactly.
    surface = menu.locator(".mobile-lab-morph-surface").bounding_box()
    assert surface and abs(surface["width"] - box["width"]) <= 1 and abs(surface["height"] - box["height"]) <= 1, (surface, box)
    assert abs(page.evaluate("scrollY") - start_scroll) <= 2
    evidence(page, f"{width}x{height}-create-menu")
    page.keyboard.press("Escape")
    expect(menu).to_have_count(0)
    page.wait_for_timeout(250)
    verify_morph(page, create, CREATE_MENU, "bottom-end", create)
    evidence(page, f"{width}x{height}-create-morph", MORPH_FRAMES_HOLDER)
    page.keyboard.press("Escape")
    expect(menu).to_have_count(0)
    page.wait_for_timeout(250)
    create.click()
    expect(menu).to_be_visible()
    page.wait_for_timeout(600)
    # Menu keyboard: arrows move through items, Escape returns focus to Create.
    page.keyboard.press("ArrowDown")
    page.keyboard.press("ArrowDown")
    expect(menu.get_by_role("menuitem", name="Note")).to_be_focused()
    page.keyboard.press("Escape")
    expect(menu).to_have_count(0)
    expect(create).to_be_focused()
    expect(chrome).to_have_attribute("data-create-open", "false")
    # Escape during entry, then reopen at once.
    for _ in range(2):
        create.click()
        expect(menu).to_be_attached()
        page.keyboard.press("Escape")
        expect(menu).to_have_count(0)
        expect(chrome).to_have_attribute("data-create-open", "false")
        expect(create).to_be_focused()
    # Opening Create while More is open closes More first.
    more.click()
    expect(page.get_by_label("All destinations")).to_be_visible()
    create.click()
    expect(page.locator(".mobile-lab-expanded")).to_have_attribute("aria-hidden", "true")
    expect(menu).to_be_visible()
    # A mock action closes the menu without changing the route.
    menu.get_by_role("menuitem", name="Draft").click()
    expect(menu).to_have_count(0)
    expect(create).to_be_focused()
    active(page, "inbox")
    heading(page, "Inbox")
    expect(chrome).to_have_attribute("data-create-open", "false")
    no_overflow(page)
    print(f"{width}x{height} Create menu: anchored at the button corner, chrome hidden, keyboard, More handoff and mock action passed", flush=True)


MORPH_FRAMES_HOLDER: list = []

MORPH_SAMPLER = """(selector) => {
    window.__morphFrames = [];
    const started = performance.now();
    function sample(now) {
        const popup = document.querySelector(selector);
        const surface = popup?.querySelector('.mobile-lab-morph-surface');
        if (popup && surface) {
            const s = surface.getBoundingClientRect();
            const items = [...popup.querySelectorAll('[role="menuitem"]')];
            window.__morphFrames.push({
                time: now - started, left: s.left, right: s.right, top: s.top, bottom: s.bottom,
                width: s.width, height: s.height,
                first: items.length ? parseFloat(getComputedStyle(items[0]).opacity) : null,
                last: items.length ? parseFloat(getComputedStyle(items[items.length - 1]).opacity) : null,
            });
        }
        if (now - started < 900) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
}"""


def verify_morph(page: Page, trigger: Locator, selector: str, corner: str, source: Locator) -> None:
    """A menu grows out of its source's corner on the More menu's spring: its glass surface starts
    as the source, grows outward in width and height past its open size, then settles, anchored
    at the source's corner throughout, while the rows sharpen in order."""
    origin = source.bounding_box()
    assert origin
    page.evaluate(MORPH_SAMPLER, selector)
    trigger.click()
    page.wait_for_timeout(940)
    frames = page.evaluate("window.__morphFrames")
    MORPH_FRAMES_HOLDER[:] = frames
    assert len(frames) >= 20, frames
    first, last = frames[0], frames[-1]
    # The first frame is the source itself.
    assert abs(first["width"] - origin["width"]) <= 4 and abs(first["height"] - origin["height"]) <= 4, (first, origin)
    # No pinch: the surface never gets smaller than its source on the way out.
    assert all(f["width"] >= origin["width"] - 2 and f["height"] >= origin["height"] - 2 for f in frames), frames
    # The spring: width and height both pass their open size, then settle back.
    peak_w = max(f["width"] for f in frames)
    peak_h = max(f["height"] for f in frames)
    assert peak_w > last["width"] + 2 and peak_h > last["height"] + 2, (peak_w, peak_h, last)
    # The small menus are springier than More (about 7%): at least 10% of their growth past the open size.
    overshoot = (peak_h - last["height"]) / (last["height"] - first["height"])
    assert overshoot >= 0.10, (overshoot, peak_h, last, first)
    # Anchored at the source's corner throughout.
    assert all(abs(f["right"] - (origin["x"] + origin["width"])) <= 2 for f in frames), frames
    edge = "bottom" if corner == "bottom-end" else "top"
    anchor = origin["y"] + origin["height"] if corner == "bottom-end" else origin["y"]
    assert all(abs(f[edge] - anchor) <= 2 for f in frames), frames
    # Rows sharpen in order: early on the first row leads the last.
    middle = [f for f in frames if f["first"] is not None and 0.05 < f["first"] < 0.95]
    assert middle and any(f["first"] > f["last"] + 0.05 for f in middle), frames
    assert last["first"] == 1 and last["last"] == 1, last


TOP_MENU = ".mobile-lab-menu-positioner .mobile-lab-morph-popup"

TOP_ACTIONS = {
    "": ("Inbox", ["Filter", "More actions"]),
    "/reviews": ("Reviews", ["Filter"]),
    "/my-issues": ("My Issues", ["Display options", "More actions"]),
    "/teams": ("Teams", ["More actions"]),
    "/favorites": ("Favorites", []),
    "/search": ("Search", []),
    "/settings": ("Settings", []),
}


def verify_top_actions(page: Page, width: int, height: int) -> None:
    """Pages carry their own top actions in one capsule, smaller than the bottom bar."""
    for suffix, (label, actions) in TOP_ACTIONS.items():
        page.goto(BASE + ROUTE + suffix)
        heading(page, label)
        capsule = page.locator(".mobile-lab-top-actions")
        if not actions:
            expect(capsule).to_have_count(0)
            continue
        expect(capsule).to_have_count(1)
        expect(capsule).to_have_attribute("role", "toolbar")
        expect(capsule).to_have_accessible_name(f"{label} actions")
        names = capsule.locator(".mobile-lab-top-action").evaluate_all("(els) => els.map((el) => el.getAttribute('aria-label'))")
        assert names == actions, (label, names)
        geometry = page.evaluate("""() => {
            const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, right: r.right, height: r.height }; };
            return { capsule: box('.mobile-lab-top-actions'), bar: box('.mobile-lab-bar'), title: box('.mobile-lab-toolbar h1'), toolbar: box('.mobile-lab-toolbar') };
        }""")
        capsule_box, bar = geometry["capsule"], geometry["bar"]
        assert capsule_box["height"] < bar["height"] - 8, geometry
        assert abs(capsule_box["right"] - geometry["toolbar"]["right"]) <= 1, geometry
    # One action opens its own menu; Escape returns focus to it.
    page.goto(BASE + ROUTE)
    heading(page, "Inbox")
    filter_button = page.get_by_role("button", name="Filter")
    group = page.locator(".mobile-lab-top-actions")
    resting = group.bounding_box()
    assert resting
    verify_morph(page, filter_button, TOP_MENU, "top-end", page.locator(".mobile-lab-top-actions-anchor"))
    popup = page.locator(TOP_MENU)
    expect(popup.get_by_role("menuitem").first).to_be_visible()
    box = popup.bounding_box()
    assert box
    # It grows out of the whole group, anchored at the capsule's top-right corner.
    assert abs(box["x"] + box["width"] - (resting["x"] + resting["width"])) <= 2, (box, resting)
    assert abs(box["y"] - resting["y"]) <= 2, (box, resting)
    # The group itself pinches, blurs and fades away while the menu is open.
    expect(group).to_have_attribute("data-menu-open", "true")
    style = group.evaluate("(el) => [getComputedStyle(el).opacity, getComputedStyle(el).filter, getComputedStyle(el).pointerEvents]")
    assert style == ["0", "blur(6px)", "none"], style
    # Unlike Create, it leaves the bar and Create in place.
    for selector in [".mobile-lab-chrome > .mobile-lab-bar-frame", ".mobile-lab-chrome > .mobile-lab-create"]:
        assert page.locator(selector).evaluate("(el) => getComputedStyle(el).opacity") == "1", selector
    evidence(page, f"{width}x{height}-top-action-menu")
    page.keyboard.press("Escape")
    expect(popup).to_have_count(0)
    expect(filter_button).to_be_focused()
    expect(group).to_have_attribute("data-menu-open", "false")
    page.wait_for_function("() => getComputedStyle(document.querySelector('.mobile-lab-top-actions')).opacity === '1'")
    # A nested page leads with a back button and has no capsule of its own.
    page.goto(BASE + ROUTE + "/settings/tabs")
    heading(page, "Customize tabs")
    back = page.get_by_role("link", name="Back to Settings")
    expect(back).to_be_visible()
    assert "mobile-lab-glass" in (back.get_attribute("class") or "")
    expect(page.locator(".mobile-lab-top-actions")).to_have_count(0)
    print(f"{width}x{height} Top actions: per-page capsules smaller than the bar, menus growing out of the whole capsule as it folds away, and nested back button passed", flush=True)


def sheet_top(page: Page) -> float:
    box = page.locator(SHEET).bounding_box()
    assert box
    return box["y"]


def drag_sheet(page: Page, dy: float, steps: int = 20, step_ms: int = 16, hold: bool = False) -> None:
    """Drag the open sheet by its header (where the grabber is), `dy` px down (negative is up)."""
    header = page.locator(f"{SHEET} .mobile-lab-sheet-title").bounding_box()
    assert header
    x, y = header["x"] + header["width"] / 2, header["y"] + header["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    for step in range(1, steps + 1):
        page.mouse.move(x, y + dy * step / steps)
        page.wait_for_timeout(step_ms)
    if hold:
        page.wait_for_timeout(250)
    page.mouse.up()


def verify_sheet_gestures(page: Page) -> None:
    """Sheets follow the finger: drag down to dismiss, short drags spring back, drags up
    rubber-band, a flick closes, Customize snaps to a lower height, and a row's grip
    reorders without moving the sheet."""
    sheet = page.locator(SHEET)
    page.goto(BASE + ROUTE + "/settings")
    heading(page, "Settings")
    workspace = page.get_by_role("button", name="Workspace: Fieldnotes")

    workspace.click()
    expect(sheet).to_be_visible()
    page.wait_for_timeout(400)
    rest = sheet_top(page)
    # A short, slow drag springs back.
    drag_sheet(page, 30, steps=10, step_ms=30, hold=True)
    page.wait_for_timeout(450)
    expect(sheet).to_be_visible()
    assert abs(sheet_top(page) - rest) <= 2, (sheet_top(page), rest)
    # Dragging up past the resting height resists: the sheet moves far less than the finger.
    header = page.locator(f"{SHEET} .mobile-lab-sheet-title").bounding_box()
    assert header
    x, y = header["x"] + header["width"] / 2, header["y"] + header["height"] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    for step in range(1, 21):
        page.mouse.move(x, y - 120 * step / 20)
        page.wait_for_timeout(16)
    lifted = rest - sheet_top(page)
    assert 0 < lifted < 60, lifted
    page.mouse.up()
    page.wait_for_timeout(450)
    assert abs(sheet_top(page) - rest) <= 2
    # A long drag down dismisses and returns focus to the trigger.
    drag_sheet(page, 220, steps=20, hold=True)
    expect(sheet).to_have_count(0)
    expect(workspace).to_be_focused()
    # A quick flick of under 100px dismisses too.
    workspace.click()
    expect(sheet).to_be_visible()
    page.wait_for_timeout(400)
    drag_sheet(page, 90, steps=4, step_ms=8)
    expect(sheet).to_have_count(0)
    expect(workspace).to_be_focused()

    # Customize opens full height and rests at about half on a medium drag.
    more = page.locator('[data-mobile-slot="more"]')
    more.click()
    page.get_by_role("button", name="Customize tabs").click()
    expect(sheet).to_be_visible()
    page.wait_for_timeout(500)
    assert abs(sheet_top(page)) <= 2, sheet_top(page)
    drag_sheet(page, 844 * 0.4, steps=24, hold=True)
    page.wait_for_timeout(500)
    expect(sheet).to_be_visible()
    half = sheet_top(page)
    assert abs(half - 844 * 0.45) <= 6, half
    evidence(page, "390x844-customize-half")
    # At half height the list still scrolls to its last row inside the screen.
    content = page.locator(f"{SHEET} .mobile-lab-sheet-content")
    content.evaluate("(el) => el.scrollTop = el.scrollHeight")
    reset = page.get_by_role("button", name="Reset tabs")
    reset_box = reset.bounding_box()
    assert reset_box and reset_box["y"] + reset_box["height"] <= 844, reset_box
    content.evaluate("(el) => el.scrollTop = 0")
    # Dragging a row by its grip reorders without moving the sheet.
    drag_grip(page, "favorites", '[data-customize-row="reviews"]', 0)
    assert abs(sheet_top(page) - half) <= 2, (sheet_top(page), half)
    assert visible_order(page)[:4] == ["inbox", "favorites", "reviews", "my-issues"], visible_order(page)
    page.get_by_role("button", name="Reset tabs").click()
    # Dragging up returns it to full height; a long drag down from half dismisses.
    drag_sheet(page, -844 * 0.4, steps=24, hold=True)
    page.wait_for_timeout(500)
    assert abs(sheet_top(page)) <= 2, sheet_top(page)
    drag_sheet(page, 844 * 0.4, steps=24, hold=True)
    page.wait_for_timeout(500)
    drag_sheet(page, 260, steps=20, hold=True)
    expect(sheet).to_have_count(0)
    expect(more).to_be_focused()
    print("Sheet gestures: spring-back, rubber-band past the top, drag and flick to dismiss, Customize half-height snap with scrolling and grip reorder, focus return passed", flush=True)


BACKDROP_CHECK = """(sel) => {
    const el = document.querySelector(sel);
    const own = getComputedStyle(el);
    const blockers = [];
    for (let a = el.parentElement; a && !a.classList.contains('mobile-lab-theme'); a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.filter !== 'none') blockers.push(a.className + ' filter ' + s.filter);
        if (parseFloat(s.opacity) < 1) blockers.push(a.className + ' opacity ' + s.opacity);
        if (/filter|opacity/.test(s.willChange)) blockers.push(a.className + ' will-change ' + s.willChange);
        if (s.clipPath !== 'none') blockers.push(a.className + ' clip-path');
        if (s.mixBlendMode !== 'normal') blockers.push(a.className + ' blend');
    }
    const popover = getComputedStyle(document.querySelector('.mobile-lab-theme')).getPropertyValue('--popover').trim();
    return { backdrop: own.backdropFilter, filter: own.filter, background: own.backgroundColor, popover, blockers };
}"""

# shadcn's translucent menu colour: popover at 70%, backdrop-blur-2xl (40px) and backdrop-saturate-150.
TRANSLUCENT_BACKDROP = "blur(40px) saturate(1.5)"


def assert_glass(page: Page, selector: str, state: str) -> None:
    """The surface is shadcn's translucent treatment and frosts the page behind it: it has the
    backdrop blur and a 70% popover fill, and nothing above it (a filter, a fade or a clip on an
    ancestor) turns that ancestor into an empty backdrop."""
    result = page.evaluate(BACKDROP_CHECK, selector)
    assert (
        result["backdrop"] == TRANSLUCENT_BACKDROP
        and result["filter"] == "none"
        and result["background"].endswith("/ 0.7)")
        and not result["blockers"]
    ), (selector, state, result)


def verify_backdrop(page: Page) -> None:
    theme = page.locator(".mobile-lab-theme")
    for mode in ["light", "dark"]:
        # System is the default theme, so the device preference picks the mode.
        page.emulate_media(color_scheme=mode)
        page.goto(BASE + ROUTE)
        heading(page, "Inbox")
        expect_theme(theme, mode == "dark")
        page.wait_for_timeout(300)
        assert_glass(page, ".mobile-lab-bar", f"{mode} at rest")
        assert_glass(page, ".mobile-lab-top-actions", f"{mode} at rest")
        assert_glass(page, ".mobile-lab-chrome > .mobile-lab-create", f"{mode} at rest")
        page.locator('[data-mobile-slot="more"]').click()
        settle_bar(page)
        assert_glass(page, ".mobile-lab-bar", f"{mode} More open")
        page.keyboard.press("Escape")
        settle_bar(page)
        assert_glass(page, ".mobile-lab-bar", f"{mode} after More")
        page.get_by_role("button", name="Create").click()
        page.wait_for_timeout(700)
        assert_glass(page, ".mobile-lab-create-positioner .mobile-lab-morph-surface", f"{mode} Create open")
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)
        assert_glass(page, ".mobile-lab-bar", f"{mode} after Create")
        page.get_by_role("button", name="Filter").click()
        page.wait_for_timeout(700)
        assert_glass(page, ".mobile-lab-menu-positioner .mobile-lab-morph-surface", f"{mode} top menu open")
        assert_glass(page, ".mobile-lab-bar", f"{mode} top menu open")
        page.keyboard.press("Escape")
        page.wait_for_timeout(600)
        assert_glass(page, ".mobile-lab-top-actions", f"{mode} after the top menu")
    page.emulate_media(color_scheme="light")
    print("Glass: the bar, More, Create and the top menus use shadcn's translucent surface and keep their backdrop blur at rest, open and after each menu, in light and dark", flush=True)


SCRUB_SAMPLER = """() => {
    window.__scrubFrames = [];
    const started = performance.now();
    function sample(now) {
        const el = document.querySelector('[data-mobile-scrub-indicator]');
        const track = document.querySelector('.mobile-lab-track');
        if (el && track) {
            const r = el.getBoundingClientRect();
            const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius);
            window.__scrubFrames.push({ t: now - started, centre: r.left + r.width / 2 - track.getBoundingClientRect().left, width: r.width, height: r.height, radius });
        }
        if (now - started < 2500) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
}"""


def slot_centre(page: Page, slot: str) -> tuple[float, float]:
    box = page.locator(f'[data-mobile-slot="{slot}"]').bounding_box()
    assert box
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def touch_drag(page: Page, start: tuple[float, float], end: tuple[float, float], steps: int = 12) -> None:
    """A real touch drag through the DevTools protocol, so touch-action and touch pointers apply."""
    client = page.context.new_cdp_session(page)
    client.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": start[0], "y": start[1]}]})
    for step in range(1, steps + 1):
        x = start[0] + (end[0] - start[0]) * step / steps
        y = start[1] + (end[1] - start[1]) * step / steps
        client.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y}]})
        page.wait_for_timeout(16)
    client.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    client.detach()


INDICATOR_SIZE_SAMPLER = """() => {
    window.__sizeFrames = [];
    const started = performance.now();
    function sample(now) {
        for (const el of document.querySelectorAll('[data-mobile-indicator], [data-mobile-scrub-indicator]')) {
            const slot = document.querySelector('.mobile-lab-track [data-mobile-slot]').getBoundingClientRect();
            const r = el.getBoundingClientRect();
            window.__sizeFrames.push({ t: Math.round(now - started), scrub: el.hasAttribute('data-mobile-scrub-indicator'), width: r.width, height: r.height, slotWidth: slot.width, slotHeight: slot.height });
        }
        if (now - started < 1400) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
}"""


def verify_scrub_sizes(page: Page) -> None:
    """Diagonal, steep and vertical drags never change the highlight's size: every frame of
    the slot indicator and the scrub indicator matches a slot's width and height."""
    page.goto(BASE + ROUTE)
    heading(page, "Inbox")
    x, y = slot_centre(page, "inbox")
    for name, (dx, dy) in {"shallow diagonal": (90, -40), "steep diagonal": (35, -80), "vertical": (4, -140), "downward diagonal": (80, 45)}.items():
        page.evaluate(INDICATOR_SIZE_SAMPLER)
        touch_drag(page, (x, y), (x + dx, y + dy), steps=10)
        page.wait_for_timeout(1500)
        frames = page.evaluate("window.__sizeFrames")
        assert frames, name
        bad = [f for f in frames if abs(f["width"] - f["slotWidth"]) > 1 or abs(f["height"] - f["slotHeight"]) > 1]
        assert not bad, (name, bad[:4])
        # A drag that moves more up or down than sideways never starts a scrub.
        if abs(dy) * 1.5 > abs(dx):
            assert not any(f["scrub"] for f in frames), (name, "scrubbed")
        page.goto(BASE + ROUTE)
        heading(page, "Inbox")


def verify_bar_scrub(page: Page) -> None:
    """Press and slide across the bar: the indicator follows the finger, release selects."""
    page.goto(BASE + ROUTE)
    heading(page, "Inbox")
    active(page, "inbox")
    slots = page.locator(".mobile-lab-track [data-mobile-slot]").evaluate_all("(els) => els.map((el) => el.dataset.mobileSlot)")
    assert len(slots) == 4 and slots[0] == "inbox" and slots[-1] == "more", slots
    target = slots[2]
    start = slot_centre(page, "inbox")
    end = slot_centre(page, target)
    page.evaluate(SCRUB_SAMPLER)
    touch_drag(page, start, end)
    active(page, target)
    expect(page.locator("[data-mobile-scrub-indicator]")).to_have_count(0)
    frames = page.evaluate("window.__scrubFrames")
    track_left = page.locator(".mobile-lab-track").bounding_box()["x"]
    centres = [frame["centre"] for frame in frames]
    assert len(centres) >= 8, frames
    # It left the first slot, passed through the middle of the bar and landed on the target.
    assert min(centres) < start[0] - track_left + 12, centres
    assert any(abs(c - (slot_centre(page, slots[1])[0] - track_left)) < 20 for c in centres), centres
    assert abs(centres[-1] - (end[0] - track_left)) < 2, (centres[-1], end[0] - track_left)
    # It stays a pill of its slot's size on every frame: fully rounded ends, no stretching.
    assert all(frame["radius"] >= frame["height"] / 2 for frame in frames), [f for f in frames if f["radius"] < f["height"] / 2][:3]
    slot_width = page.locator('[data-mobile-slot="inbox"]').bounding_box()["width"]
    assert all(abs(frame["width"] - slot_width) <= 1 for frame in frames), (slot_width, [f["width"] for f in frames])
    # The release didn't also click the tab under it a second time, and focus stays put.
    assert page.url.endswith(page.locator(f'[data-mobile-slot="{target}"]').get_attribute("href") or ""), page.url
    # Releasing on More opens it; the indicator stays on the route's slot.
    touch_drag(page, slot_centre(page, target), slot_centre(page, "more"))
    settle_bar(page)
    expect(page.locator('.mobile-lab-bar[data-expanded="true"]')).to_be_visible()
    active(page, target)
    page.keyboard.press("Escape")
    settle_bar(page)
    # A vertical swipe over the bar is not a scrub and selects nothing.
    x, y = slot_centre(page, "inbox")
    touch_drag(page, (x, y), (x + 4, y - 120))
    page.wait_for_timeout(300)
    active(page, target)
    expect(page.locator('.mobile-lab-bar[data-expanded="true"]')).to_have_count(0)
    verify_scrub_sizes(page)
    # A plain tap still selects.
    page.tap('[data-mobile-slot="inbox"]')
    active(page, "inbox")
    evidence(page, "390x844-scrub-landed")
    print(f"Scrub: a touch slide from Inbox to {target} followed the finger at the slot's size and selected it, a slide onto More opened the menu, diagonal and vertical drags kept the highlight's size and didn't scrub when mostly vertical, and a tap behaved as before", flush=True)


SCALE_SAMPLER = """(selector) => {
    window.__scaleFrames = [];
    const started = performance.now();
    function sample(now) {
        const el = document.querySelector(selector);
        if (el) {
            const s = getComputedStyle(el).scale;
            window.__scaleFrames.push(s === 'none' ? 1 : parseFloat(s));
        }
        if (now - started < 1000) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
}"""


def verify_floating(page: Page) -> None:
    """The Display menu and the section hints share the translucent glass and grow on the action menus' spring."""
    theme = page.locator(".mobile-lab-theme")
    for mode in ["light", "dark"]:
        page.emulate_media(color_scheme=mode)
        page.goto(BASE + ROUTE + "/settings")
        heading(page, "Settings")
        expect_theme(theme, mode == "dark")
        page.evaluate(SCALE_SAMPLER, ".mobile-lab-menu.mobile-lab-floating")
        page.get_by_role("button", name=re.compile("^Display")).click()
        page.wait_for_timeout(1000)
        scales = page.evaluate("window.__scaleFrames")
        assert scales and scales[0] < 0.8 and max(scales) > 1.03 and abs(scales[-1] - 1) < 0.005, scales
        assert_glass(page, ".mobile-lab-menu.mobile-lab-floating", f"{mode} Display menu")
        evidence(page, f"390x844-{mode}-display-menu")
        page.keyboard.press("Escape")
        expect(page.locator(".mobile-lab-menu.mobile-lab-floating")).to_have_count(0)
        page.get_by_role("link", name="Customize tabs").click()
        heading(page, "Customize tabs")
        page.locator("[data-section-info]").first.click()
        hint = page.locator(".mobile-lab-hint-popup.mobile-lab-floating")
        expect(hint).to_be_visible()
        page.wait_for_timeout(800)
        assert_glass(page, ".mobile-lab-hint-popup.mobile-lab-floating", f"{mode} section hint")
        evidence(page, f"390x844-{mode}-section-hint")
        page.keyboard.press("Escape")
        # Reset tabs is shadcn's destructive button: destructive text on a destructive tint.
        reset = page.get_by_role("button", name="Reset tabs")
        colours = reset.evaluate("""(el) => {
            const probe = document.createElement('span');
            probe.style.color = 'var(--destructive)';
            el.parentElement.append(probe);
            const destructive = getComputedStyle(probe).color;
            probe.remove();
            const s = getComputedStyle(el);
            return { text: s.color, background: s.backgroundColor, destructive };
        }""")
        assert colours["text"] == colours["destructive"] and colours["background"] not in ("rgba(0, 0, 0, 0)", "transparent"), (mode, colours)
        reset.scroll_into_view_if_needed()
        evidence(page, f"390x844-{mode}-reset-tabs")
    page.emulate_media(color_scheme="light")
    print("Floating: the Display menu and section hints use the translucent glass in light and dark, and the Display menu grows past its size from its anchor and settles; Reset tabs is destructive in both", flush=True)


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
    more = page.locator('[data-mobile-slot="more"]')
    for name in ["Workspace: Fieldnotes", "Customize tabs"]:
        if name == "Customize tabs":
            more.click()
        page.get_by_role("button", name=name).click()
        sheet = page.locator(SHEET)
        expect(sheet).to_be_visible()
        page.wait_for_timeout(450)
        assert sheet.evaluate("(el) => getComputedStyle(el).paddingBottom") == "34px"
        assert sheet.evaluate("(el) => getComputedStyle(el).paddingRight") == "20px"
        if name == "Customize tabs":
            assert sheet.evaluate("(el) => getComputedStyle(el).paddingTop") == "24px"
            grab = sheet.locator("[data-mobile-grabber]").bounding_box()
            assert grab and abs(grab["y"] - 13) <= 1, grab
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
    # A tap on a section's info button inside the Customize sheet opens its hint above the sheet.
    more.click()
    page.get_by_role("button", name="Customize tabs").click()
    expect(page.locator(SHEET)).to_be_visible()
    page.wait_for_timeout(450)
    info = page.locator(SHEET).get_by_role("button", name="About More")
    box = info.bounding_box()
    assert box
    page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    hint = page.locator(".mobile-lab-hint-popup")
    expect(hint).to_be_visible()
    page.wait_for_timeout(250)
    hint_box = hint.bounding_box()
    assert hint_box
    on_top = page.evaluate(
        "([x, y]) => !!document.elementFromPoint(x, y)?.closest('.mobile-lab-hint-popup')",
        [hint_box["x"] + hint_box["width"] / 2, hint_box["y"] + hint_box["height"] / 2],
    )
    assert on_top, hint_box
    evidence(page, "390x844-sheet-info-tap")
    page.keyboard.press("Escape")
    expect(hint).to_have_count(0)
    expect(page.locator(SHEET)).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator(SHEET)).to_have_count(0)
    create = page.get_by_role("button", name="Create")
    resting = create.bounding_box()
    create.click()
    menu = page.locator(CREATE_MENU)
    expect(menu).to_be_visible()
    page.wait_for_timeout(350)
    box = menu.bounding_box()
    assert resting and box
    assert abs(box["y"] + box["height"] - (resting["y"] + resting["height"])) <= 2, (box, resting)
    assert box["x"] + box["width"] <= 390 - 20 + 1, box
    page.keyboard.press("Escape")
    expect(menu).to_have_count(0)
    no_overflow(page)
    print("Emulated asymmetric safe-area insets passed for chrome, sheets, grabber and the Create menu; a tap opens a section hint above the Customize sheet", flush=True)


def verify_reduced(page: Page) -> None:
    page.goto(BASE + ROUTE + "/settings")
    heading(page, "Settings")
    more = page.locator('[data-mobile-slot="more"]')
    for name in ["Workspace: Fieldnotes", "Customize tabs"]:
        if name == "Customize tabs":
            more.click()
        trigger = page.get_by_role("button", name=name)
        trigger.click()
        sheet = page.locator(SHEET)
        expect(sheet).to_be_visible()
        assert sheet.evaluate("(el) => getComputedStyle(el).transitionDuration") == "0s"
        expect(sheet).to_be_focused()
        page.keyboard.press("Escape")
        expect(sheet).to_have_count(0)
        expect(more if name == "Customize tabs" else trigger).to_be_focused()
    create = page.get_by_role("button", name="Create")
    create.click()
    menu = page.locator(CREATE_MENU)
    expect(menu).to_be_visible()
    # No pinch or spring: the surface is at its open size on the first frames.
    page.wait_for_timeout(50)
    surface = menu.locator(".mobile-lab-morph-surface").bounding_box()
    popup_box = menu.bounding_box()
    assert surface and popup_box and abs(surface["width"] - popup_box["width"]) <= 1 and abs(surface["height"] - popup_box["height"]) <= 1, (surface, popup_box)
    assert page.locator(".mobile-lab-bar-frame").evaluate("(el) => [getComputedStyle(el).scale, getComputedStyle(el).filter]") == ["none", "none"]
    assert set(d.strip() for d in create.evaluate("(el) => getComputedStyle(el).transitionDuration").split(",")) == {"0s"}
    page.keyboard.press("Escape")
    expect(create).to_be_focused()
    bar_link(page, "Inbox").click()
    active(page, "inbox")
    no_overflow(page)
    # The bar expands into the menu without a spring.
    page.locator('[data-mobile-slot="more"]').click()
    first = page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(document.querySelector('.mobile-lab-bar').getBoundingClientRect().height))))")
    settled = settle_bar(page)["bar"]["height"]
    assert first > 200 and abs(first - settled) <= 1, (first, settled)
    page.keyboard.press("Escape")
    print("Reduced motion: sheets have zero CSS duration, the Create menu only fades, the bar expands instantly without a pinch, indicator settles, focus restored", flush=True)


# Resolve each surface's colour, composited over the page, to a 0-255 grey level.
SURFACE_LEVELS = """() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const page = getComputedStyle(document.querySelector('.mobile-lab-theme')).backgroundColor;
    // Paint each layer in order over the page, as the screen stacks them.
    const level = (...colors) => {
        ctx.clearRect(0, 0, 1, 1);
        for (const color of [page, ...colors]) { ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); }
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = (selector) => getComputedStyle(document.querySelector(selector));
    const bar = style('.mobile-lab-bar');
    return {
        page: level(),
        bar: level(bar.backgroundColor),
        // The bar's 1px edge: its border painted over its own glass.
        edge: level(bar.backgroundColor, bar.borderTopColor),
        // The indicator sits on the bar, so it is measured over the bar's glass.
        indicator: level(bar.backgroundColor, style('[data-mobile-indicator]').backgroundColor),
    };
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
    # Every light tab icon uses the primary text colour; only the indicator marks the selection.
    colors = page.evaluate("""() => ({
        text: getComputedStyle(document.querySelector('.mobile-lab-theme')).color,
        slots: [...document.querySelectorAll('.mobile-lab-bar .mobile-lab-slot')].map((el) => getComputedStyle(el).color),
    })""")
    assert all(color == colors["text"] for color in colors["slots"]), colors
    # System follows the device: a dark preference turns the experiment dark without a choice.
    page.emulate_media(color_scheme="dark")
    expect_theme(theme, True)
    page.emulate_media(color_scheme="light")
    expect_theme(theme, False)
    surfaces = {}
    for mode in ["light", "dark"]:
        if mode == "dark":
            # Client-side navigation keeps the session-only appearance.
            set_appearance(page, "System", "Dark")
            expect_theme(theme, True)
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
        # The selection must read against the glass bar at a glance in both modes. With shadcn's
        # translucent highlight (foreground at 10%) it is darker than the bar in light and lighter in dark.
        levels = page.evaluate(SURFACE_LEVELS)
        assert abs(levels["indicator"] - levels["bar"]) >= 18, (mode, levels)
        # In dark the neutral glass sits only a little above the page, so the bar's edge must carry it.
        assert levels["bar"] - levels["page"] >= (-30 if mode == "light" else 6), (mode, levels)
        assert mode == "light" or levels["edge"] - levels["page"] >= 20, (mode, levels)
        print(f"{mode} levels: page {levels['page']:.0f}, bar {levels['bar']:.0f}, edge {levels['edge']:.0f}, indicator {levels['indicator']:.0f}", flush=True)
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
        create_menu = page.locator(CREATE_MENU)
        expect(create_menu).to_be_visible()
        assert create_menu.evaluate("(el) => !!el.closest('.mobile-lab-theme')")
        page.wait_for_timeout(750)
        evidence(page, f"390x844-{mode}-create-menu")
        page.keyboard.press("Escape")
        expect(create_menu).to_have_count(0)
        if mode == "light":
            page.goto(BASE + ROUTE + "/settings")
            heading(page, "Settings")
        else:
            more.click()
            page.get_by_role("link", name="Settings", exact=True).click()
            heading(page, "Settings")
        evidence(page, f"390x844-{mode}-settings")
        page.get_by_role("link", name="Customize tabs").click()
        heading(page, "Customize tabs")
        page.get_by_role("button", name="About Pinned").click()
        expect(page.locator(".mobile-lab-hint-popup")).to_be_visible()
        page.wait_for_timeout(250)
        evidence(page, f"390x844-{mode}-customize-page")
        page.keyboard.press("Escape")
        bar_link(page, "Inbox").click()
        heading(page, "Inbox")
        page.get_by_role("button", name="Filter").click()
        expect(page.locator(TOP_MENU)).to_be_visible()
        page.wait_for_timeout(750)
        evidence(page, f"390x844-{mode}-top-actions")
        page.keyboard.press("Escape")
    assert surfaces["light"] != surfaces["dark"], surfaces
    print("Appearance: System by default and follows the device, light tab icons in the primary text colour, Display menu dark reaches overflow and sheets", flush=True)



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
    # "More" sits after the third row inside the same list.
    after_third = page.locator('[data-section="visible"]').nth(2).evaluate("(el) => el.nextElementSibling?.dataset.listBreak")
    assert after_third == "more", after_third
    expect(page.locator('[data-list-break="more"]')).to_have_text("More")
    expect(page.get_by_text("Other", exact=True)).to_have_count(0)
    # Help lives in an info popover per section; Blaze dropped the description at the top.
    expect(page.get_by_text("The top 3 destinations are pinned to the tab bar")).to_have_count(0)
    expect(page.locator(".mobile-lab-section-hint")).to_have_count(0)
    expect(page.locator(".mobile-lab-list-note")).to_have_count(0)
    for section in ["Pinned", "More", "Hidden"]:
        info = page.get_by_role("button", name=f"About {section}")
        info.click()
        hint = page.locator(".mobile-lab-hint-popup")
        expect(hint).to_be_visible()
        assert hint.inner_text().strip(), section
        page.keyboard.press("Escape")
        expect(hint).to_have_count(0)
        expect(info).to_be_focused()
    expect(page.locator('[data-in-bar="true"]')).to_have_count(3)
    expect(page.get_by_role("button", name="Pin Favorites")).to_have_count(0)

    # Keyboard reorder within Pinned; focus stays on the moved row's grip.
    grip = page.locator('[data-customize-row="my-issues"] .mobile-lab-grip')
    grip.focus()
    page.keyboard.press("ArrowUp")
    expect(page.locator('[data-customize-row="my-issues"] .mobile-lab-grip')).to_be_focused()
    expect(page.get_by_text("My Issues moved to position 2, in the tab bar")).to_be_attached()
    page.wait_for_function("() => document.querySelectorAll('.mobile-lab-bar [data-mobile-slot]')[1]?.dataset.mobileSlot === 'my-issues'")

    # Keyboard across the boundary: Favorites moves up into Pinned, Reviews drops to More.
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

    # Pointer drag by the grip across the More label: Search moves into Pinned.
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
    expect(page.get_by_text("Nothing in More")).to_be_visible()
    expect(page.locator(".mobile-lab-list-note")).to_have_text("The tab bar always shows 3, so keep at least 3 visible.")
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
    more_empty = page.locator('[data-empty-section="more"] [data-slot="empty"]')
    expect(more_empty).to_be_visible()
    assert more_empty.evaluate("(el) => getComputedStyle(el).borderTopStyle") == "dashed"
    evidence(page, "390x844-customize-empty-more")
    drag_grip(page, "favorites", '[data-empty-section="more"]', 0)
    assert visible_order(page) == ["inbox", "reviews", "my-issues", "favorites"], visible_order(page)
    expect(page.locator('[data-empty-section="more"]')).to_have_count(0)
    page.get_by_role("button", name="Reset tabs").click()
    expect(page.get_by_text("No hidden items")).to_be_visible()
    assert page.locator('[data-empty-section="hidden"] [data-slot="empty"]').evaluate("(el) => getComputedStyle(el).borderTopStyle") == "dashed"
    # Grouped rows use inset separators, not a visible border on each row's rounded top.
    # shadcn's Item keeps a transparent 1px border for its focus ring, so only a painted top border counts.
    separators = page.evaluate(
        """() => [...document.querySelectorAll('.mobile-lab-row')].filter((row) => row.previousElementSibling?.classList.contains('mobile-lab-row')).map((row) => {
            const style = getComputedStyle(row);
            return {
                border: style.borderTopWidth === "0px" || style.borderTopColor === "rgba(0, 0, 0, 0)" ? "none" : style.borderTopWidth,
                line: getComputedStyle(row, '::before').height,
            };
        })"""
    )
    assert separators and all(s["border"] == "none" and s["line"] == "1px" for s in separators), separators
    print("Customization: always three bar tabs from one ordered list (Pinned is the top three), More label, section info popovers with no description, keyboard and pointer moves across More, hidden section with a three-visible floor, drag and arrow keys in and out of Hidden, dashed Empty sections that take drops, inset row separators, shared sheet and page state, reset passed", flush=True)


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
        verify_sheet_gestures(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_backdrop(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_bar_scrub(page)
        page.close()
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        verify_floating(page)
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
