import type { FocusInput } from "./screenLifecycle";

import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import {
  isScreenActive,
  planNavigationFocus,
  screenIdentityKey,
  screenRestorationKey,
} from "./screenLifecycle";
import { resolvedStackEntry, stackIntent, StackHistory, stackPopAction } from "./stackHistory";

const screens = "/experiments/navigation/screens";

function memoryRouter(path: string) {
  return createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

async function loaded(path: string) {
  const instance = memoryRouter(path);
  await instance.load();
  return instance;
}

async function markup(path: string) {
  const instance = await loaded(path);
  return renderToStaticMarkup(<RouterProvider router={instance} />);
}

function leafIdentity(instance: ReturnType<typeof memoryRouter>) {
  const leaf = instance.state.matches[instance.state.matches.length - 1];
  if (!leaf) throw new Error("Expected a rendered match");
  return { routeId: leaf.routeId, pathname: leaf.pathname };
}

describe("screen restoration key", () => {
  it("is wired into the application router's scroll restoration", () => {
    expect(router.options.scrollRestoration).toBe(true);
    expect(router.options.getScrollRestorationKey).toBe(screenRestorationKey);
  });

  it("uses the history entry key, then the href when no key exists", async () => {
    const instance = await loaded(`${screens}/app/feed`);
    const location = instance.state.location;
    expect(location.state["__TSR_key"]).toEqual(expect.any(String));
    expect(screenRestorationKey(location)).toBe(location.state["__TSR_key"]);
    expect(screenRestorationKey({ ...location, state: { __TSR_index: 0 } })).toBe(location.href);
  });

  it("preserves scroll and focus keys through repeated push and logical pop cycles", async () => {
    const region = { layoutId: `${screens}/app/feed`, pathname: `${screens}/app/feed` };
    const history = new StackHistory();
    const first = await loaded(`${screens}/app/feed/item-01`);
    const second = await loaded(`${screens}/app/feed/item-02`);
    const firstLocation = first.state.location;
    const original = resolvedStackEntry(firstLocation, first.state.matches, region);
    if (!original) throw new Error("Expected the original screen entry");
    history.record(original);
    let target = original;

    for (let cycle = 0; cycle < 2; cycle++) {
      const nextLocation = {
        ...second.state.location,
        state: { __TSR_index: cycle + 1, __TSR_key: `push-${cycle}` },
      };
      const next = resolvedStackEntry(nextLocation, second.state.matches, region);
      if (!next) throw new Error("Expected the pushed screen entry");
      history.record(next, target.key, "push");

      const action = stackPopAction(target);
      const returnedLocation = {
        ...firstLocation,
        state: {
          __TSR_index: cycle + 1,
          __TSR_key: `return-${cycle}`,
          uiLabStack: stackIntent(region, next.key, action),
        },
      };
      const returned = resolvedStackEntry(returnedLocation, first.state.matches, region);
      if (!returned) throw new Error("Expected the returned screen entry");
      expect(history.record(returned, next.key, action)).toEqual([returned]);
      expect(screenRestorationKey(returnedLocation)).toBe(original.key);
      target = returned;
    }
  });

  it("reuses the target entry key for a logical stack pop only", async () => {
    const instance = await loaded(`${screens}/app/feed/item-02`);
    const location = instance.state.location;
    const region = { layoutId: `${screens}/app/feed`, pathname: `${screens}/app/feed` };
    const popped = {
      ...location,
      state: {
        ...location.state,
        uiLabStack: stackIntent(region, "source-key", {
          popTo: "target-key",
          restorationKey: "canonical-key",
          href: location.href,
        }),
      },
    };
    expect(screenRestorationKey(popped)).toBe("canonical-key");

    expect(screenRestorationKey({ ...popped, href: "/redirected" })).toBe(
      popped.state["__TSR_key"],
    );

    for (const action of [
      "push",
      "replace",
      "reset",
      { popTo: "", restorationKey: "canonical-key", href: location.href },
    ] as const) {
      const state = { ...popped.state, uiLabStack: stackIntent(region, "source-key", action) };
      expect(screenRestorationKey({ ...popped, state })).toBe(popped.state["__TSR_key"]);
    }
  });
});

describe("screen activation", () => {
  it("keeps a screen active across search changes but not parameter or tab changes", async () => {
    const instance = await loaded(`${screens}/app/feed/item-03`);
    const identity = leafIdentity(instance);
    const target = (pathname: string, search = {}) => instance.matchRoutes(pathname, search);

    expect(isScreenActive(identity, instance.state.matches)).toBe(true);
    expect(isScreenActive(identity, target(`${screens}/app/feed/item-03`, { ref: "x" }))).toBe(
      true,
    );
    expect(isScreenActive(identity, target(`${screens}/app/feed/item-04`))).toBe(false);
    expect(isScreenActive(identity, target(`${screens}/app/feed`))).toBe(false);
    expect(isScreenActive(identity, target(`${screens}/app/settings`))).toBe(false);
  });

  it("keeps enclosing navigator layouts active while their child screen changes", async () => {
    const instance = await loaded(`${screens}/app/feed/item-03`);
    const feed = instance.state.matches.find((match) => match.routeId === `${screens}/app/feed`);
    if (!feed) throw new Error("Expected the feed stack match");
    const identity = { routeId: feed.routeId, pathname: feed.pathname };
    expect(isScreenActive(identity, instance.matchRoutes(`${screens}/app/feed/item-09`, {}))).toBe(
      true,
    );
    expect(isScreenActive(identity, instance.matchRoutes(`${screens}/compose`, {}))).toBe(false);
  });
});

describe("navigation focus plan", () => {
  const base: FocusInput = {
    initial: false,
    sameScreen: false,
    screenPresent: true,
    recorded: undefined,
    previousRetained: false,
  };

  it("never moves focus on initial load, same-screen updates or pages without screens", () => {
    expect(planNavigationFocus({ ...base, initial: true, recorded: [0] })).toEqual({
      type: "none",
    });
    expect(planNavigationFocus({ ...base, sameScreen: true, recorded: [0] })).toEqual({
      type: "none",
    });
    expect(planNavigationFocus({ ...base, screenPresent: false })).toEqual({ type: "none" });
  });

  it("restores recorded focus before keeping persistent chrome focus", () => {
    expect(planNavigationFocus({ ...base, recorded: [1, 0], previousRetained: true })).toEqual({
      type: "restore",
      path: [1, 0],
    });
  });

  it("keeps focus on surviving chrome, otherwise focuses the new screen", () => {
    expect(planNavigationFocus({ ...base, previousRetained: true })).toEqual({ type: "keep" });
    expect(planNavigationFocus(base)).toEqual({ type: "screen" });
  });
});

describe("screen boundaries", () => {
  it("renders screen-owned header, scroll region and footer inside the tab interface", async () => {
    const instance = await loaded(`${screens}/app/feed/item-03`);
    const html = renderToStaticMarkup(<RouterProvider router={instance} />);
    const scrollId = `screen:${encodeURIComponent(screenIdentityKey(leafIdentity(instance)))}`;

    expect(html).toContain(`data-scroll-restoration-id="${scrollId}"`);
    expect(html).toContain('class="screen-header"');
    expect(html).toContain('class="screen-footer"');
    expect(html).toContain('aria-label="Workspace"');
    expect(html).toContain('aria-label="Back to section overview"');
    expect(html).toMatch(
      /<a class="nav-tab active"[^>]*data-status="active" aria-current="location">.*?<span>Feed<\/span>/,
    );
  });

  it("gives different concrete screens different scroll identities", async () => {
    const first = leafIdentity(await loaded(`${screens}/app/feed/item-01`));
    const second = leafIdentity(await loaded(`${screens}/app/feed/item-02`));
    expect(first.routeId).toBe(second.routeId);
    expect(screenIdentityKey(first)).not.toBe(screenIdentityKey(second));
  });

  it("replaces the tab interface with a root-stack sibling screen", async () => {
    const html = await markup(`${screens}/compose`);
    expect(html).toContain("New post");
    expect(html).toContain('aria-label="Close composer"');
    expect(html).not.toContain('aria-label="Workspace"');
  });

  it("reports a rendered, settled screen as active", async () => {
    const html = await markup(`${screens}/app/activity`);
    expect(html).toContain('data-active="true"');
    expect(html).toContain("Active seconds: 0");
  });
});
