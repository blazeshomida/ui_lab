import type { Appearance } from "./experiment-context";

import { Link, Outlet, useMatches } from "@tanstack/react-router";
import { ArrowUpLeft, ChevronLeft } from "lucide-react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";

import { BottomNavigation } from "./BottomNavigation";
import { basePath, destinationForRoute, nestedPageForRoute } from "./destinations";
import { ExperimentContext } from "./experiment-context";
import { defaultPreferences } from "./navigation-preferences";
import { ghostButtonClass } from "./styles";
import { TopActions } from "./TopActions";
import "./mobile-navigation.css";

const darkQuery = "(prefers-color-scheme: dark)";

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

export function MobileNavigation() {
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId });
  const destination = destinationForRoute(routeId);
  const nestedPage = nestedPageForRoute(routeId);
  // Session-only appearance scoped to this experiment; it follows the system by default.
  const [appearance, setAppearance] = useState<Appearance>("system");
  const prefersDark = usePrefersDark();
  const dark = appearance === "dark" || (appearance === "system" && prefersDark);
  const portalContainer = useRef<HTMLDivElement>(null);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const context = useMemo(
    () => ({
      appearance,
      setAppearance,
      portalContainer,
      preferences,
      updatePreferences: setPreferences,
    }),
    [appearance, preferences],
  );

  return (
    <div className={dark ? "mobile-lab-theme dark" : "mobile-lab-theme"}>
      <ExperimentContext value={context}>
        <div className="mobile-lab">
          <header className="mobile-lab-header pt-2">
            <Link
              to="/"
              className="mobile-lab-home-link inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
            >
              <ArrowUpLeft aria-hidden="true" size={15} /> UI Lab
            </Link>
            {nestedPage ? (
              <div className="mobile-lab-toolbar mobile-lab-toolbar-nested flex min-h-11 items-center gap-3">
                <Link
                  to={`${basePath}/settings`}
                  className={ghostButtonClass(
                    "icon-lg",
                    { glass: true },
                    "mobile-lab-back mobile-lab-glass",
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
                {destination ? <TopActions id={destination.id} label={destination.label} /> : null}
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
