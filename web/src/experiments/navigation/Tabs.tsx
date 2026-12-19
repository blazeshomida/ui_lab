import type { LayoutId, Screen, ScreenConfiguration, TabOptions } from "./screens";
import type { ComponentProps, ReactNode } from "react";

import { createLink, Outlet } from "@tanstack/react-router";
import { createContext, useContext, useMemo } from "react";

import { resolveTabOptions } from "./screens";
import { useNavigator, validateOverrides } from "./useNavigator";

interface TabScreen extends Screen {
  options: ReturnType<typeof resolveTabOptions>;
}

interface TabsContextValue {
  screens: TabScreen[];
  activeId: string | undefined;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const value = useContext(TabsContext);
  if (!value) throw new Error("Tabs part must be within Tabs.Root");
  return value;
}

type TabsProps<TId extends LayoutId> = ScreenConfiguration<TId, TabOptions>;
type RootProps<TId extends LayoutId> = TabsProps<TId> & { children: ReactNode };

function TabsRoot<TId extends LayoutId>({
  children,
  from,
  screenOptions,
  screens,
}: RootProps<TId>) {
  const scope = useNavigator(from);
  validateOverrides(scope.screens, screens);
  const overrides: Readonly<Record<string, TabOptions | undefined>> | undefined = screens;
  const activeId = scope.active?.id;
  const value = useMemo(
    () => ({
      screens: scope.screens.map((screen) => ({
        ...screen,
        options: resolveTabOptions(screen, screenOptions, overrides?.[screen.name]),
      })),
      activeId,
    }),
    [scope.screens, screenOptions, overrides, activeId],
  );
  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
}

interface TabAnchorProps extends ComponentProps<"a"> {
  screen: string;
  disabled?: boolean;
}

function TabAnchor({ screen, disabled, ...props }: TabAnchorProps) {
  const scope = useTabs();
  const target = scope.screens.find((item) => item.name === screen);
  if (!target) throw new Error(`Unknown immediate tab "${screen}"`);
  if (target.options.hidden) return null;
  const active = scope.activeId === target.id;
  const isDisabled = disabled || target.options.disabled;
  const status = active ? "active" : "inactive";
  if (isDisabled) {
    return (
      <span
        className={props.className}
        aria-disabled="true"
        aria-current={active ? "location" : undefined}
        data-status={status}
      >
        {props.children}
        <span className="sr-only"> (unavailable)</span>
      </span>
    );
  }
  // TanStack's anchor handles href, modifiers, blockers, and history.
  // Use scope membership for active state instead of fuzzy URL matching.
  return (
    <a {...props} aria-current={active ? "location" : undefined} data-status={status}>
      {props.children}
    </a>
  );
}

const TabTrigger = createLink(TabAnchor);

function TabsList({ "aria-label": label = "Section navigation", ...props }: ComponentProps<"nav">) {
  return <nav aria-label={label} {...props} />;
}

function DiscoveredTabs() {
  const { screens } = useTabs();
  return (
    <TabsList className="nav-tabs-list">
      {screens.map(({ id, name, destination, options }) => {
        if (!destination || options.hidden) return null;
        const Icon = options.icon;
        return (
          <TabTrigger
            key={id}
            screen={name}
            to={destination}
            disabled={options.disabled}
            className="nav-tab"
          >
            {Icon && <Icon size={20} aria-hidden="true" />}
            <span>{options.label}</span>
          </TabTrigger>
        );
      })}
    </TabsList>
  );
}

export function Tabs<TId extends LayoutId>(props: TabsProps<TId>) {
  return (
    <TabsRoot {...props}>
      <div className="nav-tabs">
        <div className="nav-tabs-content">
          <Outlet />
        </div>
        <DiscoveredTabs />
      </div>
    </TabsRoot>
  );
}

Tabs.Root = TabsRoot;
Tabs.List = TabsList;
Tabs.Trigger = TabTrigger;
Tabs.Outlet = Outlet;
