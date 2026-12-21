import type { ListId, Task, TaskAction } from "./tasks";

import { createContext, use } from "react";

export interface TasksValue {
  tasks: readonly Task[];
  dispatch: (action: TaskAction) => void;
}

export const TasksContext = createContext<TasksValue | null>(null);

export function useTasks() {
  const value = use(TasksContext);
  if (!value) throw new Error("useTasks needs TasksProvider.");
  return value;
}

export function newTaskAction(title: string, list: ListId): TaskAction {
  return { type: "add", id: crypto.randomUUID(), title, list };
}
