import type { AnyRouteMatch, AnyRouter, ParsedLocation } from "@tanstack/react-router";

/**
 * Concrete screen identity: the route that renders the screen and its
 * interpolated pathname. Search and hash changes stay on the same screen;
 * a different parameter value is a different screen (Phase 3 uses the same
 * identity for stack entries).
 */
export interface ScreenIdentity {
  routeId: string;
  pathname: string;
}

export function screenIdentityKey(identity: ScreenIdentity): string {
  return JSON.stringify([identity.routeId, identity.pathname]);
}

/**
 * A mounted screen is active while the router's current or in-flight target
 * location still contains its identity. A screen therefore deactivates as
 * soon as a navigation away from it starts, while it is still mounted, and
 * reactivates if a pending navigation is superseded by one back to it. A
 * navigation held by a blocker has not changed the location, so it never
 * deactivates the screen.
 */
export function isScreenActive(
  identity: ScreenIdentity,
  target: readonly Pick<AnyRouteMatch, "routeId" | "pathname">[],
): boolean {
  return target.some(
    (match) => match.routeId === identity.routeId && match.pathname === identity.pathname,
  );
}

function readPopTarget(intent: unknown): string | undefined {
  if (typeof intent !== "object" || intent === null || !("action" in intent)) return undefined;
  const action = intent.action;
  if (
    typeof action === "object" &&
    action !== null &&
    "popTo" in action &&
    typeof action.popTo === "string" &&
    action.popTo
  )
    return action.popTo;
  return undefined;
}

/**
 * Key for TanStack's scroll restoration cache and for focus restoration.
 * By default this is TanStack's history entry key. A logical stack pop
 * (Phase 3 `Stack.Back`) replaces the current entry with a new key, so it
 * reuses the key of the entry it returns to; the screen then restores the
 * scroll and focus it had when it was left.
 */
export function screenRestorationKey(location: ParsedLocation): string {
  return readPopTarget(location.state.uiLabStack) ?? location.state["__TSR_key"] ?? location.href;
}

/** Path from a screen element to a focused descendant, as child indices. */
export type FocusPath = readonly number[];

export type FocusPlan =
  | { type: "none" }
  | { type: "restore"; path: FocusPath }
  | { type: "keep" }
  | { type: "screen" };

export interface FocusInput {
  /** No previous location: initial load or reload. Never move focus. */
  initial: boolean;
  /** The source and destination innermost screens have the same identity. */
  sameScreen: boolean;
  /** At least one screen is rendered at the destination. */
  screenPresent: boolean;
  /** Focus recorded when the destination restoration key was last left. */
  recorded: FocusPath | undefined;
  /** The element focused before navigation is still connected and focused. */
  previousRetained: boolean;
}

/**
 * Decide where focus goes after a rendered navigation.
 *
 * 1. Returning to a known entry restores the control that was focused there.
 * 2. Focus on persistent chrome (a tab bar or a navigator header outside the
 *    replaced screen) stays put; the new screen is announced instead.
 * 3. Otherwise the focused element was removed with the old screen, so focus
 *    moves to the destination screen's heading rather than falling to body.
 */
export function planNavigationFocus(input: FocusInput): FocusPlan {
  if (input.initial || input.sameScreen || !input.screenPresent) return { type: "none" };
  if (input.recorded) return { type: "restore", path: input.recorded };
  if (input.previousRetained) return { type: "keep" };
  return { type: "screen" };
}

const screenSelector = "[data-screen]";
const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Without retention, the last rendered screen in document order is the innermost. */
export function innermostScreen(root: ParentNode = document): HTMLElement | undefined {
  const screens = root.querySelectorAll<HTMLElement>(screenSelector);
  return screens[screens.length - 1];
}

function focusPath(screen: HTMLElement, element: Element | null): FocusPath | undefined {
  if (!element || element === screen || !screen.contains(element)) return undefined;
  const path: number[] = [];
  let current: Element = element;
  while (current !== screen) {
    const parent: Element | null = current.parentElement;
    if (!parent) return undefined;
    path.unshift(Array.from(parent.children).indexOf(current));
    current = parent;
  }
  return path;
}

