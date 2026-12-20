import { Link, Outlet, useMatches } from "@tanstack/react-router";
import { ArrowUpLeft, SunMoon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { BottomNavigation } from "./BottomNavigation";
import { destinationForRoute } from "./destinations";
import { PortalContainerContext } from "./portal-container";
import "./mobile-navigation.css";

export function MobileNavigation() {
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId });
  const destination = destinationForRoute(routeId);
  // Session-only appearance scoped to this experiment; the lab theme stays light.
  const [dark, setDark] = useState(false);
  const portalContainer = useRef<HTMLDivElement>(null);

  return (
    <div className={dark ? "mobile-lab-theme dark" : "mobile-lab-theme"}>
      <PortalContainerContext value={portalContainer}>
        <div className="mobile-lab">
          <header className="mobile-lab-header">
            <Link to="/" className="mobile-lab-home-link">
              <ArrowUpLeft aria-hidden="true" size={15} /> UI Lab
            </Link>
            <div className="mobile-lab-toolbar">
              <h1>{destination?.label}</h1>
              <Button
                variant="ghost"
                size="icon-lg"
                className="mobile-lab-icon-button"
                aria-label="Dark appearance"
                aria-pressed={dark}
                onClick={() => setDark((value) => !value)}
              >
                <SunMoon aria-hidden="true" />
              </Button>
            </div>
          </header>
          <main className="mobile-lab-main">
            <Outlet />
          </main>
          <BottomNavigation destination={destination} />
        </div>
        <div ref={portalContainer} />
      </PortalContainerContext>
    </div>
  );
}
