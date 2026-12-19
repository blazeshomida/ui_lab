import type { AnyRouteMatch, AnyRouter, ParsedLocation } from "@tanstack/react-router";

import { useCallback, useSyncExternalStore } from "react";

export interface TabRegion {
  layoutId: string;
  pathname: string;
}

export type RememberedLocation = Readonly<Pick<ParsedLocation, "href" | "pathname" | "search">>;
export type TabMemory = ReadonlyMap<string, RememberedLocation>;

const emptyMemory: TabMemory = new Map();
const memoryByRouter = new WeakMap<AnyRouter, Map<string, TabMemory>>();

function directChild(matches: readonly AnyRouteMatch[], region: TabRegion) {
  const index = matches.findIndex(
    (match) => match.routeId === region.layoutId && match.pathname === region.pathname,
  );
  return index < 0 ? undefined : matches[index + 1]?.routeId;
}

function invalidMatch(match: AnyRouteMatch) {
  // The installed router distinguishes a global 404 from a route-level
  // notFound status using this field on its exported match shape.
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

/** Accept only a settled location and its corresponding match chain. */
export function rememberResolved(
  memory: TabMemory,
  region: TabRegion,
  location: ParsedLocation,
  matches: readonly AnyRouteMatch[],
): TabMemory {
  const tab = directChild(matches, region);
  if (!tab) return memory;
  const previous = memory.get(tab);
  const valid =
    safeHref(location.href) &&
    !location.maskedLocation &&
    !location.external &&
    location.publicHref === location.href &&
    matches.every((match) => match.status === "success" && !invalidMatch(match));

  if (!valid) {
    // An unrelated unsuccessful visit must not poison the last good location.
    // If the saved destination itself now fails, forget it for the next switch.
    if (previous?.href !== location.href) return memory;
    const next = new Map(memory);
    next.delete(tab);
    return next;
  }

  if (previous?.href === location.href) return memory;
  const next = new Map(memory);
  next.set(tab, { href: location.href, pathname: location.pathname, search: location.search });
  return next;
}

/** Synchronous preflight only; beforeLoad/loaders still run on real navigation. */
export function validRememberedLocation(
  router: AnyRouter,
  region: TabRegion,
  tabId: string,
  remembered: RememberedLocation | undefined,
): RememberedLocation | undefined {
  if (!remembered || !safeHref(remembered.href)) return undefined;
  try {
    const matches = router.matchRoutes(remembered.pathname, remembered.search, {
      throwOnError: true,
    });
    if (directChild(matches, region) !== tabId || matches.some(invalidMatch)) return undefined;
    return remembered;
  } catch {
    // Path/search validation may reject a previously valid URL.
    return undefined;
  }
}

function getMemory(router: AnyRouter, key: string): TabMemory {
  return memoryByRouter.get(router)?.get(key) ?? emptyMemory;
}

/** One immutable location map per concrete layout URL, for this router's lifetime. */
export function useTabLocationMemory(router: AnyRouter, region: TabRegion): TabMemory {
  const { layoutId, pathname } = region;
  const key = JSON.stringify([layoutId, pathname]);
  const subscribe = useCallback(
    (notify: () => void) => {
      const record = (location: ParsedLocation, matches: readonly AnyRouteMatch[]) => {
        const previous = getMemory(router, key);
        const next = rememberResolved(previous, { layoutId, pathname }, location, matches);
        if (next !== previous) {
          let regions = memoryByRouter.get(router);
          if (!regions) {
            regions = new Map();
            memoryByRouter.set(router, regions);
          }
          regions.set(key, next);
        }
        notify();
      };
      const unsubscribe = router.subscribe("onResolved", ({ toLocation }) => {
        record(toLocation, router.state.matches);
      });
      // A layout can mount after the initial resolution; seed only committed matches.
      const state = router.state;
      if (
        state.status === "idle" &&
        state.resolvedLocation &&
        state.resolvedLocation.href === state.location.href
      ) {
        record(state.resolvedLocation, state.matches);
      }
      return unsubscribe;
    },
    [router, key, layoutId, pathname],
  );
  const getSnapshot = useCallback(() => getMemory(router, key), [router, key]);
  return useSyncExternalStore(subscribe, getSnapshot, () => emptyMemory);
}
