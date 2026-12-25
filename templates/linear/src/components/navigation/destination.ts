import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactElement } from "react";

import { barSize } from "./navigation-preferences";

/** IDs must be unique; "more" and "hidden-marker" are reserved navigation markers. */
export interface NavigationDestination<Id extends string = string> {
  id: Id;
  label: string;
  icon: LucideIcon;
}

export interface NavigationLinkProps extends Pick<
  ComponentProps<"a">,
  "className" | "children" | "onClick"
> {
  "data-mobile-slot"?: string;
  "data-selected"?: boolean;
  "data-scrub-over"?: boolean;
  "data-menu-destination"?: string;
}

export type RenderNavigationLink<D extends NavigationDestination> = (
  destination: D,
  props: NavigationLinkProps,
) => ReactElement;

export function destinationById<D extends NavigationDestination>(
  destinations: readonly D[],
  id: D["id"],
) {
  const destination = destinations.find((item) => item.id === id);
  if (!destination) throw new Error(`Unknown destination: ${id}`);
  return destination;
}

export function barDestinations<D extends NavigationDestination>(ordered: readonly D[]) {
  return ordered.slice(0, barSize);
}
export function slotFor(
  destination: NavigationDestination | undefined,
  ordered: readonly NavigationDestination[],
) {
  return destination
    ? barDestinations(ordered).some((tab) => tab.id === destination.id)
      ? destination.id
      : "more"
    : undefined;
}
