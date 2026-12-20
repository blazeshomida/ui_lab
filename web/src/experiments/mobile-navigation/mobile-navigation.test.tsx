import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import { basePath, destinationForRoute, destinations, nestedPageForRoute } from "./destinations";
import {
  barDestinations,
  defaultPreferences,
  menuDestinations,
  moveVisible,
  reorderVisible,
  slotFor,
  toggleHidden,
  visibleIds,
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

  it("derives the bar and More from one order and hidden set", () => {
    let preferences = moveVisible(defaultPreferences, "favorites", -1);
    expect(visibleIds(preferences).slice(0, 4)).toEqual([
      "inbox",
      "reviews",
      "favorites",
      "my-issues",
    ]);
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "reviews", "favorites"]);
    preferences = toggleHidden(preferences, "reviews");
    expect(ids(barDestinations(preferences))).toEqual(["inbox", "favorites", "my-issues"]);
    expect(ids(menuDestinations(preferences))).not.toContain("reviews");
    // A hidden destination reached by history still selects More.
    const reviews = destinations.find(({ id }) => id === "reviews");
    expect(slotFor(reviews, preferences)).toBe("more");
    // Hidden destinations keep their place when the visible order changes.
    preferences = reorderVisible(preferences, [
      "my-issues",
      ...visibleIds(preferences).filter((id) => id !== "my-issues"),
    ]);
    expect(preferences.order.indexOf("reviews")).toBe(1);
    expect(visibleIds(preferences)[0]).toBe("my-issues");
  });

  it("keeps one destination visible and Settings reachable", () => {
    let preferences = defaultPreferences;
    for (const { id } of destinations) preferences = toggleHidden(preferences, id);
    expect(visibleIds(preferences)).toHaveLength(1);
    expect(ids(menuDestinations(preferences))).toContain("settings");
  });

  it("keeps Inbox exact and does not infer a selection for an unrelated route", () => {
    expect(destinationForRoute(basePath)).toBeUndefined();
    expect(slotForDestination(undefined)).toBeUndefined();
    expect(destinationForRoute("/experiments/navigation")).toBeUndefined();
  });
});
