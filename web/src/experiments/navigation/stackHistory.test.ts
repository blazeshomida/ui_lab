import type { StackEntry, StackTrail } from "./stackHistory";

import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import { resolvedStackEntry, StackHistory, stackPopAction, validStackEntry } from "./stackHistory";

function fixtureEntry(key: string, index: number, screen: string, href = screen): StackEntry {
  return { key, restorationKey: key, index, screen, href, pathname: href, search: {} };
}

const home = fixtureEntry("a", 0, "/home");
const detail = fixtureEntry("b", 1, "/account/1");
const other = fixtureEntry("c", 2, "/account/2");
const keys = (trail: StackTrail) => trail.map((item) => item.key);

describe("stack location trail", () => {
  it("reconciles observed pushes, replacements and browser traversal by entry key", () => {
    const history = new StackHistory();
    expect(keys(history.record(home))).toEqual(["a"]);
    expect(keys(history.record(detail, "a"))).toEqual(["a", "b"]);
    expect(keys(history.record(other, "b"))).toEqual(["a", "b", "c"]);
    expect(keys(history.record(detail, "c"))).toEqual(["a", "b"]);
    expect(keys(history.record(other, "b"))).toEqual(["a", "b", "c"]);
    expect(keys(history.record(fixtureEntry("d", 2, "/account/3"), "c"))).toEqual(["a", "b", "d"]);
  });

  it("updates a nested screen's location instead of accumulating parent stack entries", () => {
    const history = new StackHistory();
    history.record(home);
    history.record(detail, "a");
    expect(
      keys(history.record(fixtureEntry("e", 2, detail.screen, "/account/1/trade"), "b")),
    ).toEqual(["a", "e"]);
  });

  it("restores a suspended trail only when the concrete location is restored", () => {
    const history = new StackHistory();
    history.record(home);
    history.record(detail, "a");
    expect(keys(history.record(fixtureEntry("f", 4, detail.screen), "unrelated"))).toEqual([
      "a",
      "f",
    ]);
    expect(keys(history.record(fixtureEntry("g", 6, home.screen), "unrelated"))).toEqual(["g"]);
  });

  it("allows explicit duplicate pushes and logical pops without rewriting browser entries", () => {
    const history = new StackHistory();
    history.record(home);
    history.record(detail, "a");
    expect(keys(history.record(fixtureEntry("duplicate", 2, detail.screen), "b", "push"))).toEqual([
      "a",
      "b",
      "duplicate",
    ]);
    expect(
      keys(
        history.record(fixtureEntry("pop", 2, detail.screen), "duplicate", stackPopAction(detail)),
      ),
    ).toEqual(["a", "pop"]);
    expect(keys(history.record(detail))).toEqual(["a", "b"]);
  });

  it("resets only on committed action and ignores an invalid pop target", () => {
    const history = new StackHistory();
    history.record(home);
    history.record(detail, "a");
    expect(
      keys(history.record(other, "b", stackPopAction(fixtureEntry("missing", 0, "/missing")))),
    ).toEqual(["a", "b", "c"]);
    expect(keys(history.record(fixtureEntry("r", 2, home.screen), "c", "reset"))).toEqual(["r"]);
  });
});

async function resolve(href: string) {
  const instance = createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [href] }),
  });
  await instance.load();
  return instance;
}

describe("route-backed stack locations", () => {
  const layout = "/experiments/navigation/nested/app/accounts";
  const region = { layoutId: layout, pathname: layout };

  it("uses immediate matched screen identity and stores concrete search/hash", async () => {
    const href = layout + "/demo-01/trades/trade-01?view=orders#orders";
    const instance = await resolve(href);
    const { location, matches } = instance.state;
    const entry = resolvedStackEntry(location, matches, region);
    expect(entry?.href).toBe(href);
    expect(entry?.search).toEqual({ view: "orders" });
    expect(entry?.screen).toBe(
      JSON.stringify([layout + "/$accountId/trades/$tradeId", layout + "/demo-01/trades/trade-01"]),
    );
    if (!entry) throw new Error("Expected a successful stack entry");
    expect(validStackEntry(instance, region, entry)).toBe(true);
    expect(validStackEntry(instance, { ...region, pathname: "/other" }, entry)).toBe(false);
    expect(validStackEntry(instance, region, { ...entry, href: "//example.test" })).toBe(false);
    expect(
      resolvedStackEntry({ ...location, maskedLocation: location }, matches, region),
    ).toBeUndefined();
  });

  it("does not remember failed or unrelated matches", async () => {
    const failed = await resolve(layout + "/unavailable");
    expect(resolvedStackEntry(failed.state.location, failed.state.matches, region)).toBeUndefined();
    const unrelated = await resolve("/experiments/navigation/nested/app/strategies");
    expect(
      resolvedStackEntry(unrelated.state.location, unrelated.state.matches, region),
    ).toBeUndefined();
  });
});
