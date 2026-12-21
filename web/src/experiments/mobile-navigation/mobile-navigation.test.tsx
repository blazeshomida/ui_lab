import type { ListEntry } from "./navigation-preferences";

import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import { basePath, destinationForRoute, destinations, nestedPageForRoute } from "./destinations";
import {
  barDestinations,
  canHide,
  defaultPreferences,
  menuDestinations,
  fromList,
  hiddenMarker,
  moveInList,
  slotFor,
  toggleHidden,
} from "./navigation-preferences";

const primaryDestinations = barDestinations(defaultPreferences);
const slotForDestination = (destination: Parameters<typeof slotFor>[0]) =>
  slotFor(destination, defaultPreferences);
const ids = (items: readonly { id: string }[]) => items.map(({ id }) => id);

function memoryRouter(path: string) {
  return createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

async function render(path: string) {
  const instance = memoryRouter(path);
  await instance.load();
  return { instance, html: renderToStaticMarkup(<RouterProvider router={instance} />) };
}

describe("mobile navigation contracts", () => {
  it("places the first three destinations in the bar", () => {
    expect(primaryDestinations.map(({ id }) => id)).toEqual(["inbox", "reviews", "my-issues"]);
    expect(destinations).toHaveLength(9);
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

  it.each([
    [`${basePath}/settings/tabs`, "Customize tabs"],
    [`${basePath}/settings/notifications`, "Notifications"],
  ])("keeps Settings selected on the pushed %s page", async (path, title) => {
    const { instance, html } = await render(path);
    const routeId = instance.state.matches.at(-1)?.routeId;
    expect(nestedPageForRoute(routeId)?.title).toBe(title);
    expect(destinationForRoute(routeId)?.id).toBe("settings");
    expect(html).toMatch(new RegExp(`<h1[^>]*>${title}</h1>`));
    expect(html).toContain('aria-label="Back to Settings"');
    expect(html).toContain("current destination: Settings");
  });

  it("fills the bar with the top three visible destinations", () => {
    let preferences = moveInList(defaultPreferences, "my-issues", -1);
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues", "reviews"]);
    expect(ids(menuDestinations(preferences))).toHaveLength(9);
    // Moving a fourth destination up pushes the third out of the bar into More.
    preferences = moveInList(preferences, "favorites", -1);
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues", "favorites"]);
    const reviews = destinations.find(({ id }) => id === "reviews");
    expect(slotFor(reviews, preferences)).toBe("more");
    expect(ids(menuDestinations(preferences)).slice(0, 4)).toEqual([
      "inbox",
      "my-issues",
      "favorites",
      "reviews",
    ]);
  });

  it("leaves hidden destinations out of the bar and More", () => {
    let preferences = toggleHidden(defaultPreferences, "drafts");
    preferences = toggleHidden(preferences, "reviews");
    expect(preferences.hidden).toEqual(["drafts", "reviews"]);
    // The next visible destination moves up into the bar.
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues", "favorites"]);
    expect(ids(menuDestinations(preferences))).not.toContain("drafts");
    expect(ids(menuDestinations(preferences))).not.toContain("reviews");
    // A hidden destination reached by link or history still selects More.
    const drafts = destinations.find(({ id }) => id === "drafts");
    expect(slotFor(drafts, preferences)).toBe("more");
    // Showing returns it to the end of the visible list.
    preferences = toggleHidden(preferences, "drafts");
    expect(preferences.visible.at(-1)).toBe("drafts");
    expect(preferences.hidden).toEqual(["reviews"]);
  });

  it("keeps three visible destinations and only accepts permutations", () => {
    let preferences = defaultPreferences;
    for (const id of [
      "reviews",
      "my-issues",
      "favorites",
      "drafts",
      "workspace",
      "teams",
    ] as const) {
      preferences = toggleHidden(preferences, id);
    }
    expect(preferences.visible).toEqual(["inbox", "settings", "search"]);
    expect(canHide(preferences)).toBe(false);
    expect(toggleHidden(preferences, "search")).toBe(preferences);
    expect(ids(barDestinations(preferences))).toHaveLength(3);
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
    expect(destinationForRoute(basePath)).toBeUndefined();
    expect(slotForDestination(undefined)).toBeUndefined();
    expect(destinationForRoute("/experiments/navigation")).toBeUndefined();
  });
});
