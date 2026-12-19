import type { RememberedLocation, TabMemory, TabRegion } from "./tabLocationMemory";

import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import { rememberResolved, validRememberedLocation } from "./tabLocationMemory";
import { reselectAction } from "./tabPolicies";

const app = "/experiments/navigation/nested/app";
const accounts = app + "/accounts";
const strategies = app + "/strategies";
const region = { layoutId: app, pathname: app };
const tradeHref = accounts + "/demo-02/trades/trade-01?view=orders#orders";

async function resolved(path: string) {
  const instance = createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await instance.load();
  const { location, resolvedLocation, matches } = instance.state;
  return { instance, location: resolvedLocation ?? location, matches };
}

describe("remembered tab locations", () => {
  it("keeps independent last successful URLs with concrete params, search and hash", async () => {
    const trade = await resolved(tradeHref);
    expect(trade.matches.every((match) => match.status === "success")).toBe(true);
    const first = rememberResolved(new Map(), region, trade.location, trade.matches);
    expect(first.get(accounts)).toEqual({
      href: tradeHref,
      pathname: accounts + "/demo-02/trades/trade-01",
      search: { view: "orders" },
    });
    const strategy = await resolved(strategies + "/opening-range");
    const next = rememberResolved(first, region, strategy.location, strategy.matches);
    expect(next.get(accounts)).toEqual(first.get(accounts));
    expect(next.get(strategies)?.href).toBe(strategies + "/opening-range");
    expect(
      validRememberedLocation(strategy.instance, region, accounts, next.get(accounts))?.href,
    ).toBe(tradeHref);
    // The original snapshot never mutates; unchanged resolutions keep identity.
    expect(first.has(strategies)).toBe(false);
    expect(rememberResolved(next, region, strategy.location, strategy.matches)).toBe(next);
  });

  it("does not record pending, failed, masked or unrelated resolutions", async () => {
    const trade = await resolved(tradeHref);
    const memory = rememberResolved(new Map(), region, trade.location, trade.matches);
    const unavailable = await resolved(accounts + "/unavailable");
    expect(
      unavailable.matches.some((match) => match.status === "notFound" || match["_notFound"]),
    ).toBe(true);
    expect(rememberResolved(memory, region, unavailable.location, unavailable.matches)).toBe(
      memory,
    );
    const pending = trade.instance.matchRoutes(accounts + "/slow");
    expect(pending.some((match) => match.status === "pending")).toBe(true);
    const slow = trade.instance.buildLocation({ to: accounts + "/slow" });
    expect(rememberResolved(memory, region, slow, pending)).toBe(memory);
    const sibling = await resolved("/experiments/navigation/nested/edit/demo-02");
    expect(rememberResolved(memory, region, sibling.location, sibling.matches)).toBe(memory);
    expect(
      rememberResolved(
        memory,
        region,
        { ...trade.location, maskedLocation: trade.location },
        trade.matches,
      ).size,
    ).toBe(0);
  });

  it("forgets a saved destination if that precise URL resolves unsuccessfully", async () => {
    const unavailable = await resolved(accounts + "/unavailable");
    const memory: TabMemory = new Map([
      [
        accounts,
        {
          href: unavailable.location.href,
          pathname: unavailable.location.pathname,
          search: unavailable.location.search,
        },
      ],
    ]);
    const next = rememberResolved(memory, region, unavailable.location, unavailable.matches);
    expect(next.has(accounts)).toBe(false);
    expect(memory.has(accounts)).toBe(true);
  });

  it("rejects a missing or wrong-branch destination rather than inventing a URL", async () => {
    const { instance } = await resolved(strategies);
    const absent = accounts + "/demo-01/does-not-exist";
    const saved: RememberedLocation = { href: absent, pathname: absent, search: {} };
    expect(validRememberedLocation(instance, region, accounts, saved)).toBeUndefined();
    expect(
      validRememberedLocation(instance, region, accounts, {
        href: strategies,
        pathname: strategies,
        search: {},
      }),
    ).toBeUndefined();
    expect(
      validRememberedLocation(instance, region, accounts, {
        href: "//example.test",
        pathname: accounts,
        search: {},
      }),
    ).toBeUndefined();
    expect(validRememberedLocation(instance, region, accounts, undefined)).toBeUndefined();
  });

  it("isolates parameterized layout instances and rejects search validation failures", async () => {
    const root = createRootRoute();
    const layout = createRoute({ getParentRoute: () => root, path: "org/$orgId" });
    const tab = createRoute({ getParentRoute: () => layout, path: "reports" });
    const report = createRoute({
      getParentRoute: () => tab,
      path: "$reportId",
      validateSearch: (value: Record<string, unknown>) => {
        if (typeof value["view"] !== "string") throw new Error("view must be a string");
        return { view: value["view"] };
      },
    });
    const instance = createRouter({
      routeTree: root.addChildren([layout.addChildren([tab.addChildren([report])])]),
      history: createMemoryHistory({ initialEntries: ["/org/one/reports/r1?view=summary"] }),
    });
    await instance.load();
    const one: TabRegion = { layoutId: "/org/$orgId", pathname: "/org/one" };
    const two: TabRegion = { layoutId: one.layoutId, pathname: "/org/two" };
    const screen = "/org/$orgId/reports";
    const memory = rememberResolved(
      new Map(),
      one,
      instance.state.location,
      instance.state.matches,
    );
    const remembered = memory.get(screen);
    expect(remembered?.href).toBe("/org/one/reports/r1?view=summary");
    expect(validRememberedLocation(instance, two, screen, remembered)).toBeUndefined();
    expect(validRememberedLocation(instance, one, screen, remembered)?.href).toBe(remembered?.href);
    expect(
      rememberResolved(new Map(), two, instance.state.location, instance.state.matches).size,
    ).toBe(0);
    const invalid = {
      href: "/org/one/reports/r1?view=42",
      pathname: "/org/one/reports/r1",
      search: { view: 42 },
    };
    expect(validRememberedLocation(instance, one, screen, invalid)).toBeUndefined();
  });
});

describe("reselection policy", () => {
  it("distinguishes root navigation, scroll and no-op without synthetic history", () => {
    expect(reselectAction("pop-to-root", false)).toBe("navigate");
    expect(reselectAction("pop-to-root", true)).toBe("ignore");
    expect(reselectAction("pop-to-root-or-scroll-to-top", false)).toBe("navigate");
    expect(reselectAction("pop-to-root-or-scroll-to-top", true)).toBe("scroll");
    expect(reselectAction("scroll-to-top", false)).toBe("scroll");
    expect(reselectAction("scroll-to-top", true)).toBe("scroll");
    expect(reselectAction("none", false)).toBe("ignore");
    expect(reselectAction("none", true)).toBe("ignore");
  });
});
