import type { LucideIcon } from "lucide-react";

import { CalendarDays, CircleCheck, Inbox, Search, Settings } from "lucide-react";

interface Destination {
  id: string;
  label: string;
  to: string;
  routeId: string;
  icon: LucideIcon;
}

// The default order. The first three visible destinations are bar tabs; More
// lists every visible destination (see navigation-preferences.ts). Paths are
// the router's, under its basepath (app-path.ts).
export const destinations = [
  { id: "inbox", label: "Inbox", to: "/", routeId: "/", icon: Inbox },
  { id: "today", label: "Today", to: "/today", routeId: "/today", icon: CalendarDays },
  {
    id: "completed",
    label: "Completed",
    to: "/completed",
    routeId: "/completed",
    icon: CircleCheck,
  },
  { id: "search", label: "Search", to: "/search", routeId: "/search", icon: Search },
  { id: "settings", label: "Settings", to: "/settings", routeId: "/settings", icon: Settings },
] as const satisfies readonly Destination[];

export type MobileDestination = (typeof destinations)[number];
export type DestinationId = MobileDestination["id"];

export type ActiveSlot = DestinationId | "more";

/** Pushed pages that belong to a destination, keeping its slot selected. */
const nestedPages = {
  "/settings/tabs": { parent: "settings", title: "Customize tabs" },
} as const satisfies Record<string, { parent: DestinationId; title: string }>;

function isNestedRoute(routeId: string): routeId is keyof typeof nestedPages {
  return Object.hasOwn(nestedPages, routeId);
}

export function nestedPageForRoute(routeId: string | undefined) {
  return routeId !== undefined && isNestedRoute(routeId) ? nestedPages[routeId] : undefined;
}

export function destinationForRoute(routeId: string | undefined) {
  const parent = nestedPageForRoute(routeId)?.parent;
  return destinations.find((destination) =>
    parent ? destination.id === parent : destination.routeId === routeId,
  );
}
