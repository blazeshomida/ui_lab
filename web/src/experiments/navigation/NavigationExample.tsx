import { Link, Outlet } from "@tanstack/react-router";
import { Activity, Layers, Wallet } from "lucide-react";

import { Stack } from "./Stack";
import { Tabs } from "./Tabs";
import "./navigation.css";

export function NavigationLab() {
  return (
    <div className="nav-lab">
      <header className="nav-lab-header">
        <Link to="/">UI Lab</Link>
        <Link to="/experiments/navigation">Navigation experiments</Link>
      </header>
      <Outlet />
    </div>
  );
}

export function NavigationIndex() {
  return (
    <main className="nav-page">
      <h1>Navigation</h1>
      <p>Explore route-owned presentation boundaries. All destinations use the browser URL.</p>
      <div className="nav-example-grid">
        <Link to="/experiments/navigation/stack">Standalone stack</Link>
        <Link to="/experiments/navigation/tabs">Standalone tabs</Link>
        <Link to="/experiments/navigation/tabs-stack">Stack within tabs</Link>
        <Link to="/experiments/navigation/stack-tabs">Tabs within stack</Link>
        <Link to="/experiments/navigation/nested">Combined navigators</Link>
        <Link to="/experiments/navigation/headless/overview">Custom headless composition</Link>
      </div>
    </main>
  );
}

export function StandaloneStack(): React.JSX.Element {
  return (
    <Stack
      from="/experiments/navigation/stack"
      screenOptions={{ title: "Default screen" }}
      screens={{ "/": { title: "Accounts" }, $accountId: { title: "Account details" } }}
    />
  );
}

export function StandaloneTabs(): React.JSX.Element {
  return <Tabs from="/experiments/navigation/tabs" screens={{ activity: { label: "Activity" } }} />;
}

export function HeadlessLayout(): React.JSX.Element {
  return (
    <Stack.Root screenOptions={{ headerShown: true }}>
      <div className="nav-headless">
        <Stack.Header className="nav-custom-header">
          <Stack.Title />
          <span>Custom layout</span>
        </Stack.Header>
        <Tabs.Root>
          <Tabs.List className="nav-custom-list" aria-label="Workspace navigation">
            <Tabs.Trigger screen="overview" to="/experiments/navigation/headless/overview">
              <Layers size={18} />
              Overview
            </Tabs.Trigger>
            <Tabs.Trigger screen="_reports" to="/experiments/navigation/headless/reports">
              <Activity size={18} />
              Reports
            </Tabs.Trigger>
            <Tabs.Trigger
              screen="$accountId"
              to="/experiments/navigation/headless/$accountId"
              params={{ accountId: "demo-01" }}
              search={{ view: "activity" }}
              hash="activity"
            >
              <Wallet size={18} />
              Account
            </Tabs.Trigger>
          </Tabs.List>
          <Tabs.Outlet />
        </Tabs.Root>
      </div>
    </Stack.Root>
  );
}

interface DemoPageProps {
  title: string;
  description: string;
  children?: React.ReactNode;
}

export function DemoPage({ title, description, children }: DemoPageProps) {
  return (
    <main className="nav-page">
      <h1>{title}</h1>
      <p>{description}</p>
      {children}
    </main>
  );
}

export function StackAccounts() {
  return (
    <DemoPage
      title="Accounts"
      description="Local fixtures. Open a detail screen and use the section Back link or browser history."
    >
      <div className="nav-example-grid">
        <Link to="/experiments/navigation/stack/$accountId" params={{ accountId: "demo-01" }}>
          Demo account 01
        </Link>
        <Link to="/experiments/navigation/stack/$accountId" params={{ accountId: "demo-02" }}>
          Demo account 02
        </Link>
      </div>
    </DemoPage>
  );
}

export function TabsStackHome() {
  return <DemoPage title="Home" description="The Accounts tab contains its own stack." />;
}

export function TabsStackAccounts() {
  return (
    <DemoPage
      title="Accounts"
      description="Open a nested stack screen without replacing the tab bar."
    >
      <Link
        className="nav-action"
        to="/experiments/navigation/tabs-stack/accounts/$accountId"
        params={{ accountId: "demo-01" }}
      >
        Open demo account
      </Link>
    </DemoPage>
  );
}

export function StackTabsHome() {
  return (
    <DemoPage title="Workspace" description="The workspace is a screen of this stack.">
      <Link className="nav-action" to="/experiments/navigation/stack-tabs/workspace">
        Open workspace
      </Link>
      <Link className="nav-action" to="/experiments/navigation/stack-tabs/edit">
        Edit workspace
      </Link>
    </DemoPage>
  );
}

export function StackTabsWorkspace() {
  return (
    <DemoPage
      title="Overview"
      description="The parent stack header remains outside this tab boundary."
    >
      <Link className="nav-action" to="/experiments/navigation/stack-tabs/edit">
        Open sibling screen
      </Link>
    </DemoPage>
  );
}

export function NestedHome() {
  return (
    <DemoPage
      title="Trading workspace"
      description="A root stack can replace the entire application tab interface."
    >
      <Link className="nav-action" to="/experiments/navigation/nested/app">
        Open application
      </Link>
    </DemoPage>
  );
}

export function NestedAccounts() {
  return (
    <DemoPage
      title="Accounts"
      description="Two local account fixtures, with independent route identities."
    >
      <div className="nav-example-grid">
        <Link
          to="/experiments/navigation/nested/app/accounts/$accountId"
          params={{ accountId: "demo-01" }}
        >
          Evaluation 01
        </Link>
        <Link
          to="/experiments/navigation/nested/app/accounts/$accountId"
          params={{ accountId: "demo-02" }}
        >
          Evaluation 02
        </Link>
      </div>
    </DemoPage>
  );
}

export function NestedStrategies() {
  return (
    <DemoPage
      title="Strategies"
      description="This tab has a separate stack boundary, not an independent history yet."
    >
      <Link
        className="nav-action"
        to="/experiments/navigation/nested/app/strategies/$strategyId"
        params={{ strategyId: "opening-range" }}
      >
        Opening range
      </Link>
    </DemoPage>
  );
}
