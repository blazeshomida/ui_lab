import type { DestinationId, MobileDestination } from "./destinations";

import { destinations } from "./destinations";

/**
 * Session-only tab preferences shared by every presentation. Pinned
 * destinations fill the bar in order, the others follow them in More, and
 * hidden ones appear in neither (Customize in the More header stays reachable).
 */
export interface NavigationPreferences {
  pinned: readonly DestinationId[];
  others: readonly DestinationId[];
  hidden: readonly DestinationId[];
}

export type PreferenceSection = keyof NavigationPreferences;
export type OrderedSection = Exclude<PreferenceSection, "hidden">;

export const maxPinned = 3;

export const defaultPreferences: NavigationPreferences = {
  pinned: destinations.slice(0, maxPinned).map(({ id }) => id),
  others: destinations.slice(maxPinned).map(({ id }) => id),
  hidden: [],
};

export function destinationById(id: DestinationId): MobileDestination {
  const destination = destinations.find((item) => item.id === id);
  if (!destination) throw new Error(`Unknown destination: ${id}`);
  return destination;
}

export function barDestinations({ pinned }: NavigationPreferences) {
  return pinned.map(destinationById);
}

/** More lists the pinned destinations, then the others; hidden ones are left out. */
export function menuDestinations({ pinned, others }: NavigationPreferences) {
  return [...pinned, ...others].map(destinationById);
}

/** An unpinned destination, hidden or not, selects the More slot. */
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

function sectionOf(preferences: NavigationPreferences, id: DestinationId): PreferenceSection {
  if (preferences.pinned.includes(id)) return "pinned";
  return preferences.hidden.includes(id) ? "hidden" : "others";
}

function without(ids: readonly DestinationId[], id: DestinationId) {
  return ids.filter((item) => item !== id);
}

/** Pinning appends to the bar; unpinning returns the destination to the top of Other. */
export function togglePinned(
  preferences: NavigationPreferences,
  id: DestinationId,
): NavigationPreferences {
  const { pinned, others, hidden } = preferences;
  const section = sectionOf(preferences, id);
  if (section === "pinned") {
    if (!canUnpin(preferences)) return preferences;
    return { pinned: without(pinned, id), others: [id, ...others], hidden };
  }
  if (!canPin(preferences)) return preferences;
  return { pinned: [...pinned, id], others: without(others, id), hidden: without(hidden, id) };
}

/** Hiding removes a destination from the bar and More; showing returns it to the end of Other. */
export function toggleHidden(
  preferences: NavigationPreferences,
  id: DestinationId,
): NavigationPreferences {
  const { pinned, others, hidden } = preferences;
  const section = sectionOf(preferences, id);
  if (section === "hidden") return { pinned, others: [...others, id], hidden: without(hidden, id) };
  if (section === "pinned" && !canUnpin(preferences)) return preferences;
  return { pinned: without(pinned, id), others: without(others, id), hidden: [...hidden, id] };
}

/** Replace one section's order with a permutation of the same destinations. */
export function reorderSection(
  preferences: NavigationPreferences,
  section: OrderedSection,
  next: readonly DestinationId[],
): NavigationPreferences {
  const current = preferences[section];
  const sameItems = next.length === current.length && current.every((id) => next.includes(id));
  return sameItems ? { ...preferences, [section]: [...next] } : preferences;
}

export function moveWithinSection(
  preferences: NavigationPreferences,
  section: OrderedSection,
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
