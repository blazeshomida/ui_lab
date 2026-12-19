import type { ScreenIdentity } from "./screenLifecycle";

import { useRouter, useRouterState } from "@tanstack/react-router";
import { createContext, useContext } from "react";

import { isScreenActive } from "./screenLifecycle";

export const ScreenContext = createContext<ScreenIdentity | null>(null);

export function useScreenIdentity(): ScreenIdentity {
  const identity = useContext(ScreenContext);
  if (!identity) throw new Error("Screen part must be within Screen");
  return identity;
}

/**
 * Whether this screen is the router's current or in-flight destination.
 * Without retention, a screen is active for most of its mounted life, but it
 * deactivates while a navigation away is pending, before it unmounts. A
 * blocked navigation never leaves it, so the screen stays active. Comparable to React Navigation's
 * `useIsFocused`; pair it with an ordinary effect for start/stop work.
 */
export function useScreenActive(): boolean {
  const identity = useScreenIdentity();
  const router = useRouter();
  const location = useRouterState({ select: (state) => state.location });
  return isScreenActive(identity, router.matchRoutes(location));
}
