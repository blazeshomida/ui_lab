import type { RouteById, RegisteredRouter, RouteIds } from "@tanstack/react-router";
import type { ComponentProps } from "react";

import {
  createLink,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  useChildMatches,
  useMatch,
} from "@tanstack/react-router";
import { describe, expect, it, expectTypeOf } from "vite-plus/test";

import { discoverScreens } from "./screens";

const root = createRootRoute();
const layout = createRoute({ getParentRoute: () => root, path: "layout" });
const index = createRoute({ getParentRoute: () => layout, path: "/" });
const pathless = createRoute({ getParentRoute: () => layout, id: "_group" });
const detail = createRoute({ getParentRoute: () => pathless, path: "$id" });
const search = createRoute({
  getParentRoute: () => layout,
  path: "search",
  validateSearch: (value: Record<string, unknown>) => ({
    q: typeof value["q"] === "string" ? value["q"] : "",
  }),
});
const noIndex = createRoute({ getParentRoute: () => layout, path: "no-index" });
const noIndexChild = createRoute({ getParentRoute: () => noIndex, path: "child" });
const dynamicParent = createRoute({ getParentRoute: () => layout, path: "item/$id" });
const dynamicIndex = createRoute({ getParentRoute: () => dynamicParent, path: "/" });
const tree = root.addChildren([
  layout.addChildren([
    index,
    pathless.addChildren([detail]),
    search,
    noIndex.addChildren([noIndexChild]),
    dynamicParent.addChildren([dynamicIndex]),
  ]),
]);
type Children = NonNullable<
  RouteById<typeof tree, "/layout">["types"]["children"]
>[number]["types"]["id"];

const CustomLink = createLink(function Anchor(props: ComponentProps<"a">) {
  return <a {...props}>{props.children}</a>;
});

describe("installed router feasibility", () => {
  it("has direct children typed separately from descendants", () => {
    expectTypeOf<Children>().toEqualTypeOf<
      "/layout/" | "/layout/_group" | "/layout/search" | "/layout/no-index" | "/layout/item/$id"
    >();
    const router = createRouter({
      routeTree: tree,
      history: createMemoryHistory({ initialEntries: ["/layout/abc"] }),
    });
    expect(router.routesById["/layout"].children?.map((child) => child.id)).toEqual([
      "/layout/",
      "/layout/_group",
      "/layout/search",
      "/layout/no-index",
      "/layout/item/$id",
    ]);
    expect(router.matchRoutes("/layout/abc").map((match) => match.routeId)).toEqual([
      "__root__",
      "/layout",
      "/layout/_group",
      "/layout/_group/$id",
    ]);
    expect(router.routesById["/layout/_group"].path).toBeUndefined();
  });
  it("only discovers safely constructible static roots", () => {
    const router = createRouter({ routeTree: tree });
    expect(
      discoverScreens(router.routesById["/layout"]).map((screen) => [
        screen.name,
        screen.destination,
      ]),
    ).toEqual([
      ["/", "/layout"],
      ["_group", undefined],
      ["search", undefined],
      ["no-index", undefined],
      ["item/$id", undefined],
    ]);
  });
  it("exports typed anchor and nearest-match APIs", () => {
    expectTypeOf<Parameters<typeof useMatch>[0]>().toBeObject();
    expectTypeOf(useChildMatches).toBeFunction();
    const dynamic: string = "/layout";
    // Runtime discovery uses a broad string only after checking route metadata.
    expectTypeOf(<CustomLink to={dynamic} />).toBeObject();
    expectTypeOf<RouteIds<RegisteredRouter["routeTree"]>>().toExtend<string>();
  });
});
