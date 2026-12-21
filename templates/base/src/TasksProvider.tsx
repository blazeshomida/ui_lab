import type { Task } from "./tasks";
import type { ReactNode } from "react";

import { useEffect, useMemo, useReducer } from "react";

import { storageKey } from "./app-path";
import { parseTasks, tasksReducer } from "./tasks";
import { TasksContext } from "./use-tasks";

function loadTasks(): readonly Task[] {
  // Server rendering in tests has no storage; the browser always does.
  if (typeof localStorage === "undefined") return [];
  return parseTasks(localStorage.getItem(storageKey));
}

/**
 * Holds every list's tasks and saves them in this browser after each change.
 * Another open tab of the same template saves to the same key, so this tab takes
 * the list that tab saved before its next change, instead of writing over it.
 */
export function TasksProvider({ children }: { children: ReactNode }) {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, loadTasks);
  const value = useMemo(() => ({ tasks, dispatch }), [tasks]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      // A null key means another tab cleared all of this site's storage.
      if (event.storageArea !== localStorage) return;
      if (event.key !== storageKey && event.key !== null) return;
      dispatch({ type: "replace", tasks: parseTasks(event.newValue) });
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return <TasksContext value={value}>{children}</TasksContext>;
}
