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

/**
 * Customize edits one list in which a marker row separates the visible
 * destinations from the hidden ones, so a single drag or arrow-key move can
 * cross into or out of Hidden.
 */
export const hiddenMarker = "hidden-marker";
export type ListEntry = DestinationId | typeof hiddenMarker;

function isDestinationId(entry: ListEntry): entry is DestinationId {
  return entry !== hiddenMarker;
}

export function toList({ visible, hidden }: NavigationPreferences): ListEntry[] {
  return [...visible, hiddenMarker, ...hidden];
}

/** Split a list back into preferences; a list that breaks the three-visible floor changes nothing. */
export function fromList(
  preferences: NavigationPreferences,
  list: readonly ListEntry[],
): NavigationPreferences {
  const at = list.indexOf(hiddenMarker);
  if (at < barSize) return preferences;
  const visible = list.slice(0, at).filter(isDestinationId);
  const hidden = list.slice(at + 1).filter(isDestinationId);
  const before = [...preferences.visible, ...preferences.hidden];
  const sameItems =
    visible.length + hidden.length === before.length &&
    before.every((id) => visible.includes(id) || hidden.includes(id));
  return sameItems ? { visible, hidden } : preferences;
}

/** Move one row by one place in the combined list, crossing the Hidden marker when it is next. */
export function moveInList(
  preferences: NavigationPreferences,
  id: DestinationId,
  offset: -1 | 1,
): NavigationPreferences {
  const list = toList(preferences);
  const from = list.indexOf(id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= list.length) return preferences;
  list.splice(from, 1);
  list.splice(to, 0, id);
  return fromList(preferences, list);
}
