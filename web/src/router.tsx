import {
  Link,
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  notFound,
  lazyRouteComponent,
} from "@tanstack/react-router";
import { Activity, ChartNoAxesCombined, Layers, Settings, Wallet } from "lucide-react";

import { App } from "@/App";
import { Counter } from "@/experiments/counter/Counter";
import {
  MobileCustomizeTabsPage,
  MobileDemoPage,
  MobileNotificationsPage,
} from "@/experiments/mobile-navigation/DemoPage";
import {
  DemoPage,
  DraftAccount,
  HeadlessLayout,
  NavigationIndex,
  NavigationLab,
  NestedAccounts,
  NestedHome,
  NestedStrategies,
  StackAccounts,
  StackTabsHome,
  StackTabsWorkspace,
  StandaloneStack,
  StandaloneTabs,
  TabsStackAccounts,
  TabsStackHome,
} from "@/experiments/navigation/NavigationExample";
import {
  ComposeScreen,
  FeedItem,
  FeedList,
  LayoutScreen,
  LifecycleScreen,
  ScreenShell,
  ScreenStack,
  ScreenTabs,
  SlowScreen,
} from "@/experiments/navigation/ScreenExample";
import { screenRestorationKey } from "@/experiments/navigation/screenLifecycle";
import { Stack } from "@/experiments/navigation/Stack";
import { Tabs } from "@/experiments/navigation/Tabs";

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

const mobileNavigationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "experiments/mobile-navigation",
  component: lazyRouteComponent(
    () => import("@/experiments/mobile-navigation/MobileNavigation"),
    "MobileNavigation",
  ),
});
const mobileInbox = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "/",
  component: () => <MobileDemoPage id="inbox" />,
});
const mobileReviews = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "reviews",
  component: () => <MobileDemoPage id="reviews" />,
});
const mobileMyIssues = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "my-issues",
  component: () => <MobileDemoPage id="my-issues" />,
});
const mobileFavorites = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "favorites",
  component: () => <MobileDemoPage id="favorites" />,
});
const mobileDrafts = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "drafts",
  component: () => <MobileDemoPage id="drafts" />,
});
const mobileWorkspace = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "workspace",
  component: () => <MobileDemoPage id="workspace" />,
});
const mobileTeams = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "teams",
  component: () => <MobileDemoPage id="teams" />,
});
const mobileSettings = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "settings",
  component: () => <MobileDemoPage id="settings" />,
});
const mobileSettingsTabs = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "settings/tabs",
  component: MobileCustomizeTabsPage,
});
const mobileSettingsNotifications = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "settings/notifications",
  component: MobileNotificationsPage,
});
const mobileSearch = createRoute({
  getParentRoute: () => mobileNavigationRoute,
  path: "search",
  component: () => <MobileDemoPage id="search" />,
});

const navigationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "experiments/navigation",
  component: NavigationLab,
});
const navigationIndex = createRoute({
  getParentRoute: () => navigationRoute,
  path: "/",
  component: NavigationIndex,
});

const stackRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "stack",
  component: StandaloneStack,
});
const stackIndex = createRoute({
  getParentRoute: () => stackRoute,
  path: "/",
  component: StackAccounts,
  staticData: { navigation: { title: "Account list" } },
});
const stackDetail = createRoute({
  getParentRoute: () => stackRoute,
  path: "$accountId",
  staticData: { navigation: { title: "Account detail metadata" } },
  component: function AccountDetail(): React.JSX.Element {
    const { accountId } = stackDetail.useParams();
    return (
      <DemoPage
        title={accountId}
        description="Parameterized stack detail. A direct entry still has a deterministic overview link."
      />
    );
  },
});

const historyRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "stack-history",
  component: () => <Stack backBehavior="history" />,
});
const historyIndex = createRoute({
  getParentRoute: () => historyRoute,
  path: "/",
  staticData: { navigation: { title: "Accounts" } },
  component: () => (
    <DemoPage
      title="Stack history"
      description="Open a detail, push another entry, replace it, or reset the local trail. Browser Back remains independent."
    >
      <Link
        className="nav-action"
        to="/experiments/navigation/stack-history/$accountId"
        params={{ accountId: "demo-01" }}
      >
        Open account 01
      </Link>
    </DemoPage>
  ),
});
const historyDetail = createRoute({
  getParentRoute: () => historyRoute,
  path: "$accountId",
  staticData: { navigation: { title: "Account details" } },
  component: function HistoryDetail(): React.JSX.Element {
    const { accountId } = historyDetail.useParams();
    return (
      <DemoPage
        title={accountId}
        description="Each logical entry belongs to this stack. The same concrete URL can be pushed explicitly more than once."
      >
        <div className="nav-example-grid">
          <Stack.Link
            action="push"
            to="/experiments/navigation/stack-history/$accountId"
            params={{ accountId: "demo-02" }}
          >
            Push account 02
          </Stack.Link>
          <Stack.Link
            action="push"
            to="/experiments/navigation/stack-history/$accountId"
            params={{ accountId }}
          >
            Push duplicate
          </Stack.Link>
          <Stack.Link
            action="replace"
            to="/experiments/navigation/stack-history/$accountId"
            params={{ accountId: "demo-03" }}
          >
            Replace with account 03
          </Stack.Link>
          <Stack.Link action="reset" to="/experiments/navigation/stack-history">
            Reset to overview
          </Stack.Link>
          <Stack.Back count={2}>Back two entries</Stack.Back>
          <Stack.PopToRoot>Pop to stack start</Stack.PopToRoot>
        </div>
      </DemoPage>
    );
  },
});

const tabsRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "tabs",
  component: StandaloneTabs,
});
const tabsIndex = createRoute({
  getParentRoute: () => tabsRoute,
  path: "/",
  staticData: { navigation: { title: "Overview", tab: { icon: Layers } } },
  component: () => (
    <DemoPage
      title="Overview"
      description="The same tab links become a bottom bar on narrow screens and a sidebar on wider screens."
    />
  ),
});
const tabsActivity = createRoute({
  getParentRoute: () => tabsRoute,
  path: "activity",
  staticData: { navigation: { title: "Recent activity", tab: { icon: Activity } } },
  component: () => (
    <DemoPage
      title="Activity"
      description="Use browser back and forward to move between destinations."
    />
  ),
});
const tabsDisabled = createRoute({
  getParentRoute: () => tabsRoute,
  path: "settings",
  staticData: { navigation: { title: "Settings", tab: { disabled: true, icon: Settings } } },
  component: () => (
    <DemoPage title="Settings" description="A disabled trigger does not block direct navigation." />
  ),
});
const tabsHidden = createRoute({
  getParentRoute: () => tabsRoute,
  path: "hidden",
  staticData: { navigation: { title: "Hidden", tab: { hidden: true } } },
  component: () => (
    <DemoPage
      title="Hidden destination"
      description="This route remains available by URL but is not rendered in the tab bar."
    />
  ),
});
const tabsDynamic = createRoute({
  getParentRoute: () => tabsRoute,
  path: "$itemId",
  component: function DynamicTab(): React.JSX.Element {
    const { itemId } = tabsDynamic.useParams();
    return (
      <DemoPage
        title={itemId}
        description="Dynamic routes are not automatically offered as tabs."
      />
    );
  },
});

const tabsStackRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "tabs-stack",
  component: () => <Tabs />,
});
const tabsStackIndex = createRoute({
  getParentRoute: () => tabsStackRoute,
  path: "/",
  component: TabsStackHome,
  staticData: { navigation: { title: "Home", tab: { icon: Layers } } },
});
const tabsStackAccounts = createRoute({
  getParentRoute: () => tabsStackRoute,
  path: "accounts",
  component: () => <Stack />,
  staticData: { navigation: { title: "Accounts", tab: { icon: Wallet } } },
});
const tabsStackAccountsIndex = createRoute({
  getParentRoute: () => tabsStackAccounts,
  path: "/",
  component: TabsStackAccounts,
  staticData: { navigation: { title: "Accounts" } },
});
const tabsStackDetail = createRoute({
  getParentRoute: () => tabsStackAccounts,
  path: "$accountId",
  staticData: { navigation: { title: "Account details" } },
  component: function TabsStackDetail(): React.JSX.Element {
    const { accountId } = tabsStackDetail.useParams();
    return (
      <DemoPage
        title={accountId}
        description="The accounts tab remains active on this descendant route."
      />
    );
  },
});

const stackTabsRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "stack-tabs",
  component: () => <Stack />,
});
const stackTabsIndex = createRoute({
  getParentRoute: () => stackTabsRoute,
  path: "/",
  component: StackTabsHome,
  staticData: { navigation: { title: "Workspace" } },
});
const stackTabsWorkspace = createRoute({
  getParentRoute: () => stackTabsRoute,
  path: "workspace",
  component: () => <Tabs />,
  staticData: { navigation: { title: "Workspace tabs" } },
});
const stackTabsWorkspaceIndex = createRoute({
  getParentRoute: () => stackTabsWorkspace,
  path: "/",
  component: StackTabsWorkspace,
  staticData: { navigation: { title: "Overview", tab: { icon: Layers } } },
});
const stackTabsActivity = createRoute({
  getParentRoute: () => stackTabsWorkspace,
  path: "activity",
  staticData: { navigation: { title: "Activity", tab: { icon: Activity } } },
  component: () => (
    <DemoPage title="Activity" description="A deeper tab does not change the root stack header." />
  ),
});
const stackTabsEdit = createRoute({
  getParentRoute: () => stackTabsRoute,
  path: "edit",
  staticData: { navigation: { title: "Edit workspace" } },
  component: () => (
    <DemoPage
      title="Edit workspace"
      description="The tab navigator has been replaced by a sibling route."
    />
  ),
});

const nestedRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "nested",
  component: () => <Stack backBehavior="history" />,
});
const nestedIndex = createRoute({
  getParentRoute: () => nestedRoute,
  path: "/",
  component: NestedHome,
});
const nestedApp = createRoute({
  getParentRoute: () => nestedRoute,
  path: "app",
  component: () => (
    <Tabs switchBehavior="restore" reselectBehavior="pop-to-root-or-scroll-to-top" />
  ),
  staticData: { navigation: { stack: { headerShown: false } } },
});
const nestedAppIndex = createRoute({
  getParentRoute: () => nestedApp,
  path: "/",
  component: () => (
    <DemoPage
      title="Summary"
      description="Select Accounts or Strategies to enter a nested stack."
    />
  ),
  staticData: { navigation: { title: "Summary", tab: { icon: ChartNoAxesCombined } } },
});
const nestedAccounts = createRoute({
  getParentRoute: () => nestedApp,
  path: "accounts",
  component: () => <Stack backBehavior="history" />,
  staticData: { navigation: { title: "Accounts", tab: { icon: Wallet } } },
});
const nestedAccountsIndex = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "/",
  component: NestedAccounts,
  staticData: { navigation: { title: "Accounts" } },
});
const nestedAccountDetail = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "$accountId",
  staticData: { navigation: { title: "Account details" } },
  component: function NestedDetail(): React.JSX.Element {
    const { accountId } = nestedAccountDetail.useParams();
    return (
      <DemoPage
        title={accountId}
        description="Inspect a trade or replace all tabs with a root-stack screen."
      >
        <Link
          className="nav-action"
          to="/experiments/navigation/nested/app/accounts/$accountId/trades/$tradeId"
          params={{ accountId, tradeId: "trade-01" }}
          search={{ view: "fills" }}
          hash="fills"
        >
          Trade details
        </Link>
        <Link
          className="nav-action"
          to="/experiments/navigation/nested/edit/$accountId"
          params={{ accountId }}
        >
          Edit account
        </Link>
        <Link className="nav-action" to="/experiments/navigation/nested/chart">
          Fullscreen chart
        </Link>
      </DemoPage>
    );
  },
});
const nestedTrade = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "$accountId/trades/$tradeId",
  validateSearch: (search: Record<string, unknown>): { view: "fills" | "orders" } => ({
    view: search["view"] === "orders" ? "orders" : "fills",
  }),
  staticData: { navigation: { title: "Trade details" } },
  component: function TradeDetail(): React.JSX.Element {
    const { accountId, tradeId } = nestedTrade.useParams();
    const { view } = nestedTrade.useSearch();
    return (
      <DemoPage title={tradeId} description={`Trade from ${accountId}. Selected view: ${view}.`}>
        <Link
          className="nav-action"
          to="/experiments/navigation/nested/app/accounts/$accountId"
          params={{ accountId }}
        >
          Account details
        </Link>
        <Link
          className="nav-action"
          to="/experiments/navigation/nested/app/accounts/$accountId/trades/$tradeId"
          params={{ accountId, tradeId }}
          search={{ view: "orders" }}
          hash="orders"
        >
          Orders
        </Link>
        <div id="fills">Trade fills</div>
        <div id="orders">Trade orders</div>
      </DemoPage>
    );
  },
});
const nestedLegacy = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "legacy",
  beforeLoad: () => {
    throw redirect({
      to: "/experiments/navigation/nested/app/accounts/$accountId/trades/$tradeId",
      params: { accountId: "demo-02", tradeId: "trade-01" },
      search: { view: "orders" },
      hash: "orders",
      replace: true,
    });
  },
});
const nestedMoved = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "moved",
  beforeLoad: () => {
    throw redirect({
      to: "/experiments/navigation/nested/app/strategies/$strategyId",
      params: { strategyId: "opening-range" },
      replace: true,
    });
  },
});
const nestedUnavailable = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "unavailable",
  loader: () => {
    throw notFound();
  },
  notFoundComponent: () => (
    <DemoPage
      title="Unavailable account"
      description="A route that failed to load must not become the remembered location."
    />
  ),
});
const nestedSlow = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "slow",
  loader: async ({ abortController }) => {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1200);
      abortController.signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    });
  },
  component: () => (
    <DemoPage title="Slow account" description="This local loader resolves after a delay." />
  ),
});
const nestedDraft = createRoute({
  getParentRoute: () => nestedAccounts,
  path: "draft",
  component: DraftAccount,
});

