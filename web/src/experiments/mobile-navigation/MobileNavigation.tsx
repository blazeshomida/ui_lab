import { Link, Outlet, useMatches } from "@tanstack/react-router";
import { ArrowUpLeft } from "lucide-react";

import { BottomNavigation } from "./BottomNavigation";
import { destinationForRoute } from "./destinations";
import "./mobile-navigation.css";

export function MobileNavigation() {
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId });
  const destination = destinationForRoute(routeId);

  return (
    <div className="mobile-lab">
      <header className="mobile-lab-header">
        <Link to="/" className="mobile-lab-home-link">
          <ArrowUpLeft aria-hidden="true" size={17} /> UI Lab
        </Link>
        <span>Fieldnotes</span>
      </header>
      <main className="mobile-lab-main">
        <Outlet />
      </main>
      <BottomNavigation destination={destination} />
    </div>
  );
}
