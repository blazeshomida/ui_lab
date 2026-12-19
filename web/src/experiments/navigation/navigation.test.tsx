import type { ScreenName } from "./screens";

import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vite-plus/test";

import { router } from "@/router";

import { discoverScreens, resolveStackOptions, resolveTabOptions } from "./screens";
import { Stack } from "./Stack";
import { Tabs } from "./Tabs";

const prefix = "/experiments/navigation";
function memoryRouter(path: string) {
  return createRouter({
    routeTree: router.routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}

async function markup(path: string) {
  const instance = memoryRouter(path);
  await instance.load();
  return renderToStaticMarkup(<RouterProvider router={instance} />);
}

describe("static navigation contracts", () => {
  it("infers only immediate names, including index and pathless routes", () => {
    expectTypeOf<ScreenName<"/experiments/navigation/stack">>().toEqualTypeOf<"/" | "$accountId">();
    expectTypeOf<ScreenName<"/experiments/navigation/headless">>().toEqualTypeOf<
      "/" | "overview" | "_reports" | "$accountId"
    >();
    expectTypeOf<ScreenName<"/experiments/navigation/nested/app">>().toEqualTypeOf<
      "/" | "accounts" | "strategies" | "settings"
    >();
    expectTypeOf(
      <Stack from="/experiments/navigation/stack" screens={{ $accountId: { title: "Details" } }} />,
    ).toBeObject();
    expectTypeOf(
      <Tabs
        from="/experiments/navigation/nested/app"
        // @ts-expect-error a descendant is not an immediate child of the tabs layout
        screens={{ "accounts/$accountId": { label: "Wrong" } }}
      />,
    ).toBeObject();
    // @ts-expect-error screen overrides must be tied to a layout
    expectTypeOf(<Stack screens={{ notAChild: { title: "Wrong" } }} />).toBeObject();
  });

  it("checks the navigation policy values", () => {
    expectTypeOf(<Tabs switchBehavior="restore" reselectBehavior="none" />).toBeObject();
    // @ts-expect-error only explicit supported switch policies are allowed
    expectTypeOf(<Tabs switchBehavior="retain" />).toBeObject();
    expectTypeOf(
      // @ts-expect-error only explicit supported reselection policies are allowed
      <Tabs.Root reselectBehavior="swipe">
        <Tabs.Outlet />
      </Tabs.Root>,
    ).toBeObject();
  });

  it("preserves typed stack action destinations", () => {
    expectTypeOf(
      <Stack.Link
        action="push"
        to="/experiments/navigation/stack-history/$accountId"
        params={{ accountId: "demo-01" }}
      />,
    ).toBeObject();
    expectTypeOf(
      // @ts-expect-error missing required account parameter
      <Stack.Link action="push" to="/experiments/navigation/stack-history/$accountId" />,
    ).toBeObject();
    // @ts-expect-error unknown route does not become valid through a stack action
    expectTypeOf(<Stack.Link action="reset" to="/missing" />).toBeObject();
    expectTypeOf(
      // @ts-expect-error action owns the history replacement option
      <Stack.Link action="push" to="/experiments/navigation/stack-history" replace />,
    ).toBeObject();
  });

  it("preserves TanStack link destination, params and search checking", () => {
    expectTypeOf(
      <Tabs.Trigger
        screen="$accountId"
        to="/experiments/navigation/headless/$accountId"
        params={{ accountId: "demo" }}
        search={{ view: "activity" }}
      />,
    ).toBeObject();
    // @ts-expect-error unknown destination
    expectTypeOf(<Tabs.Trigger screen="missing" to="/missing" />).toBeObject();
    expectTypeOf(
      // @ts-expect-error required path parameter is missing
      <Tabs.Trigger
        screen="$accountId"
        to="/experiments/navigation/headless/$accountId"
        search={{ view: "activity" }}
      />,
    ).toBeObject();
    expectTypeOf(
      <Tabs.Trigger
        screen="$accountId"
        to="/experiments/navigation/headless/$accountId"
        params={{ accountId: "demo" }}
        // @ts-expect-error invalid search value
        search={{ view: 42 }}
      />,
    ).toBeObject();
  });

  it("discovers static destinations but does not invent parameters or pathless destinations", () => {
    const tabs = discoverScreens(router.routesById["/experiments/navigation/tabs"]);
    expect(tabs.map((screen) => [screen.name, screen.destination])).toEqual([
      ["/", prefix + "/tabs"],
      ["activity", prefix + "/tabs/activity"],
      ["settings", prefix + "/tabs/settings"],
      ["hidden", prefix + "/tabs/hidden"],
      ["$itemId", undefined],
    ]);
    const headless = discoverScreens(router.routesById["/experiments/navigation/headless"]);
    expect(headless.find((screen) => screen.name === "_reports")?.destination).toBeUndefined();
    expect(headless.find((screen) => screen.name === "$accountId")?.destination).toBeUndefined();
  });

  it("resolves overrides in the documented precedence", () => {
    const route = discoverScreens(router.routesById["/experiments/navigation/stack"])[1];
    if (!route) throw new Error("Expected stack detail fixture");
    expect(
      resolveStackOptions(
        route,
        { title: "Global", backButtonShown: false },
        { title: "Explicit" },
      ),
    ).toEqual({
      title: "Explicit",
      headerShown: true,
      backButtonShown: false,
    });
    expect(resolveStackOptions(route, { title: "Global" }, undefined).title).toBe(
      "Account detail metadata",
    );
    const tab = discoverScreens(router.routesById["/experiments/navigation/tabs"])[1];
    if (!tab) throw new Error("Expected tab fixture");
    expect(resolveTabOptions(tab, { label: "Global" }, { label: "Explicit" }).label).toBe(
      "Explicit",
    );
    expect(resolveTabOptions(tab, { label: "Global" }, undefined).label).toBe("Recent activity");
  });
});

describe("actual route presentation", () => {
  it("renders the stack's metadata override and an overview link on direct entry", async () => {
    const html = await markup(prefix + "/stack/demo-02");
    expect(html).toContain("Account details");
    expect(html).toContain("demo-02");
    expect(html).toContain('href="/experiments/navigation/stack"');
    expect(html).toContain('aria-label="Back to section overview"');
  });

  it("scopes active tabs to the direct matched child on a nested deep link", async () => {
    const html = await markup(prefix + "/nested/app/accounts/demo-01/trades/trade-01?view=fills");
    expect(html).toContain("Trade details");
    expect(html).toContain("trade-01");
    expect(html).toMatch(
      /href="\/experiments\/navigation\/nested\/app\/accounts"[^>]*aria-current="location"/,
    );
    expect(html).not.toContain("Summary</h2>");
  });

  it("replaces the tab navigator when entering a root stack sibling", async () => {
    const html = await markup(prefix + "/nested/edit/demo-01");
    expect(html).toContain("Edit demo-01");
    expect(html).not.toContain('aria-label="Section navigation"');
  });

  it("keeps hidden and disabled destinations distinct", async () => {
    const html = await markup(prefix + "/tabs/hidden");
    expect(html).toContain("Hidden destination");
    expect(html).not.toContain('href="/experiments/navigation/tabs/hidden"');
    expect(html).not.toContain('href="/experiments/navigation/tabs/settings"');
    expect(html).toMatch(/<span[^>]*aria-disabled="true"/);
    const disabled = await markup(prefix + "/tabs/settings");
    expect(disabled).toContain("A disabled trigger does not block direct navigation.");
  });

  it("activates a pathless immediate child from its descendant URL", async () => {
    const html = await markup(prefix + "/headless/reports");
    expect(html).toContain("A pathless route is the direct screen");
    expect(html).toMatch(
      /href="\/experiments\/navigation\/headless\/reports"[^>]*aria-current="location"/,
    );
  });
});
