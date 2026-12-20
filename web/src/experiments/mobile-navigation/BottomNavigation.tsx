import type { MobileDestination } from "./destinations";

import { Link } from "@tanstack/react-router";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useId } from "react";

import { useNavigationPreferences } from "./experiment-context";
import { barDestinations, slotFor } from "./navigation-preferences";
import { CreateSheet } from "./NavigationSheets";
import { OverflowMenu } from "./OverflowMenu";

interface BottomNavigationProps {
  destination: MobileDestination | undefined;
}

export function BottomNavigation({ destination }: BottomNavigationProps) {
  const [preferences] = useNavigationPreferences();
  const activeSlot = slotFor(destination, preferences);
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
        <nav aria-label="Mobile destinations" className="mobile-lab-bar mobile-lab-glass">
          {barDestinations(preferences).map(({ id, label, to, icon: Icon }) => (
            <Link
              key={id}
              to={to}
              activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
              className="mobile-lab-slot"
              data-mobile-slot={id}
              data-selected={activeSlot === id}
            >
              {activeSlot === id && indicator}
              <Icon aria-hidden="true" size={22} strokeWidth={1.8} />
              <span className="sr-only">{label}</span>
            </Link>
          ))}
          <OverflowMenu
            current={activeSlot === "more" ? destination : undefined}
            indicator={indicator}
          />
        </nav>
      </LayoutGroup>
      <CreateSheet />
    </footer>
  );
}
