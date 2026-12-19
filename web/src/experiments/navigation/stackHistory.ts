import type { AnyRouteMatch, AnyRouter, ParsedLocation } from "@tanstack/react-router";

import { useCallback, useSyncExternalStore } from "react";

export interface StackRegion {
  layoutId: string;
  pathname: string;
}

export interface StackEntry {
  key: string;
  restorationKey: string;
  index: number;
  screen: string;
  href: string;
  pathname: string;
  search: ParsedLocation["search"];
}

export type StackTrail = readonly StackEntry[];
export interface StackPopAction {
  popTo: string;
  restorationKey: string;
  href: string;
}

export type StackAction = "push" | "replace" | "reset" | StackPopAction;

export function stackPopAction(target: StackEntry): StackPopAction {
  return { popTo: target.key, restorationKey: target.restorationKey, href: target.href };
}

const emptyTrail: StackTrail = [];

/** Session-local presentation snapshots, not a second browser history. */
export class StackHistory {
  private snapshots = new Map<string, StackTrail>();
  private latest: StackTrail = emptyTrail;

  get trail(): StackTrail {
    return this.latest;
  }

  record(entry: StackEntry, sourceKey?: string, action?: StackAction): StackTrail {
    const known = this.snapshots.get(entry.key);
    if (known) {
      this.latest = known;
      return known;
    }

    const source = sourceKey ? this.snapshots.get(sourceKey) : undefined;
    const last = this.latest[this.latest.length - 1];
    let next: StackTrail = [entry];

    if (source && action === "reset") {
      next = [entry];
    } else if (source && source.length) {
      const top = source[source.length - 1];
      const popTarget =
        typeof action === "object" ? source.findIndex((item) => item.key === action.popTo) : -1;
      if (popTarget >= 0 && source[popTarget]?.href === entry.href) {
        next = [...source.slice(0, popTarget), entry];
      } else if (
        action === "push" ||
        (action !== "replace" && top && entry.index > top.index && entry.screen !== top.screen)
      ) {
        next = [...source, entry];
      } else {
        next = [...source.slice(0, -1), entry];
      }
    } else if (last?.href === entry.href) {
      // Re-entering a suspended stack at its exact last location, e.g. restored tab.
      next = [...this.latest.slice(0, -1), entry];
    }

    this.snapshots.set(entry.key, next);
    this.latest = next;
    return next;
  }
}

interface StackIntent {
  region: string;
  source: string;
  action: StackAction;
}

declare module "@tanstack/react-router" {
  interface HistoryState {
    uiLabStack?: StackIntent;
  }
}

function scopedChild(matches: readonly AnyRouteMatch[], region: StackRegion) {
  const index = matches.findIndex(
    (match) => match.routeId === region.layoutId && match.pathname === region.pathname,
  );
  return index < 0 ? undefined : matches[index + 1];
}

function invalidMatch(match: AnyRouteMatch) {
  return (
    match["_notFound"] ||
    match.status === "notFound" ||
    match.status === "error" ||
    match.paramsError != null ||
    match.searchError != null
  );
}

function safeHref(href: string) {
  return href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\");
}

export function resolvedStackEntry(
  location: ParsedLocation,
  matches: readonly AnyRouteMatch[],
  region: StackRegion,
): StackEntry | undefined {
  const child = scopedChild(matches, region);
  const key = location.state["__TSR_key"];
  if (
    !child ||
    typeof key !== "string" ||
    !Number.isSafeInteger(location.state["__TSR_index"]) ||
    !safeHref(location.href) ||
    location.maskedLocation ||
    location.external ||
    location.publicHref !== location.href ||
    matches.some((match) => match.status !== "success" || invalidMatch(match))
  )
    return undefined;

  return {
    key,
    restorationKey: screenRestorationKey(location),
    index: location.state["__TSR_index"],
    screen: JSON.stringify([child.routeId, child.pathname]),
    href: location.href,
    pathname: location.pathname,
    search: location.search,
  };
}

