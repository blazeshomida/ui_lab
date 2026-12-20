import type { LucideIcon } from "lucide-react";

import {
  Building,
  FilePenLine,
  Focus,
  GitPullRequest,
  Inbox,
  Search,
  Settings,
  SquareUser,
  Star,
} from "lucide-react";

export const basePath = "/experiments/mobile-navigation";

interface Destination {
  id: string;
  label: string;
  to: string;
  routeId: string;
  icon: LucideIcon;
  /** Shown on destinations that have no mock content yet. */
  empty?: string;
}

// The default order. The first three visible destinations are bar tabs; More
// lists every visible destination (see navigation-preferences.ts).
export const destinations = [
  { id: "inbox", label: "Inbox", to: basePath, routeId: `${basePath}/`, icon: Inbox },
  {
    id: "reviews",
    label: "Reviews",
    to: `${basePath}/reviews`,
    routeId: `${basePath}/reviews`,
    icon: GitPullRequest,
  },
  {
    id: "my-issues",
    label: "My Issues",
    to: `${basePath}/my-issues`,
    routeId: `${basePath}/my-issues`,
    icon: Focus,
  },
  {
    id: "favorites",
    label: "Favorites",
    to: `${basePath}/favorites`,
    routeId: `${basePath}/favorites`,
    icon: Star,
    empty: "Your favorites will appear here.",
  },
  {
    id: "drafts",
    label: "Drafts",
    to: `${basePath}/drafts`,
    routeId: `${basePath}/drafts`,
    icon: FilePenLine,
    empty: "Your drafts will appear here.",
  },
  {
    id: "workspace",
    label: "Workspace",
    to: `${basePath}/workspace`,
    routeId: `${basePath}/workspace`,
    icon: Building,
    empty: "Workspace views will appear here.",
  },
  {
    id: "teams",
    label: "Teams",
    to: `${basePath}/teams`,
    routeId: `${basePath}/teams`,
    icon: SquareUser,
    empty: "Your teams will appear here.",
  },
  {
    id: "settings",
    label: "Settings",
    to: `${basePath}/settings`,
    routeId: `${basePath}/settings`,
    icon: Settings,
  },
  {
    id: "search",
    label: "Search",
    to: `${basePath}/search`,
    routeId: `${basePath}/search`,
    icon: Search,
  },
] as const satisfies readonly Destination[];

export type MobileDestination = (typeof destinations)[number];
export type DestinationId = MobileDestination["id"];

export type ActiveSlot = DestinationId | "more";

/** Pushed pages that belong to a destination, keeping its slot selected. */
const nestedPages = {
  [`${basePath}/settings/tabs`]: { parent: "settings", title: "Customize tabs" },
  [`${basePath}/settings/notifications`]: { parent: "settings", title: "Notifications" },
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
