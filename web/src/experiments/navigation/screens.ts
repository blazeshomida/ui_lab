import type {
  AnyRoute,
  RegisteredRouter,
  RouteById,
  RouteIds,
  StaticDataRouteOption,
} from "@tanstack/react-router";
import type { ComponentType, SVGProps } from "react";

export interface StackOptions {
  title?: string;
  headerShown?: boolean;
  backButtonShown?: boolean;
}

export interface TabOptions {
  label?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
  hidden?: boolean;
  disabled?: boolean;
}

export interface NavigationMetadata {
  title?: string;
  stack?: StackOptions;
  tab?: TabOptions;
}

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    navigation?: NavigationMetadata;
  }
}

type Tree = RegisteredRouter["routeTree"];
export type LayoutId = RouteIds<Tree>;
type ChildRoutes<TId extends LayoutId> = NonNullable<RouteById<Tree, TId>["types"]["children"]>;
type ChildRoute<TId extends LayoutId> =
  ChildRoutes<TId> extends readonly unknown[]
    ? ChildRoutes<TId>[number]
    : ChildRoutes<TId>[keyof ChildRoutes<TId>];
type RelativeName<TParent extends string, TChild> = TChild extends string
  ? TParent extends "__root__"
    ? TChild extends `/${infer Name}`
      ? Name extends ""
        ? "/"
        : Name
      : never
    : TChild extends `${TParent}/${infer Name}`
      ? Name extends ""
        ? "/"
        : Name
      : never
  : never;
export type ScreenName<TId extends LayoutId> = RelativeName<
  TId,
  ChildRoute<TId> extends infer Child
    ? Child extends AnyRoute
      ? Child["types"]["id"]
      : never
    : never
>;

export type ScreenConfiguration<TId extends LayoutId, TOptions> =
  | { from?: never; screens?: never; screenOptions?: TOptions }
  | {
      from: TId;
      screens?: Partial<Record<ScreenName<NoInfer<TId>>, TOptions>>;
      screenOptions?: TOptions;
    };

export interface Screen {
  id: string;
  name: string;
  title: string;
  metadata: StaticDataRouteOption["navigation"];
  destination: string | undefined;
}

function screenName(parent: AnyRoute, child: AnyRoute): string {
  // Route IDs, not URL prefixes; pathless layouts have their own IDs.
  const prefix = parent.id === "__root__" ? "/" : `${parent.id}/`;
  return child.id.slice(prefix.length) || "/";
}

function staticDestination(route: AnyRoute): string | undefined {
  // A pathless child has no unambiguous destination of its own. Dynamic paths,
  // splats, and validated search routes require an explicit typed link.
  if (typeof route.path !== "string" || /[${}*]/.test(route.fullPath)) return undefined;
  const children: readonly AnyRoute[] = route.children ?? [];
  const index = children.find((child) => child.path === "/");
  if (children.length && !index) return undefined;
  let ancestor: AnyRoute | undefined = index ?? route;
  while (ancestor) {
    if (ancestor.options.validateSearch) return undefined;
    ancestor = ancestor.parentRoute;
  }
  return route.to;
}

export function discoverScreens(layout: AnyRoute): Screen[] {
  const children: readonly AnyRoute[] = layout.children ?? [];
  return children.map((child) => {
    const name = screenName(layout, child);
    const fallback =
      name === "/"
        ? "Overview"
        : name.replace(/[-_]/g, " ").replace(/^./, (letter) => letter.toUpperCase());
    return {
      id: child.id,
      name,
      title: child.options.staticData?.navigation?.title ?? fallback,
      metadata: child.options.staticData?.navigation,
      destination: staticDestination(child),
    };
  });
}

export function resolveStackOptions(
  screen: Screen | undefined,
  defaults: StackOptions | undefined,
  override: StackOptions | undefined,
) {
  return {
    title: screen?.title ?? "",
    headerShown: true,
    backButtonShown: true,
    ...defaults,
    ...(screen?.metadata?.title === undefined ? {} : { title: screen.metadata.title }),
    ...screen?.metadata?.stack,
    ...override,
  };
}

export function resolveTabOptions(
  screen: Screen,
  defaults: TabOptions | undefined,
  override: TabOptions | undefined,
) {
  return {
    label: screen.title,
    hidden: false,
    disabled: false,
    ...defaults,
    ...(screen.metadata?.title === undefined ? {} : { label: screen.metadata.title }),
    ...screen.metadata?.tab,
    ...override,
  };
}
