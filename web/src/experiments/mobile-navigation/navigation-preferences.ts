import type { DestinationId, MobileDestination } from "./destinations";

import { destinations } from "./destinations";

/**
 * Session-only tab preferences shared by every presentation, following
 * Linear: one ordered list of visible destinations whose first three fill the
 * bar, plus hidden ones that appear in neither the bar nor More (Customize in
 * the More header stays reachable).
 */
export interface NavigationPreferences {
  visible: readonly DestinationId[];
  hidden: readonly DestinationId[];
}

/** The bar always holds this many tabs beside More. */
export const barSize = 3;

export const defaultPreferences: NavigationPreferences = {
  visible: destinations.map(({ id }) => id),
  hidden: [],
};

export function destinationById(id: DestinationId): MobileDestination {
  const destination = destinations.find((item) => item.id === id);
  if (!destination) throw new Error(`Unknown destination: ${id}`);
  return destination;
}

export function isInBar({ visible }: NavigationPreferences, id: DestinationId) {
  const position = visible.indexOf(id);
  return position >= 0 && position < barSize;
}

export function barDestinations({ visible }: NavigationPreferences) {
  return visible.slice(0, barSize).map(destinationById);
}

/** More lists every visible destination in order; hidden ones are left out. */
export function menuDestinations({ visible }: NavigationPreferences) {
  return visible.map(destinationById);
}

/** A destination outside the top three, hidden or not, selects the More slot. */
export function slotFor(
  destination: MobileDestination | undefined,
  preferences: NavigationPreferences,
) {
  if (!destination) return undefined;
  return isInBar(preferences, destination.id) ? destination.id : "more";
}

/** Hiding never leaves the bar with fewer than three tabs. */
export function canHide({ visible }: NavigationPreferences) {
  return visible.length > barSize;
}

function without(ids: readonly DestinationId[], id: DestinationId) {
  return ids.filter((item) => item !== id);
}

/** Hiding removes a destination from the bar and More; showing returns it to the end of the list. */
export function toggleHidden(
  preferences: NavigationPreferences,
  id: DestinationId,
): NavigationPreferences {
  const { visible, hidden } = preferences;
  if (hidden.includes(id)) return { visible: [...visible, id], hidden: without(hidden, id) };
  if (!visible.includes(id) || !canHide(preferences)) return preferences;
  return { visible: without(visible, id), hidden: [...hidden, id] };
}

/** Replace the visible order with a permutation of the same destinations. */
export function reorderVisible(
  preferences: NavigationPreferences,
  next: readonly DestinationId[],
): NavigationPreferences {
  const { visible } = preferences;
  const sameItems = next.length === visible.length && visible.every((id) => next.includes(id));
  return sameItems ? { ...preferences, visible: [...next] } : preferences;
}

export function moveVisible(
  preferences: NavigationPreferences,
  id: DestinationId,
  offset: -1 | 1,
): NavigationPreferences {
  const ids = [...preferences.visible];
  const from = ids.indexOf(id);
  const to = Math.min(ids.length - 1, Math.max(0, from + offset));
  if (from < 0 || from === to) return preferences;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return { ...preferences, visible: ids };
}
