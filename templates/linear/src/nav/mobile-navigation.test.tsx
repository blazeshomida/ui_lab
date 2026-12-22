import type { ListEntry } from "./navigation-preferences";

import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { barDestinations, slotFor } from "@/components/navigation/destination";
import { router } from "@/router";

import { routerBasepath } from "../app-path";
import { TasksProvider } from "../TasksProvider";
import { destinationForRoute, destinations, nestedPageForRoute } from "./destinations";
import {
  canHide,
  defaultPreferences,
  menuDestinations,
  fromList,
  hiddenMarker,
  moveInList,
  toggleHidden,
} from "./navigation-preferences";

const primaryDestinations = barDestinations(menuDestinations(defaultPreferences));
const slotForDestination = (destination: Parameters<typeof slotFor>[0]) =>
  slotFor(destination, menuDestinations(defaultPreferences));
const ids = (items: readonly { id: string }[]) => items.map(({ id }) => id);

function memoryRouter(path: string) {
  return createRouter({
    routeTree: router.routeTree,
    basepath: routerBasepath,
    history: createMemoryHistory({ initialEntries: [`${routerBasepath}${path}`] }),
  });
}

async function render(path: string) {
  const instance = memoryRouter(path);
  await instance.load();
  const html = renderToStaticMarkup(
    <TasksProvider>
      <RouterProvider router={instance} />
    </TasksProvider>,
  );
  return { instance, html };
}

