import type { Task } from "./tasks";
import type { ReactNode } from "react";

import { useEffect, useMemo, useReducer, useRef } from "react";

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
  // The list last taken from storage. It's already saved, so writing it back would
  // only wake the other tabs again.
  const fromStorage = useRef<readonly Task[] | null>(null);

  useEffect(() => {
    if (tasks === fromStorage.current) return;
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      // A null key means another tab cleared all of this site's storage.
      if (event.storageArea !== localStorage) return;
      if (event.key !== storageKey && event.key !== null) return;
      // Read what's saved now, not the event's value: when two tabs save at once,
      // an event can arrive after a newer save and would bring back an older list.
      const saved = parseTasks(localStorage.getItem(storageKey));
      fromStorage.current = saved;
      dispatch({ type: "replace", tasks: saved });
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return <TasksContext value={value}>{children}</TasksContext>;
}
