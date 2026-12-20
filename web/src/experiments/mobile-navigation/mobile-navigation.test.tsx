import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import { destinationForRoute, destinations, slotForDestination } from "./destinations";

function memoryRouter(path: string) {
  return createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

describe("mobile navigation contracts", () => {
  it.each(destinations)(
    "matches $label and renders exactly one active slot",
    async (destination) => {
      const instance = memoryRouter(destination.to);
      await instance.load();
      const match = instance.state.matches.at(-1);
      expect(destinationForRoute(match?.routeId)).toEqual(destination);
      const slot = destination.slot === "overflow" ? "more" : destination.id;
      expect(slotForDestination(destination)).toBe(slot);
      const html = renderToStaticMarkup(<RouterProvider router={instance} />);
      expect(html).toContain(`<h1>${destination.label}</h1>`);
      expect(html.match(/data-mobile-indicator=""/g)).toHaveLength(1);
      expect(html.match(/data-mobile-slot="[^"]+" data-selected="true"/g)).toEqual([
        `data-mobile-slot="${slot}" data-selected="true"`,
      ]);
      expect(html).toContain('aria-label="Create"');
      expect(html).not.toContain('role="tab"');
      if (destination.slot === "primary") {
        expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      } else {
        expect(html).toContain(`current destination: ${destination.label}`);
        expect(html).not.toContain('aria-current="page"');
      }
    },
  );

  it("keeps Home exact and does not infer a selection for an unrelated route", () => {
    expect(destinationForRoute("/experiments/mobile-navigation")).toBeUndefined();
    expect(slotForDestination(undefined)).toBeUndefined();
    expect(destinationForRoute("/experiments/navigation")).toBeUndefined();
  });
});
