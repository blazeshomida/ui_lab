import type { ListId } from "../tasks";
import type { Appearance, NewTaskRequest } from "./experiment-context";
import type { CSSProperties } from "react";

import { Link, Outlet, useMatches } from "@tanstack/react-router";
import { cn } from "cn";
import { ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { buttonVariants } from "@/components/ui/button";

import { BottomNavigation } from "./BottomNavigation";
import { destinationForRoute, nestedPageForRoute } from "./destinations";
import { ExperimentContext } from "./experiment-context";
import { cornerSpringEase } from "./menu-motion";
import { defaultPreferences } from "./navigation-preferences";
import { glassClass } from "./styles";
import { TopActions } from "./TopActions";

const darkQuery = "(prefers-color-scheme: dark)";

/** shadcn's neutral background in each theme, for the browser and Home Screen chrome (index.html). */
const themeColors = { light: "#ffffff", dark: "#0a0a0a" } as const;

/** The action menus' spring as a CSS easing, for the transitions that move with them (ease-(--ease-corner-spring)). */
const themeStyle: CSSProperties & Record<`--${string}`, string> = {
  "--ease-corner-spring": cornerSpringEase,
};

function subscribeToColorScheme(onChange: () => void) {
  const query = window.matchMedia(darkQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersDark() {
  return useSyncExternalStore(
    subscribeToColorScheme,
    () => window.matchMedia(darkQuery).matches,
    () => false,
  );
}

/**
 * The page behind the app follows the chosen appearance too: the root element
 * carries shadcn's `dark` class, so overscroll and the area around the app
 * match, and the theme-color meta tags tint the browser's and the status bar's
 * chrome on devices that use them.
 */
function useDocumentAppearance(dark: boolean) {
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = dark ? themeColors.dark : themeColors.light;
    }
  }, [dark]);
}

export function MobileNavigation() {
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId });
  const destination = destinationForRoute(routeId);
  const nestedPage = nestedPageForRoute(routeId);
  // Session-only appearance; it follows the system by default.
  const [appearance, setAppearance] = useState<Appearance>("system");
  const prefersDark = usePrefersDark();
  const dark = appearance === "dark" || (appearance === "system" && prefersDark);
  const portalContainer = useRef<HTMLDivElement>(null);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [newTaskRequest, setNewTaskRequest] = useState<NewTaskRequest | null>(null);
  const takenRequest = useRef(0);
  useDocumentAppearance(dark);
  const context = useMemo(
    () => ({
      appearance,
      setAppearance,
      portalContainer,
      preferences,
      updatePreferences: setPreferences,
      hideCompleted,
      setHideCompleted,
      requestNewTask: (list: ListId) =>
        setNewTaskRequest((current) => ({ list, id: (current?.id ?? 0) + 1 })),
      takeNewTaskRequest: (list: ListId) => {
        if (newTaskRequest?.list !== list || takenRequest.current === newTaskRequest.id) {
          return false;
        }
        takenRequest.current = newTaskRequest.id;
        return true;
      },
    }),
    [appearance, preferences, hideCompleted, newTaskRequest],
  );

  return (
    // The template's appearance root; portaled overlays render inside it. Dark mode
    // uses shadcn's neutral tokens as they are; only the colour scheme changes.
    <div
      className={cn(
        "mobile-lab-theme min-h-dvh bg-background text-foreground",
        dark ? "dark scheme-dark" : "scheme-light",
      )}
      style={themeStyle}
    >
      <ExperimentContext value={context}>
        {/* The page clears the safe areas and leaves room below for the floating chrome (72px + 24px). */}
        <div className="mobile-lab mx-auto min-h-dvh max-w-xl pt-[env(safe-area-inset-top,0px)] pr-[max(20px,env(safe-area-inset-right,0px))] pb-[calc(96px_+_env(safe-area-inset-bottom,0px))] pl-[max(20px,env(safe-area-inset-left,0px))]">
          <header className="mobile-lab-header pt-4">
            {nestedPage ? (
              <div className="mobile-lab-toolbar mobile-lab-toolbar-nested flex min-h-11 items-center gap-3">
                <Link
                  to="/settings"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon-lg" }),
                    "mobile-lab-back mobile-lab-glass touch-target-44 focus-outline-inset focus-visible:border-transparent focus-visible:ring-0",
                    glassClass,
                  )}
                  aria-label="Back to Settings"
                >
                  <ChevronLeft aria-hidden="true" />
                </Link>
                <h1 className="text-base font-semibold">{nestedPage.title}</h1>
              </div>
            ) : (
              <div className="mobile-lab-toolbar flex min-h-11 items-center justify-between gap-3">
                <h1 className="min-w-0 text-3xl font-semibold tracking-tight">
                  {destination?.label}
                </h1>
                {destination ? (
                  // Keyed by destination, so a menu left open by Back or Forward can't keep
                  // the next page's capsule hidden.
                  <TopActions key={destination.id} id={destination.id} label={destination.label} />
                ) : null}
              </div>
            )}
          </header>
          <main className="mobile-lab-main">
            <Outlet />
          </main>
          <BottomNavigation destination={destination} />
        </div>
        <div ref={portalContainer} />
      </ExperimentContext>
    </div>
  );
}