const nestedStrategies = createRoute({
  getParentRoute: () => nestedApp,
  path: "strategies",
  component: () => <Stack backBehavior="history" />,
  staticData: { navigation: { title: "Strategies", tab: { icon: Layers } } },
});
const nestedStrategiesIndex = createRoute({
  getParentRoute: () => nestedStrategies,
  path: "/",
  component: NestedStrategies,
  staticData: { navigation: { title: "Strategies" } },
});
const nestedStrategyDetail = createRoute({
  getParentRoute: () => nestedStrategies,
  path: "$strategyId",
  staticData: { navigation: { title: "Strategy details" } },
  component: function StrategyDetail(): React.JSX.Element {
    const { strategyId } = nestedStrategyDetail.useParams();
    return (
      <DemoPage
        title={strategyId}
        description="Switch away and return to restore this strategy detail."
      />
    );
  },
});
const nestedSettings = createRoute({
  getParentRoute: () => nestedApp,
  path: "settings",
  staticData: { navigation: { title: "Settings", tab: { icon: Settings } } },
  component: () => <DemoPage title="Settings" description="A tab without a nested stack." />,
});
const nestedEdit = createRoute({
  getParentRoute: () => nestedRoute,
  path: "edit/$accountId",
  staticData: { navigation: { title: "Edit account" } },
  component: function EditAccount(): React.JSX.Element {
    const { accountId } = nestedEdit.useParams();
    return (
      <DemoPage
        title={`Edit ${accountId}`}
        description="A sibling of the application tabs. Browser Back returns to the previous URL."
      />
    );
  },
});
const nestedChart = createRoute({
  getParentRoute: () => nestedRoute,
  path: "chart",
  staticData: { navigation: { title: "Fullscreen chart" } },
  component: () => (
    <DemoPage
      title="Chart screen"
      description="A placeholder for a future fullscreen presentation, outside the tabs."
    />
  ),
});

const headlessRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "headless",
  component: HeadlessLayout,
});
const headlessIndex = createRoute({
  getParentRoute: () => headlessRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/experiments/navigation/headless/overview", replace: true });
  },
  staticData: { navigation: { tab: { hidden: true } } },
});
const headlessOverview = createRoute({
  getParentRoute: () => headlessRoute,
  path: "overview",
  staticData: { navigation: { title: "Overview" } },
  component: () => (
    <DemoPage
      title="Overview"
      description="Custom header and pill navigation using headless primitives."
    />
  ),
});
const headlessReportsGroup = createRoute({
  getParentRoute: () => headlessRoute,
  id: "_reports",
  component: Outlet,
  staticData: { navigation: { title: "Reports" } },
});
const headlessReports = createRoute({
  getParentRoute: () => headlessReportsGroup,
  path: "reports",
  component: () => (
    <DemoPage
      title="Reports"
      description="A pathless route is the direct screen; the URL points to its child."
    />
  ),
});
const headlessAccount = createRoute({
  getParentRoute: () => headlessRoute,
  path: "$accountId",
  validateSearch: (search: Record<string, unknown>): { view: "summary" | "activity" } => ({
    view: search["view"] === "activity" ? "activity" : "summary",
  }),
  staticData: { navigation: { title: "Account" } },
  component: function HeadlessAccount(): React.JSX.Element {
    const { accountId } = headlessAccount.useParams();
    const { view } = headlessAccount.useSearch();
    return (
      <DemoPage title={accountId} description={`Validated view: ${view}`}>
        <Link
          className="nav-action"
          to="/experiments/navigation/headless/$accountId"
          params={{ accountId: "demo-02" }}
          search={{ view: "summary" }}
          hash="summary"
        >
          Open account 02
        </Link>
        <div id="activity">Account activity</div>
        <div id="summary">Account summary</div>
      </DemoPage>
    );
  },
});

