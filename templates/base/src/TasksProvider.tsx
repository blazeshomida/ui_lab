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

/** Holds every list's tasks and saves them in this browser after each change. */
export function TasksProvider({ children }: { children: ReactNode }) {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, loadTasks);
  const value = useMemo(() => ({ tasks, dispatch }), [tasks]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(tasks));
  }, [tasks]);

  return <TasksContext value={value}>{children}</TasksContext>;
}
