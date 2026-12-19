import type { LayoutId, ScreenConfiguration, StackOptions } from "./screens";
import type { StackRegion, StackTrail } from "./stackHistory";
import type { AnyRouter, RegisteredRouter, LinkComponentProps } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";

import { createLink, Link, Outlet, useRouter, useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { createContext, useContext, useMemo } from "react";

import { resolveStackOptions } from "./screens";
import { stackIntent, stackPopAction, useStackHistory, validStackEntry } from "./stackHistory";
import { useNavigator, validateOverrides } from "./useNavigator";

interface StackContextValue {
  options: ReturnType<typeof resolveStackOptions>;
  backDestination: string | undefined;
  backBehavior: "overview" | "history";
  region: StackRegion;
  trail: StackTrail;
  currentKey: string | undefined;
}

const emptyTrail: StackTrail = [];
const StackContext = createContext<StackContextValue | null>(null);

function useStack() {
  const value = useContext(StackContext);
  if (!value) throw new Error("Stack part must be within Stack.Root");
  return value;
}

type StackProps<TId extends LayoutId> = ScreenConfiguration<TId, StackOptions> & {
  backBehavior?: "overview" | "history";
};
type RootProps<TId extends LayoutId> = StackProps<TId> & { children: ReactNode };

function StackRoot<TId extends LayoutId>({
  children,
  from,
  screenOptions,
  screens,
  backBehavior = "overview",
}: RootProps<TId>) {
  const scope = useNavigator(from);
  validateOverrides(scope.screens, screens);
  const overrides: Readonly<Record<string, StackOptions | undefined>> | undefined = screens;
  const { active, layoutId, pathname } = scope;
  const router = useRouter();
  const region = useMemo(() => ({ layoutId, pathname }), [layoutId, pathname]);
  const history = useStackHistory(router, region, backBehavior === "history");
  const currentKey = useRouterState({
    select: (state) =>
      state.status === "idle" &&
      state.resolvedLocation?.state["__TSR_key"] === state.location.state["__TSR_key"]
        ? state.resolvedLocation?.state["__TSR_key"]
        : undefined,
  });
  const trail = history[history.length - 1]?.key === currentKey ? history : emptyTrail;
  const index = scope.screens.find((screen) => screen.name === "/");
  const backDestination = active && active !== index ? index?.destination : undefined;
  const value = useMemo(
    () => ({
      options: resolveStackOptions(
        active,
        screenOptions,
        active ? overrides?.[active.name] : undefined,
      ),
      backDestination,
      backBehavior,
      region,
      trail,
      currentKey,
    }),
    [active, screenOptions, overrides, backDestination, backBehavior, region, trail, currentKey],
  );
  return <StackContext.Provider value={value}>{children}</StackContext.Provider>;
}

function StackHeader(props: ComponentProps<"header">) {
  const { options } = useStack();
  return options.headerShown ? <header {...props} /> : null;
}

function StackTitle(props: ComponentProps<"h2">) {
  const { options } = useStack();
  return <h2 {...props}>{props.children ?? options.title}</h2>;
}

type BackProps = Pick<ComponentProps<"a">, "className" | "children" | "aria-label">;

function StackBackLink({
  className,
  children,
  "aria-label": label,
  count,
  root,
}: BackProps & { count: number; root: boolean }) {
  const scope = useStack();
  const router = useRouter();
  if (!scope.options.backButtonShown) return null;

  const target = scope.trail[root ? 0 : scope.trail.length - 1 - count];
  if (
    scope.backBehavior === "history" &&
    scope.currentKey &&
    target &&
    target.key !== scope.currentKey &&
    validStackEntry(router, scope.region, target)
  ) {
    return (
      <Link
        className={className}
        to={target.pathname}
        href={target.href}
        replace
        state={{ uiLabStack: stackIntent(scope.region, scope.currentKey, stackPopAction(target)) }}
        aria-label={
          label ??
          (children === undefined ? (root ? "Pop to stack start" : "Back within stack") : undefined)
        }
      >
        {children ?? <ArrowLeft size={20} aria-hidden="true" />}
      </Link>
    );
  }
  if (
    (!root && count !== 1) ||
    !scope.backDestination ||
    (scope.backBehavior === "history" && !scope.currentKey)
  )
    return null;
  // A directly entered screen has no safe predecessor. Use the index only if
  // the existing route-discovery rules can construct it.
  return (
    <Link
      className={className}
      to={scope.backDestination}
      replace={scope.backBehavior === "history"}
      state={
        scope.backBehavior === "history" && scope.currentKey
          ? { uiLabStack: stackIntent(scope.region, scope.currentKey, "reset") }
          : {}
      }
      aria-label={label ?? (children === undefined ? "Back to section overview" : undefined)}
    >
      {children ?? <ArrowLeft size={20} aria-hidden="true" />}
    </Link>
  );
}

function StackBack(props: BackProps & { count?: number }) {
  const count = props.count ?? 1;
  if (!Number.isSafeInteger(count) || count < 1)
    throw new Error("Stack.Back count must be a positive integer");
  return <StackBackLink {...props} count={count} root={false} />;
}

function StackPopToRoot(props: BackProps) {
  return <StackBackLink {...props} count={1} root />;
}

// Explicit stack actions are ordinary typed anchors, including modifier clicks.
// State and history replacement are owned by this action; use Link directly
// for destinations that need their own history state or masking.
function StackActionAnchor({
  action: _action,
  children,
  ...props
}: ComponentProps<"a"> & {
  action?: "push" | "replace" | "reset";
}) {
  return <a {...props}>{children}</a>;
}
const ActionLink = createLink(StackActionAnchor);

function StackLink<
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = "",
>(
  props: LinkComponentProps<typeof StackActionAnchor, TRouter, TFrom, TTo, TMaskFrom, TMaskTo> & {
    state?: never;
    replace?: never;
  },
) {
  const scope = useStack();
  if (props.state !== undefined || props.replace !== undefined) {
    throw new Error(
      "Stack.Link owns state and replace; use a TanStack Link for custom history options",
    );
  }
  const action = props.action ?? "push";
  const eligible =
    scope.backBehavior === "history" &&
    scope.currentKey &&
    !props.mask &&
    !props.reloadDocument &&
    !props.href;
  const state =
    eligible && scope.currentKey
      ? { uiLabStack: stackIntent(scope.region, scope.currentKey, action) }
      : {};
  const baseProps: LinkComponentProps<
    typeof StackActionAnchor,
    TRouter,
    TFrom,
    TTo,
    TMaskFrom,
    TMaskTo
  > = props;
  const linkProps = Object.assign({}, baseProps, { state, replace: action !== "push" });
  return <ActionLink<TRouter, TFrom, TTo, TMaskFrom, TMaskTo> {...linkProps} />;
}

export function Stack<TId extends LayoutId>(props: StackProps<TId>) {
  return (
    <StackRoot {...props}>
      <section className="nav-stack">
        <StackHeader className="nav-stack-header">
          <StackBack className="nav-back" />
          <StackTitle className="nav-stack-title" />
        </StackHeader>
        <Outlet />
      </section>
    </StackRoot>
  );
}

Stack.Root = StackRoot;
Stack.Header = StackHeader;
Stack.Title = StackTitle;
Stack.Back = StackBack;
Stack.PopToRoot = StackPopToRoot;
Stack.Link = StackLink;
Stack.Outlet = Outlet;
