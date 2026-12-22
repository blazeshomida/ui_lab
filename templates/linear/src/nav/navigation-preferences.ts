import type { DestinationId } from "./destinations";

import { destinationById } from "@/components/navigation/destination";
import type {
  NavigationPreferences as Preferences,
  ListEntry as Entry,
} from "@/components/navigation/navigation-preferences";

import { destinations } from "./destinations";

export {
  canHide,
  fromList,
  hiddenMarker,
  moveInList,
  toggleHidden,
} from "@/components/navigation/navigation-preferences";
export type NavigationPreferences = Preferences<DestinationId>;
export type ListEntry = Entry<DestinationId>;

export const defaultPreferences: NavigationPreferences = {
  visible: destinations.map(({ id }) => id),
  hidden: [],
};

/** More lists every visible destination in order; hidden ones are left out. */
export function menuDestinations({ visible }: NavigationPreferences) {
  return visible.map((id) => destinationById(destinations, id));
}
