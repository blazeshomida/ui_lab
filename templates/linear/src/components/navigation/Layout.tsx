import type { ComponentProps, CSSProperties, ReactNode, RefObject } from "react";

import { cn } from "cn";

import { cornerSpringEase } from "./menu-motion";

/** The action menus' spring as a CSS easing, for the transitions that move with them (ease-(--ease-corner-spring)). */
const themeStyle: CSSProperties & Record<`--${string}`, string> = {
  "--ease-corner-spring": cornerSpringEase,
};

interface LayoutProps {
  dark: boolean;
  portalContainer: RefObject<HTMLDivElement | null>;
  header: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}
export function Layout({ dark, portalContainer, header, footer, children }: LayoutProps) {
  return (
    <div
      className={cn(
        "mobile-lab-theme min-h-dvh bg-background text-foreground",
        dark ? "dark scheme-dark" : "scheme-light",
      )}
      style={themeStyle}
    >
      {/* The page clears the safe areas and leaves room below for the floating chrome (72px + 24px). */}
      <div className="mobile-lab mx-auto min-h-dvh max-w-xl pt-[env(safe-area-inset-top,0px)] pr-[max(20px,env(safe-area-inset-right,0px))] pb-[calc(96px_+_env(safe-area-inset-bottom,0px))] pl-[max(20px,env(safe-area-inset-left,0px))]">
        {header}
        <main className="mobile-lab-main">{children}</main>
        {footer}
      </div>
      <div ref={portalContainer} />
    </div>
  );
}
export function LayoutFooter(props: ComponentProps<"footer"> & { "data-create-open"?: boolean }) {
  return (
    <footer
      {...props}
      className={cn(
        "mobile-lab-chrome group/chrome fixed right-[max(12px,env(safe-area-inset-right,0px))] bottom-[calc(12px_+_env(safe-area-inset-bottom,0px))] left-[max(12px,env(safe-area-inset-left,0px))] z-20 mx-auto flex max-w-105 items-end justify-center gap-2",
        props.className,
      )}
    />
  );
}
