import type { LayoutId, Screen, ScreenConfiguration, TabOptions } from "./screens";
import type { TabRegion, TabMemory } from "./tabLocationMemory";
import type { TabSwitchBehavior, TabReselectBehavior } from "./tabPolicies";
import type { AnyRouter, RegisteredRouter, LinkComponentProps } from "@tanstack/react-router";
import type { ComponentProps, ReactNode, MouseEvent } from "react";

import { createLink, Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { createContext, useContext, useMemo } from "react";

import { resolveTabOptions } from "./screens";
import { useTabLocationMemory, validRememberedLocation } from "./tabLocationMemory";
import { reselectAction } from "./tabPolicies";
import { useNavigator, validateOverrides } from "./useNavigator";

interface TabScreen extends Screen {
  options: ReturnType<typeof resolveTabOptions>;
}

interface TabsContextValue {
  screens: TabScreen[];
  activeId: string | undefined;
  region: TabRegion;
  memory: TabMemory;
  currentHref: string | undefined;
  switchBehavior: TabSwitchBehavior;
  reselectBehavior: TabReselectBehavior;
  scrollToTop: () => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabs() {
  const value = useContext(TabsContext);
  if (!value) throw new Error("Tabs part must be within Tabs.Root");
  return value;
}

interface TabsPolicyOptions {
  switchBehavior?: TabSwitchBehavior;
  reselectBehavior?: TabReselectBehavior;
  onScrollToTop?: () => void;
}

type TabsProps<TId extends LayoutId> = ScreenConfiguration<TId, TabOptions> & TabsPolicyOptions;

function scrollDocumentToTop() {
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}
type RootProps<TId extends LayoutId> = TabsProps<TId> & { children: ReactNode };

function TabsRoot<TId extends LayoutId>({
  children,
  from,
  screenOptions,
  screens,
  switchBehavior = "reset",
  reselectBehavior = "pop-to-root-or-scroll-to-top",
  onScrollToTop = scrollDocumentToTop,
}: RootProps<TId>) {
  const scope = useNavigator(from);
  validateOverrides(scope.screens, screens);
  const overrides: Readonly<Record<string, TabOptions | undefined>> | undefined = screens;
  const activeId = scope.active?.id;
  const router = useRouter();
  const { layoutId, pathname } = scope;
  const region = useMemo(() => ({ layoutId, pathname }), [layoutId, pathname]);
  const memory = useTabLocationMemory(router, region);
  const currentHref = useRouterState({
    select: (state) =>
      state.status === "idle" &&
      state.resolvedLocation?.href === state.location.href &&
      !state.resolvedLocation.maskedLocation &&
      state.resolvedLocation.publicHref === state.resolvedLocation.href
        ? state.resolvedLocation.href
        : undefined,
  });
  const value = useMemo(
    () => ({
      screens: scope.screens.map((screen) => ({
        ...screen,
        options: resolveTabOptions(screen, screenOptions, overrides?.[screen.name]),
      })),
      activeId,
      region,
      memory,
      currentHref,
      switchBehavior,
      reselectBehavior,
      scrollToTop: onScrollToTop,
    }),
    [
      scope.screens,
      screenOptions,
      overrides,
      activeId,
      region,
      memory,
      currentHref,
      switchBehavior,
      reselectBehavior,
      onScrollToTop,
    ],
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

const RootLink = createLink(TabAnchor);

function ordinaryActivation(event: MouseEvent<HTMLAnchorElement>) {
  const target = event.currentTarget.getAttribute("target");
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    (!target || target === "_self") &&
    !event.currentTarget.hasAttribute("download")
  );
}

function TabTrigger<
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(props: LinkComponentProps<typeof TabAnchor, TRouter, TFrom, TTo, TMaskFrom, TMaskTo>) {
  const scope = useTabs();
  const router = useRouter();
  const target = scope.screens.find((item) => item.name === props.screen);
  if (!target) throw new Error(`Unknown immediate tab "${props.screen}"`);
  const active = scope.activeId === target.id;

  // A masked or explicit full-document link keeps exactly its authored semantics.
  // Functional params can have source-specific behavior; do not replay them
  // against a different concrete destination.
  const canApplyPolicy =
    !target.options.hidden &&
    !target.options.disabled &&
    !props.disabled &&
    !props.mask &&
    !props.reloadDocument &&
    !props.href &&
    typeof props.params !== "function" &&
    !props.state &&
    !(typeof props.to === "string" && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(props.to));

  const remembered =
    !active && canApplyPolicy && scope.switchBehavior === "restore"
      ? validRememberedLocation(router, scope.region, target.id, scope.memory.get(target.id))
      : undefined;
  const keepActiveHref =
    active &&
    canApplyPolicy &&
    (scope.reselectBehavior === "none" || scope.reselectBehavior === "scroll-to-top");
  const href = remembered?.href ?? (keepActiveHref ? scope.currentHref : undefined);

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(event);
    if (!canApplyPolicy || !active || !scope.currentHref || !ordinaryActivation(event)) return;
    const action = reselectAction(
      scope.reselectBehavior,
      event.currentTarget.getAttribute("href") === scope.currentHref,
    );
    if (action === "navigate") return;
    event.preventDefault();
    if (action === "scroll") scope.scrollToTop();
  };

  // The installed Link resolves href before template to/search/hash. Keeping
  // its normal anchor/preload/navigation machinery makes the advertised URL
  // and actual target agree, even for modified clicks and opening a new tab.
  // Object.assign preserves the original generic intersection under
  // exactOptionalPropertyTypes; only same-type href and onClick are replaced.
  const linkProps = Object.assign({}, props, href === undefined ? { onClick } : { href, onClick });
  return <RootLink<TRouter, TFrom, TTo, TMaskFrom, TMaskTo> {...linkProps} />;
}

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
