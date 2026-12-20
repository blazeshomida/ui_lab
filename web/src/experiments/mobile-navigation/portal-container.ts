import type { RefObject } from "react";

import { createContext, use } from "react";

// Portaled Popover and Dialog surfaces render inside the experiment's theme
// root, so an experiment-local appearance reaches them without global changes.
export const PortalContainerContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

export function usePortalContainer() {
  return use(PortalContainerContext) ?? undefined;
}
