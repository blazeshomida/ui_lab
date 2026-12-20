import type { NavigationPreferences } from "./navigation-preferences";
import type { RefObject } from "react";

import { createContext, use } from "react";

export type Appearance = "light" | "dark" | "system";

export const appearanceLabels = {
  light: "Light",
  dark: "Dark",
  system: "Automatic",
} as const satisfies Record<Appearance, string>;

export function isAppearance(value: unknown): value is Appearance {
  return value === "light" || value === "dark" || value === "system";
}

interface ExperimentContextValue {
  appearance: Appearance;
  setAppearance: (appearance: Appearance) => void;
  /**
   * Portaled Popover and Dialog surfaces render inside the experiment's theme
   * root, so the experiment-local appearance reaches them.
   */
  portalContainer: RefObject<HTMLDivElement | null>;
  preferences: NavigationPreferences;
  updatePreferences: (update: (current: NavigationPreferences) => NavigationPreferences) => void;
}

export const ExperimentContext = createContext<ExperimentContextValue | null>(null);

function useExperiment() {
  const value = use(ExperimentContext);
  if (!value) throw new Error("Mobile navigation components need the experiment layout.");
  return value;
}

export function usePortalContainer() {
  return useExperiment().portalContainer;
}

export function useAppearance() {
  const { appearance, setAppearance } = useExperiment();
  return [appearance, setAppearance] as const;
}

export function useNavigationPreferences() {
  const { preferences, updatePreferences } = useExperiment();
  return [preferences, updatePreferences] as const;
}
