import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import { basePath, destinationForRoute, destinations, nestedPageForRoute } from "./destinations";
import {
  barDestinations,
  canPin,
  defaultPreferences,
  menuDestinations,
  moveWithinSection,
  reorderSection,
  slotFor,
  toggleHidden,
  togglePinned,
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
      expect(html).toContain(`<h1>${destination.label}</h1>`);
      expect(html.match(/data-mobile-indicator=""/g)).toHaveLength(1);
      expect(html.match(/data-mobile-slot="[^"]+" data-selected="true"/g)).toEqual([
        `data-mobile-slot="${slot}" data-selected="true"`,
      ]);
      expect(html).toContain('aria-label="Create"');
      expect(html).not.toContain('role="tab"');
      if (inBar) {
        expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      } else {
        expect(html).toContain(`current destination: ${destination.label}`);
        expect(html).not.toContain('aria-current="page"');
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
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain('aria-label="Back to Settings"');
    expect(html).toContain("current destination: Settings");
  });

  it("derives the bar and More from pinned tabs", () => {
    let preferences = moveWithinSection(defaultPreferences, "pinned", "my-issues", -1);
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues", "reviews"]);
    expect(ids(menuDestinations(preferences))).toHaveLength(9);
    // Three pins fill the bar; a fourth pin is refused until one is removed.
    expect(canPin(preferences)).toBe(false);
    expect(togglePinned(preferences, "favorites")).toBe(preferences);
    preferences = togglePinned(preferences, "reviews");
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues"]);
    expect(preferences.others[0]).toBe("reviews");
    const reviews = destinations.find(({ id }) => id === "reviews");
    expect(slotFor(reviews, preferences)).toBe("more");
    preferences = togglePinned(preferences, "favorites");
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues", "favorites"]);
    expect(ids(menuDestinations(preferences)).slice(0, 3)).toEqual([
      "inbox",
      "my-issues",
      "favorites",
    ]);
  });

  it("leaves hidden destinations out of the bar and More", () => {
    let preferences = toggleHidden(defaultPreferences, "drafts");
    preferences = toggleHidden(preferences, "reviews");
    expect(preferences.hidden).toEqual(["drafts", "reviews"]);
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues"]);
    expect(ids(menuDestinations(preferences))).not.toContain("drafts");
    expect(ids(menuDestinations(preferences))).not.toContain("reviews");
    // A hidden destination reached by link or history still selects More.
    const drafts = destinations.find(({ id }) => id === "drafts");
    expect(slotFor(drafts, preferences)).toBe("more");
    // Showing returns it to the end of Other; pinning takes it straight to the bar.
    preferences = toggleHidden(preferences, "drafts");
    expect(preferences.others.at(-1)).toBe("drafts");
    preferences = togglePinned(preferences, "reviews");
    expect(preferences.hidden).toEqual([]);
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "my-issues", "reviews"]);
  });

  it("keeps one pinned tab and only accepts permutations", () => {
    let preferences = defaultPreferences;
    for (const id of ["inbox", "reviews", "my-issues"] as const) {
      preferences = togglePinned(preferences, id);
    }
    expect(preferences.pinned).toEqual(["my-issues"]);
    expect(toggleHidden(preferences, "my-issues")).toBe(preferences);
    const others = preferences.others.toReversed();
    expect(reorderSection(preferences, "others", others).others).toEqual(others);
    expect(reorderSection(preferences, "others", others.slice(1))).toBe(preferences);
  });

  it("keeps Inbox exact and does not infer a selection for an unrelated route", () => {
    expect(destinationForRoute(basePath)).toBeUndefined();
    expect(slotForDestination(undefined)).toBeUndefined();
    expect(destinationForRoute("/experiments/navigation")).toBeUndefined();
  });
});
