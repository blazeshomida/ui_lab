import type { ListId } from "../tasks";
import type { NavigationPreferences } from "./navigation-preferences";
import type { RefObject } from "react";

import { createContext, use } from "react";

export type Appearance = "light" | "dark" | "system";

export const appearanceLabels = {
  light: "Light",
  dark: "Dark",
  system: "System",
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
  /** Session-only: whether the lists leave out completed tasks. */
  hideCompleted: boolean;
  setHideCompleted: (hide: boolean) => void;
  /** Create's New task rows ask a list to focus its field for a new task. */
  requestNewTask: (list: ListId) => void;
  /**
   * True once for each request that names this list, so the list focuses its
   * field when the request arrives, not again when the page is visited later.
   */
  takeNewTaskRequest: (list: ListId) => boolean;
}

export interface NewTaskRequest {
  list: ListId;
  /** Tells two requests for the same list apart, so each one focuses the field. */
  id: number;
}

export const ExperimentContext = createContext<ExperimentContextValue | null>(null);

function useExperiment() {
  const value = use(ExperimentContext);
  if (!value) throw new Error("The template's pages need the navigation layout.");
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

export function useHideCompleted() {
  const { hideCompleted, setHideCompleted } = useExperiment();
  return [hideCompleted, setHideCompleted] as const;
}

export function useRequestNewTask() {
  return useExperiment().requestNewTask;
}

export function useTakeNewTaskRequest() {
  return useExperiment().takeNewTaskRequest;
}
