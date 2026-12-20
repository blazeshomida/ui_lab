import type { LucideIcon } from "lucide-react";

import { Activity, House, Inbox, Search, Settings } from "lucide-react";

const basePath = "/experiments/mobile-navigation";

interface Destination {
  id: string;
  label: string;
  to: string;
  routeId: string;
  slot: "primary" | "overflow";
  icon: LucideIcon;
}

export const destinations = [
  {
    id: "home",
    label: "Home",
    to: basePath,
    routeId: `${basePath}/`,
    slot: "primary",
    icon: House,
  },
  {
    id: "inbox",
    label: "Inbox",
    to: `${basePath}/inbox`,
    routeId: `${basePath}/inbox`,
    slot: "primary",
    icon: Inbox,
  },
  {
    id: "activity",
    label: "Activity",
    to: `${basePath}/activity`,
    routeId: `${basePath}/activity`,
    slot: "primary",
    icon: Activity,
  },
  {
    id: "search",
    label: "Search",
    to: `${basePath}/search`,
    routeId: `${basePath}/search`,
    slot: "overflow",
    icon: Search,
  },
  {
    id: "settings",
    label: "Settings",
    to: `${basePath}/settings`,
    routeId: `${basePath}/settings`,
    slot: "overflow",
    icon: Settings,
  },
] as const satisfies readonly Destination[];

export type DestinationId = (typeof destinations)[number]["id"];
export type ActiveSlot = Extract<(typeof destinations)[number], { slot: "primary" }>["id"] | "more";

export function destinationForRoute(routeId: string | undefined) {
  return destinations.find((destination) => destination.routeId === routeId);
}

export function slotForDestination(
  destination: (typeof destinations)[number] | undefined,
): ActiveSlot | undefined {
  return destination?.slot === "overflow" ? "more" : destination?.id;
}

export const primaryDestinations = destinations.filter(
  (destination) => destination.slot === "primary",
);
export const overflowDestinations = destinations.filter(
  (destination) => destination.slot === "overflow",
);