function resolveFocusPath(screen: HTMLElement, path: FocusPath): HTMLElement | undefined {
  let current: Element | undefined = screen;
  for (const index of path) current = current?.children[index];
  return current instanceof HTMLElement && current.matches(focusableSelector) ? current : undefined;
}

function screenFocusTarget(screen: HTMLElement): HTMLElement {
  const target =
    screen.querySelector<HTMLElement>("[data-screen-focus]") ??
    screen.querySelector<HTMLElement>("h1") ??
    screen;
  if (!target.matches(focusableSelector) && !target.hasAttribute("tabindex")) {
    target.setAttribute("tabindex", "-1");
  }
  return target;
}

function screenLabel(screen: HTMLElement): string {
  const labelledBy = screen.getAttribute("aria-labelledby");
  const labelled = labelledBy ? document.getElementById(labelledBy) : null;
  return (
    screen.getAttribute("aria-label") ??
    labelled?.textContent ??
    screen.querySelector("h1")?.textContent ??
    ""
  ).trim();
}

let announcer: HTMLElement | undefined;

function announce(message: string) {
  if (!message) return;
  if (!announcer?.isConnected) {
    announcer = document.createElement("div");
    announcer.setAttribute("role", "status");
    announcer.setAttribute("aria-live", "polite");
    announcer.className = "sr-only";
    document.body.append(announcer);
  }
  const region = announcer;
  // Clear first so repeating the same title is announced again.
  region.textContent = "";
  requestAnimationFrame(() => {
    region.textContent = message;
  });
}

/** Scroll the innermost screen's content region, e.g. for tab reselection. */
export function scrollActiveScreenToTop() {
  const content = innermostScreen()?.querySelector<HTMLElement>("[data-screen-content]");
  if (content) content.scrollTo({ top: 0, left: 0, behavior: "instant" });
  else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

const installed = new WeakSet<AnyRouter>();

/**
 * Router-scoped focus management for screens, installed once per router like
 * TanStack's own scroll restoration. It runs after TanStack's `onRendered`
 * scroll handler and focuses with `preventScroll` so it never fights it.
 * Pages without a `Screen` are untouched.
 */
export function setupScreenFocus(router: AnyRouter) {
  if (installed.has(router) || typeof document === "undefined") return;
  installed.add(router);

  const recorded = new Map<string, FocusPath>();
  let previous: Element | null = null;
  let sourceScreen: string | undefined;

  router.subscribe("onBeforeLoad", ({ fromLocation }) => {
    if (!fromLocation) return;
    previous = document.activeElement;
    const screen = innermostScreen();
    sourceScreen = screen?.dataset["screen"];
    const key = screenRestorationKey(fromLocation);
    const path = screen ? focusPath(screen, previous) : undefined;
    if (path) recorded.set(key, path);
    else recorded.delete(key);
  });

  router.subscribe("onRendered", ({ fromLocation, toLocation }) => {
    const screen = innermostScreen();
    const fromKey = fromLocation && screenRestorationKey(fromLocation);
    const toKey = screenRestorationKey(toLocation);
    const plan = planNavigationFocus({
      initial: !fromLocation || fromKey === toKey,
      sameScreen: !!screen && screen.dataset["screen"] === sourceScreen,
      screenPresent: !!screen,
      recorded: recorded.get(toKey),
      previousRetained:
        !!previous &&
        previous !== document.body &&
        previous.isConnected &&
        document.activeElement === previous,
    });
    previous = null;
    sourceScreen = undefined;
    if (!screen || plan.type === "none") return;

    if (plan.type === "keep") {
      announce(screenLabel(screen));
      return;
    }
    if (plan.type === "restore") {
      const target = resolveFocusPath(screen, plan.path) ?? screenFocusTarget(screen);
      target.focus({ preventScroll: true });
      announce(screenLabel(screen));
      return;
    }
    screenFocusTarget(screen).focus({ preventScroll: true });
  });
}