export function validStackEntry(router: AnyRouter, region: StackRegion, entry: StackEntry) {
  if (!safeHref(entry.href)) return false;
  try {
    const matches = router.matchRoutes(entry.pathname, entry.search, { throwOnError: true });
    const child = scopedChild(matches, region);
    return (
      !!child &&
      JSON.stringify([child.routeId, child.pathname]) === entry.screen &&
      !matches.some(invalidMatch)
    );
  } catch {
    return false;
  }
}

export function stackIntent(region: StackRegion, source: string, action: StackAction): StackIntent {
  return { region: JSON.stringify([region.layoutId, region.pathname]), source, action };
}

function readPopAction(action: unknown): StackPopAction | undefined {
  if (
    typeof action === "object" &&
    action !== null &&
    "popTo" in action &&
    typeof action.popTo === "string" &&
    action.popTo &&
    "restorationKey" in action &&
    typeof action.restorationKey === "string" &&
    action.restorationKey &&
    "href" in action &&
    typeof action.href === "string" &&
    safeHref(action.href)
  )
    return { popTo: action.popTo, restorationKey: action.restorationKey, href: action.href };
  return undefined;
}

/** Browser entry identity and restoration identity differ after a logical pop. */
export function screenRestorationKey(location: ParsedLocation): string {
  const intent: unknown = location.state.uiLabStack;
  if (typeof intent === "object" && intent !== null && "action" in intent) {
    const action = readPopAction(intent.action);
    // A redirected pop must not restore a different screen's cached position.
    if (action?.href === location.href) return action.restorationKey;
  }
  return location.state["__TSR_key"] ?? location.href;
}

function readAction(
  value: unknown,
  key: string,
  source: string | undefined,
): StackAction | undefined {
  if (
    typeof value !== "object" ||
    value === null ||
    !("region" in value) ||
    value.region !== key ||
    !("source" in value) ||
    !source ||
    value.source !== source ||
    !("action" in value)
  )
    return undefined;
  const action = value.action;
  if (action === "push" || action === "replace" || action === "reset") return action;
  return readPopAction(action);
}

const histories = new WeakMap<AnyRouter, Map<string, StackHistory>>();

function getHistory(router: AnyRouter, key: string): StackHistory | undefined {
  return histories.get(router)?.get(key);
}

export function useStackHistory(
  router: AnyRouter,
  region: StackRegion,
  enabled: boolean,
): StackTrail {
  const { layoutId, pathname } = region;
  const key = JSON.stringify([layoutId, pathname]);
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!enabled) return () => {};
      let regions = histories.get(router);
      if (!regions) {
        regions = new Map();
        histories.set(router, regions);
      }
      let history = regions.get(key);
      if (!history) {
        history = new StackHistory();
        regions.set(key, history);
      }
      const record = (location: ParsedLocation, sourceKey?: string) => {
        const entry = resolvedStackEntry(location, router.state.matches, { layoutId, pathname });
        if (!entry) return;
        history.record(entry, sourceKey, readAction(location.state.uiLabStack, key, sourceKey));
        notify();
      };
      const unsubscribe = router.subscribe("onResolved", ({ fromLocation, toLocation }) => {
        record(toLocation, fromLocation?.state["__TSR_key"]);
      });
      const state = router.state;
      if (
        state.status === "idle" &&
        state.resolvedLocation &&
        state.resolvedLocation.href === state.location.href &&
        state.resolvedLocation.state["__TSR_key"] === state.location.state["__TSR_key"]
      )
        record(state.resolvedLocation);
      return unsubscribe;
    },
    [router, key, layoutId, pathname, enabled],
  );
  const getSnapshot = useCallback(
    () => (enabled ? (getHistory(router, key)?.trail ?? emptyTrail) : emptyTrail),
    [router, key, enabled],
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => emptyTrail);
}
