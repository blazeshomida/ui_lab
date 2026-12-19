import { Outlet, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";

import { App } from "@/App";
import { Counter } from "@/experiments/counter/Counter";

const rootRoute = createRootRoute({ component: Outlet });
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: App,
});
const counterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/experiments/counter",
  component: Counter,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([indexRoute, counterRoute]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
