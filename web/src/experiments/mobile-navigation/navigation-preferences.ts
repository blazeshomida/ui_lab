import type { DestinationId, MobileDestination } from "./destinations";

import { destinations } from "./destinations";

/**
 * Session-only tab preferences shared by every presentation. Pinned
 * destinations fill the bar in order; the others follow them in More.
 */
export interface NavigationPreferences {
  pinned: readonly DestinationId[];
  others: readonly DestinationId[];
}

export type PreferenceSection = keyof NavigationPreferences;

export const maxPinned = 3;

export const defaultPreferences: NavigationPreferences = {
  pinned: destinations.slice(0, maxPinned).map(({ id }) => id),
  others: destinations.slice(maxPinned).map(({ id }) => id),
};

export function destinationById(id: DestinationId): MobileDestination {
  const destination = destinations.find((item) => item.id === id);
  if (!destination) throw new Error(`Unknown destination: ${id}`);
  return destination;
}

export function barDestinations({ pinned }: NavigationPreferences) {
  return pinned.map(destinationById);
}

/** More lists every destination: pinned first, then the others. */
export function menuDestinations({ pinned, others }: NavigationPreferences) {
  return [...pinned, ...others].map(destinationById);
}

/** An unpinned destination selects the More slot. */
export function slotFor(
  destination: MobileDestination | undefined,
  { pinned }: NavigationPreferences,
) {
  if (!destination) return undefined;
  return pinned.includes(destination.id) ? destination.id : "more";
}

export function canPin({ pinned }: NavigationPreferences) {
  return pinned.length < maxPinned;
}

/** The bar keeps at least one tab beside More. */
export function canUnpin({ pinned }: NavigationPreferences) {
  return pinned.length > 1;
}

/** Pinning appends to the bar; unpinning returns the destination to the top of Other. */
export function togglePinned(
  preferences: NavigationPreferences,
  id: DestinationId,
): NavigationPreferences {
  const { pinned, others } = preferences;
  if (pinned.includes(id)) {
    if (!canUnpin(preferences)) return preferences;
    return { pinned: pinned.filter((item) => item !== id), others: [id, ...others] };
  }
  if (!canPin(preferences)) return preferences;
  return { pinned: [...pinned, id], others: others.filter((item) => item !== id) };
}

/** Replace one section's order with a permutation of the same destinations. */
export function reorderSection(
  preferences: NavigationPreferences,
  section: PreferenceSection,
  next: readonly DestinationId[],
): NavigationPreferences {
  const current = preferences[section];
  const sameItems = next.length === current.length && current.every((id) => next.includes(id));
  return sameItems ? { ...preferences, [section]: [...next] } : preferences;
}

export function moveWithinSection(
  preferences: NavigationPreferences,
  section: PreferenceSection,
  id: DestinationId,
  offset: -1 | 1,
): NavigationPreferences {
  const ids = [...preferences[section]];
  const from = ids.indexOf(id);
  const to = Math.min(ids.length - 1, Math.max(0, from + offset));
  if (from < 0 || from === to) return preferences;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return { ...preferences, [section]: ids };
}
