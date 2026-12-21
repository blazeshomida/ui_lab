import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";

import { routerBasepath } from "./app-path";
import { Layout } from "./Layout";
import { ListPage } from "./ListPage";

const rootRoute = createRootRoute({ component: Layout });

const inboxRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => <ListPage list="inbox" />,
});

const todayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "today",
  component: () => <ListPage list="today" />,
});

export const routeTree = rootRoute.addChildren([inboxRoute, todayRoute]);

export const router = createRouter({ routeTree, basepath: routerBasepath });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
