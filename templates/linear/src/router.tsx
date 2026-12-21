import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";

import { routerBasepath } from "./app-path";
import { MobileNavigation } from "./nav/MobileNavigation";
import { CompletedPage, CustomizeTabsPage, ListPage, SearchPage, SettingsPage } from "./pages";

// The lab's mobile navigation is the app frame: each destination is a route under it.
const rootRoute = createRootRoute({ component: MobileNavigation });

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

const completedRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "completed",
  component: CompletedPage,
});

const searchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "search",
  component: SearchPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "settings",
  component: SettingsPage,
});

const settingsTabsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "settings/tabs",
  component: CustomizeTabsPage,
});

export const routeTree = rootRoute.addChildren([
  inboxRoute,
  todayRoute,
  completedRoute,
  searchRoute,
  settingsRoute,
  settingsTabsRoute,
]);

export const router = createRouter({ routeTree, basepath: routerBasepath });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
