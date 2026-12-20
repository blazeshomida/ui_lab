import type { DestinationId, MobileDestination } from "./destinations";

import { destinations } from "./destinations";

/** Session-only tab preferences: one order and a hidden set, shared by every presentation. */
export interface NavigationPreferences {
  order: readonly DestinationId[];
  hidden: ReadonlySet<DestinationId>;
}

export const defaultPreferences: NavigationPreferences = {
  order: destinations.map(({ id }) => id),
  hidden: new Set(),
};

const barSize = 3;
const alwaysReachable: DestinationId = "settings";

function lookup(id: DestinationId): MobileDestination {
  const destination = destinations.find((item) => item.id === id);
  if (!destination) throw new Error(`Unknown destination: ${id}`);
  return destination;
}

export function visibleIds({ order, hidden }: NavigationPreferences) {
  return order.filter((id) => !hidden.has(id));
}

export function hiddenIds({ order, hidden }: NavigationPreferences) {
  return order.filter((id) => hidden.has(id));
}

/** The first three visible destinations sit in the bar. */
export function barDestinations(preferences: NavigationPreferences) {
  return visibleIds(preferences).slice(0, barSize).map(lookup);
}

/** More lists every visible destination, and Settings even when hidden. */
export function menuDestinations(preferences: NavigationPreferences) {
  const ids = visibleIds(preferences);
  return (ids.includes(alwaysReachable) ? ids : [...ids, alwaysReachable]).map(lookup);
}

/**
 * A destination outside the bar, including a hidden one reached by link or
 * history, selects the More slot until the person goes elsewhere.
 */
export function slotFor(
  destination: MobileDestination | undefined,
  preferences: NavigationPreferences,
) {
  if (!destination) return undefined;
  return barDestinations(preferences).some(({ id }) => id === destination.id)
    ? destination.id
    : "more";
}

/** Apply a new order of the visible destinations; hidden ones keep their places. */
export function reorderVisible(
  preferences: NavigationPreferences,
  nextVisible: readonly DestinationId[],
): NavigationPreferences {
  let index = 0;
  const order = preferences.order.map((id) =>
    preferences.hidden.has(id) ? id : (nextVisible[index++] ?? id),
  );
  return { ...preferences, order };
}

export function moveVisible(
  preferences: NavigationPreferences,
  id: DestinationId,
  offset: -1 | 1,
): NavigationPreferences {
  const ids = visibleIds(preferences);
  const from = ids.indexOf(id);
  const to = Math.min(ids.length - 1, Math.max(0, from + offset));
  if (from < 0 || from === to) return preferences;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return reorderVisible(preferences, ids);
}

export function canHide(preferences: NavigationPreferences) {
  return visibleIds(preferences).length > 1;
}

export function toggleHidden(
  preferences: NavigationPreferences,
  id: DestinationId,
): NavigationPreferences {
  const hidden = new Set(preferences.hidden);
  if (hidden.has(id)) hidden.delete(id);
  else if (canHide(preferences)) hidden.add(id);
  else return preferences;
  return { ...preferences, hidden };
}

export { lookup as destinationById };