const screensRoute = createRoute({
  getParentRoute: () => navigationRoute,
  path: "screens",
  component: ScreenShell,
});
const screensIndex = createRoute({
  getParentRoute: () => screensRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/experiments/navigation/screens/app/feed", replace: true });
  },
});
const screensApp = createRoute({
  getParentRoute: () => screensRoute,
  path: "app",
  component: ScreenTabs,
  staticData: { navigation: { title: "Workspace" } },
});
const screensAppIndex = createRoute({
  getParentRoute: () => screensApp,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/experiments/navigation/screens/app/feed", replace: true });
  },
  staticData: { navigation: { tab: { hidden: true } } },
});
const screensFeed = createRoute({
  getParentRoute: () => screensApp,
  path: "feed",
  component: ScreenStack,
  staticData: { navigation: { title: "Feed" } },
});
const screensFeedIndex = createRoute({
  getParentRoute: () => screensFeed,
  path: "/",
  component: FeedList,
  staticData: { navigation: { title: "Feed" } },
});
const screensFeedItem = createRoute({
  getParentRoute: () => screensFeed,
  path: "$itemId",
  // A different post is a different screen: remount instead of reusing local state.
  remountDeps: ({ params }) => params,
  component: FeedItem,
  staticData: { navigation: { title: "Post" } },
});
const screensActivity = createRoute({
  getParentRoute: () => screensApp,
  path: "activity",
  component: ScreenStack,
  staticData: { navigation: { title: "Lifecycle" } },
});
const screensActivityIndex = createRoute({
  getParentRoute: () => screensActivity,
  path: "/",
  component: LifecycleScreen,
  staticData: { navigation: { title: "Lifecycle" } },
});
const screensActivitySlow = createRoute({
  getParentRoute: () => screensActivity,
  path: "slow",
  loader: async ({ abortController }) => {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1500);
      abortController.signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    });
  },
  component: SlowScreen,
  staticData: { navigation: { title: "Slow screen" } },
});
const screensSettings = createRoute({
  getParentRoute: () => screensApp,
  path: "settings",
  component: LayoutScreen,
  staticData: { navigation: { title: "Layout" } },
});
const screensCompose = createRoute({
  getParentRoute: () => screensRoute,
  path: "compose",
  component: ComposeScreen,
  staticData: { navigation: { title: "New post" } },
});

export const router = createRouter({
  // Restore window and element scroll per history entry. A logical stack pop
  // reuses the key of the entry it returns to (see screenLifecycle.ts).
  scrollRestoration: true,
  getScrollRestorationKey: screenRestorationKey,
  routeTree: rootRoute.addChildren([
    indexRoute,
    counterRoute,
    mobileNavigationRoute.addChildren([
      mobileInbox,
      mobileReviews,
      mobileMyIssues,
      mobileFavorites,
      mobileDrafts,
      mobileWorkspace,
      mobileTeams,
      mobileSettings,
      mobileSettingsTabs,
      mobileSettingsNotifications,
      mobileSearch,
    ]),
    navigationRoute.addChildren([
      navigationIndex,
      stackRoute.addChildren([stackIndex, stackDetail]),
      historyRoute.addChildren([historyIndex, historyDetail]),
      tabsRoute.addChildren([tabsIndex, tabsActivity, tabsDisabled, tabsHidden, tabsDynamic]),
      tabsStackRoute.addChildren([
        tabsStackIndex,
        tabsStackAccounts.addChildren([tabsStackAccountsIndex, tabsStackDetail]),
      ]),
      stackTabsRoute.addChildren([
        stackTabsIndex,
        stackTabsWorkspace.addChildren([stackTabsWorkspaceIndex, stackTabsActivity]),
        stackTabsEdit,
      ]),
      nestedRoute.addChildren([
        nestedIndex,
        nestedApp.addChildren([
          nestedAppIndex,
          nestedAccounts.addChildren([
            nestedAccountsIndex,
            nestedAccountDetail,
            nestedTrade,
            nestedLegacy,
            nestedMoved,
            nestedUnavailable,
            nestedSlow,
            nestedDraft,
          ]),
          nestedStrategies.addChildren([nestedStrategiesIndex, nestedStrategyDetail]),
          nestedSettings,
        ]),
        nestedEdit,
        nestedChart,
      ]),
      screensRoute.addChildren([
        screensIndex,
        screensApp.addChildren([
          screensAppIndex,
          screensFeed.addChildren([screensFeedIndex, screensFeedItem]),
          screensActivity.addChildren([screensActivityIndex, screensActivitySlow]),
          screensSettings,
        ]),
        screensCompose,
      ]),
      headlessRoute.addChildren([
        headlessIndex,
        headlessOverview,
        headlessReportsGroup.addChildren([headlessReports]),
        headlessAccount,
      ]),
    ]),
  ]),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
