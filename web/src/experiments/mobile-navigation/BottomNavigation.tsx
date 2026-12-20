import type { destinationForRoute } from "./destinations";

import { Link } from "@tanstack/react-router";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useId } from "react";

import { primaryDestinations, slotForDestination } from "./destinations";
import { CreateSheet } from "./NavigationSheets";
import { OverflowMenu } from "./OverflowMenu";

interface BottomNavigationProps {
  destination: ReturnType<typeof destinationForRoute>;
}

export function BottomNavigation({ destination }: BottomNavigationProps) {
  const activeSlot = slotForDestination(destination);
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
          {primaryDestinations.map(({ id, label, to, icon: Icon }) => (
            <Link
              key={id}
              to={to}
              activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
              className="mobile-lab-slot"
              data-mobile-slot={id}
              data-selected={activeSlot === id}
            >
              {activeSlot === id && indicator}
              <Icon aria-hidden="true" size={20} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
          <OverflowMenu
            active={activeSlot === "more"}
            current={destination?.label}
            indicator={indicator}
          />
        </nav>
      </LayoutGroup>
      <CreateSheet />
    </footer>
  );
}
