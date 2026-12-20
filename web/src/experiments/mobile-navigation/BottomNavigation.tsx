import type { MobileDestination } from "./destinations";

import { Link } from "@tanstack/react-router";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";

import { useNavigationPreferences } from "./experiment-context";
import { barDestinations, slotFor } from "./navigation-preferences";
import { CreateSheet } from "./NavigationSheets";
import { OverflowMenu } from "./OverflowMenu";

interface BottomNavigationProps {
  destination: MobileDestination | undefined;
}

export function BottomNavigation({ destination }: BottomNavigationProps) {
  const [preferences] = useNavigationPreferences();
  const tabs = barDestinations(preferences);
  const activeSlot = slotFor(destination, preferences);
  // The indicator follows the open More menu, then returns to the route's slot.
  const [menuOpen, setMenuOpen] = useState(false);
  const indicatorSlot = menuOpen ? "more" : activeSlot;
  const reduceMotion = useReducedMotion();
  const layoutGroupId = useId();
  const indicator = (
    <motion.span
      aria-hidden="true"
      className="mobile-lab-indicator"
      data-mobile-indicator=""
      layoutId="active-slot"
      initial={false}
      transition={{ layout: { duration: reduceMotion ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] } }}
    />
  );

  return (
    <footer className="mobile-lab-chrome">
      <LayoutGroup id={layoutGroupId}>
        <nav
          aria-label="Mobile destinations"
          className="mobile-lab-bar mobile-lab-glass"
          // Pinned tabs plus More; the bar sizes to its slots.
          data-slots={tabs.length + 1}
        >
          {tabs.map(({ id, label, to, icon: Icon }) => (
            <Link
              key={id}
              to={to}
              activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
              className="mobile-lab-slot"
              data-mobile-slot={id}
              data-selected={activeSlot === id}
            >
              {indicatorSlot === id && indicator}
              <Icon aria-hidden="true" size={22} strokeWidth={1.8} />
              <span className="sr-only">{label}</span>
            </Link>
          ))}
          <OverflowMenu
            current={activeSlot === "more" ? destination : undefined}
            indicator={indicatorSlot === "more" ? indicator : null}
            open={menuOpen}
            onOpenChange={setMenuOpen}
          />
        </nav>
      </LayoutGroup>
      <CreateSheet />
    </footer>
  );
}
