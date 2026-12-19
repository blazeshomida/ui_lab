import { useChildMatches, useMatch, useRouter } from "@tanstack/react-router";
import { useMemo } from "react";

import { discoverScreens } from "./screens";

export function useNavigator(from?: string) {
  const router = useRouter();
  const layoutId = useMatch({ strict: false, select: (match) => match.routeId });
  const activeId = useChildMatches({ select: (matches) => matches[0]?.routeId });
  const layout = layoutId ? router.routesById[layoutId] : undefined;
  const screens = useMemo(() => (layout ? discoverScreens(layout) : []), [layout]);
  if (!layoutId || !layout) throw new Error("Navigator requires a route layout");
  if (from !== undefined && from !== layoutId) {
    throw new Error(`Navigator expected layout "${from}", received "${String(layoutId)}"`);
  }
  return { screens, active: screens.find((screen) => screen.id === activeId) };
}

export function validateOverrides(
  screens: readonly { name: string }[],
  overrides: object | undefined,
) {
  for (const name of Object.keys(overrides ?? {})) {
    if (!screens.some((screen) => screen.name === name)) {
      throw new Error(`Unknown immediate navigation screen "${name}"`);
    }
  }
}