describe("the template's navigation", () => {
  it("places the first three destinations in the bar", () => {
    expect(primaryDestinations.map(({ id }) => id)).toEqual(["inbox", "today", "completed"]);
    expect(destinations).toHaveLength(5);
  });

  it.each(destinations)(
    "matches $label and renders exactly one active slot",
    async (destination) => {
      const { instance, html } = await render(destination.to);
      const match = instance.state.matches.at(-1);
      expect(destinationForRoute(match?.routeId)).toEqual(destination);
      const inBar = primaryDestinations.some(({ id }) => id === destination.id);
      const slot = inBar ? destination.id : "more";
      expect(slotForDestination(destination)).toBe(slot);
      expect(html).toMatch(new RegExp(`<h1[^>]*>${destination.label}</h1>`));
      expect(html.match(/data-mobile-indicator=""/g)).toHaveLength(1);
      expect(html.match(/data-mobile-slot="[^"]+" data-selected="true"/g)).toEqual([
        `data-mobile-slot="${slot}" data-selected="true"`,
      ]);
      expect(html).toContain('aria-label="Create"');
      expect(html).not.toContain('role="tab"');
      // The closed menu is rendered inert inside the bar and marks the current destination too.
      const menuStart = html.indexOf('class="mobile-lab-expanded ');
      const bar = html.slice(html.indexOf('aria-label="Mobile destinations"'), menuStart);
      const menu = html.slice(menuStart);
      expect(menu).toContain('aria-hidden="true"');
      expect(menu.match(/aria-current="page"/g)).toHaveLength(1);
      if (inBar) {
        expect(bar.match(/aria-current="page"/g)).toHaveLength(1);
      } else {
        expect(bar).toContain(`current destination: ${destination.label}`);
        expect(bar).not.toContain('aria-current="page"');
      }
    },
  );

  it.each([["/settings/tabs", "Customize tabs"]])(
    "keeps Settings selected on the pushed %s page",
    async (path, title) => {
      const { instance, html } = await render(path);
      const routeId = instance.state.matches.at(-1)?.routeId;
      expect(nestedPageForRoute(routeId)?.title).toBe(title);
      expect(destinationForRoute(routeId)?.id).toBe("settings");
      expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
      expect(html).toContain('aria-label="Back to Settings"');
      expect(html).toContain("current destination: Settings");
    },
  );

  it("renders the display setting as one menu button and navigation as links", async () => {
    const { html } = await render("/settings");
    expect(html).toMatch(
      /<button(?=[^>]*aria-label="Display: System")(?=[^>]*aria-haspopup="menu")[^>]*>/,
    );
    expect(html).toMatch(/<a(?=[^>]*href="[^"]*\/settings\/tabs")(?=[^>]*data-slot="item")[^>]*>/);
    expect(html).toMatch(/<a(?=[^>]*href="\/")(?=[^>]*data-slot="item")[^>]*>/);
  });

  it("preserves list semantics and accessible controls in Customize tabs", async () => {
    const { html } = await render("/settings/tabs");
    expect(html).toMatch(/<ul[^>]*data-slot="item-group"[^>]*>/);
    expect(html.match(/<li(?=[^>]*data-customize-row=)[^>]*>/g)).toHaveLength(5);
    expect(html).toContain(
      'aria-label="Reorder Inbox, position 1, in the tab bar. Use arrow keys."',
    );
    expect(html).toContain('aria-label="Hide Inbox"');
    expect(html).toContain('data-slot="empty"');
  });

  it("fills the bar with the top three visible destinations", () => {
    let preferences = moveInList(defaultPreferences, "completed", -1);
    expect(ids(barDestinations(menuDestinations(preferences)))).toEqual([
      "inbox",
      "completed",
      "today",
    ]);
    expect(ids(menuDestinations(preferences))).toHaveLength(5);
    // Moving a fourth destination up pushes the third out of the bar into More.
    preferences = moveInList(preferences, "search", -1);
    expect(ids(barDestinations(menuDestinations(preferences)))).toEqual([
      "inbox",
      "completed",
      "search",
    ]);
    const today = destinations.find(({ id }) => id === "today");
    expect(slotFor(today, menuDestinations(preferences))).toBe("more");
    expect(ids(menuDestinations(preferences)).slice(0, 4)).toEqual([
      "inbox",
      "completed",
      "search",
      "today",
    ]);
  });

  it("leaves hidden destinations out of the bar and More", () => {
    let preferences = toggleHidden(defaultPreferences, "today");
    expect(preferences.hidden).toEqual(["today"]);
    // The next visible destination moves up into the bar.
    expect(ids(barDestinations(menuDestinations(preferences)))).toEqual([
      "inbox",
      "completed",
      "search",
    ]);
    expect(ids(menuDestinations(preferences))).not.toContain("today");
    // A hidden destination reached by link or history still selects More.
    const today = destinations.find(({ id }) => id === "today");
    expect(slotFor(today, menuDestinations(preferences))).toBe("more");
    // Showing returns it to the end of the visible list.
    preferences = toggleHidden(preferences, "today");
    expect(preferences.visible.at(-1)).toBe("today");
    expect(preferences.hidden).toEqual([]);
  });

  it("keeps three visible destinations and only accepts permutations", () => {
    let preferences = defaultPreferences;
    for (const id of ["today", "completed"] as const) {
      preferences = toggleHidden(preferences, id);
    }
    expect(preferences.visible).toEqual(["inbox", "search", "settings"]);
    expect(canHide(preferences)).toBe(false);
    expect(toggleHidden(preferences, "search")).toBe(preferences);
    expect(ids(barDestinations(menuDestinations(preferences)))).toHaveLength(3);
    const reversed = preferences.visible.toReversed();
    const list: ListEntry[] = [...reversed, hiddenMarker, ...preferences.hidden];
    expect(fromList(preferences, list).visible).toEqual(reversed);
    expect(fromList(preferences, list.slice(1))).toBe(preferences);
  });

  it("hides and shows across the Hidden marker in one list", () => {
    const [last] = defaultPreferences.visible.slice(-1);
    if (!last) throw new Error("expected destinations");
    // Moving the last visible row down crosses the marker into Hidden.
    let preferences = moveInList(defaultPreferences, last, 1);
    expect(preferences.hidden).toEqual([last]);
    // Moving it back up shows it again at the end of the visible list.
    preferences = moveInList(preferences, last, -1);
    expect(preferences).toEqual(defaultPreferences);
    // A dragged list that leaves fewer than three visible changes nothing.
    const [a, b, ...rest] = defaultPreferences.visible;
    if (!a || !b) throw new Error("expected destinations");
    expect(fromList(defaultPreferences, [a, b, hiddenMarker, ...rest])).toBe(defaultPreferences);
  });

  it("keeps Inbox exact and does not infer a selection for an unrelated route", () => {
    expect(destinationForRoute("/")?.id).toBe("inbox");
    expect(slotForDestination(undefined)).toBeUndefined();
    expect(destinationForRoute("/settings/other")).toBeUndefined();
  });
});
