import type { LayoutId, ScreenConfiguration, StackOptions } from "./screens";
import type { ComponentProps, ReactNode } from "react";

import { Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { createContext, useContext, useMemo } from "react";

import { resolveStackOptions } from "./screens";
import { useNavigator, validateOverrides } from "./useNavigator";

interface StackContextValue {
  options: ReturnType<typeof resolveStackOptions>;
  backDestination: string | undefined;
}

const StackContext = createContext<StackContextValue | null>(null);

function useStack() {
  const value = useContext(StackContext);
  if (!value) throw new Error("Stack part must be within Stack.Root");
  return value;
}

type StackProps<TId extends LayoutId> = ScreenConfiguration<TId, StackOptions>;
type RootProps<TId extends LayoutId> = StackProps<TId> & { children: ReactNode };

function StackRoot<TId extends LayoutId>({
  children,
  from,
  screenOptions,
  screens,
}: RootProps<TId>) {
  const scope = useNavigator(from);
  validateOverrides(scope.screens, screens);
  const overrides: Readonly<Record<string, StackOptions | undefined>> | undefined = screens;
  const { active } = scope;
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
    }),
    [active, screenOptions, overrides, backDestination],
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

function StackBack({ className, children }: Pick<ComponentProps<"a">, "className" | "children">) {
  const { options, backDestination } = useStack();
  // In the static experiment this is an Up link, not an emulated history pop.
  if (!options.backButtonShown || !backDestination) return null;
  return (
    <Link className={className} to={backDestination} aria-label="Back to section overview">
      {children ?? <ArrowLeft size={20} aria-hidden="true" />}
    </Link>
  );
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
Stack.Outlet = Outlet;
