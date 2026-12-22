/**
 * Session-only tab preferences shared by every presentation, following
 * Linear: one ordered list of visible destinations whose first three fill the
 * bar, plus hidden ones that appear in neither the bar nor More (Customize in
 * the More header stays reachable).
 */
export interface NavigationPreferences<Id extends string> {
  visible: readonly Id[];
  hidden: readonly Id[];
}

/** The bar always holds this many tabs beside More. */
export const barSize = 3;

/** Hiding never leaves the bar with fewer than three tabs. */
export function canHide<Id extends string>({ visible }: NavigationPreferences<Id>) {
  return visible.length > barSize;
}

function without<Id extends string>(ids: readonly Id[], id: Id) {
  return ids.filter((item) => item !== id);
}

/** Hiding removes a destination from the bar and More; showing returns it to the end of the list. */
export function toggleHidden<Id extends string>(
  preferences: NavigationPreferences<Id>,
  id: Id,
): NavigationPreferences<Id> {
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
export type ListEntry<Id extends string> = Id | typeof hiddenMarker;

function isId<Id extends string>(entry: ListEntry<Id>): entry is Id {
  return entry !== hiddenMarker;
}

export function toList<Id extends string>({
  visible,
  hidden,
}: NavigationPreferences<Id>): ListEntry<Id>[] {
  return [...visible, hiddenMarker, ...hidden];
}

/** Split a list back into preferences; a list that breaks the three-visible floor changes nothing. */
export function fromList<Id extends string>(
  preferences: NavigationPreferences<Id>,
  list: readonly ListEntry<Id>[],
): NavigationPreferences<Id> {
  const at = list.indexOf(hiddenMarker);
  if (at < barSize) return preferences;
  const visible = list.slice(0, at).filter(isId<Id>);
  const hidden = list.slice(at + 1).filter(isId<Id>);
  const before = [...preferences.visible, ...preferences.hidden];
  const sameItems =
    visible.length + hidden.length === before.length &&
    before.every((id) => visible.includes(id) || hidden.includes(id));
  return sameItems ? { visible, hidden } : preferences;
}

/** Move one row by one place in the combined list, crossing the Hidden marker when it is next. */
export function moveInList<Id extends string>(
  preferences: NavigationPreferences<Id>,
  id: Id,
  offset: -1 | 1,
): NavigationPreferences<Id> {
  const list = toList(preferences);
  const from = list.indexOf(id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= list.length) return preferences;
  list.splice(from, 1);
  list.splice(to, 0, id);
  return fromList(preferences, list);
}
