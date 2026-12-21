/** The two lists every template starts with. Their order is the order of the tabs. */
export const lists = [
  { id: "inbox", label: "Inbox", to: "/" },
  { id: "today", label: "Today", to: "/today" },
] as const;

export type ListId = (typeof lists)[number]["id"];

export interface Task {
  id: string;
  title: string;
  done: boolean;
  list: ListId;
}

export function isListId(value: unknown): value is ListId {
  return lists.some((list) => list.id === value);
}

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  if (!("id" in value && "title" in value && "done" in value && "list" in value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.done === "boolean" &&
    isListId(value.list)
  );
}

/** Reads saved tasks, dropping anything that isn't a task instead of failing. */
export function parseTasks(json: string | null): Task[] {
  if (json === null) return [];
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter(isTask) : [];
  } catch {
    return [];
  }
}

export type TaskAction =
  | { type: "add"; id: string; title: string; list: ListId }
  | { type: "rename"; id: string; title: string }
  | { type: "toggle"; id: string }
  | { type: "delete"; id: string }
  | { type: "move"; id: string; offset: -1 | 1 }
  | { type: "moveToList"; id: string; list: ListId }
  | { type: "replace"; tasks: readonly Task[] }
  | { type: "clearCompleted"; list?: ListId | undefined };

/**
 * Every change to the task list. Titles are trimmed; an empty title changes nothing.
 * `replace` takes the whole list another tab saved, so this tab carries on from it.
 */
export function tasksReducer(tasks: readonly Task[], action: TaskAction): readonly Task[] {
  switch (action.type) {
    case "add": {
      const title = action.title.trim();
      if (!title) return tasks;
      return [...tasks, { id: action.id, title, done: false, list: action.list }];
    }
    case "rename": {
      const title = action.title.trim();
      if (!title) return tasks;
      return tasks.map((task) => (task.id === action.id ? { ...task, title } : task));
    }
    case "toggle":
      return tasks.map((task) => (task.id === action.id ? { ...task, done: !task.done } : task));
    case "delete":
      return tasks.filter((task) => task.id !== action.id);
    case "move":
      return moveWithinList(tasks, action.id, action.offset);
    case "moveToList": {
      const task = tasks.find((item) => item.id === action.id);
      if (!task || task.list === action.list) return tasks;
      // A task moved to another list goes to the end of it.
      return [...tasks.filter((item) => item.id !== action.id), { ...task, list: action.list }];
    }
    case "replace":
      return action.tasks;
    case "clearCompleted": {
      const kept = tasks.filter(
        (task) => !task.done || (action.list !== undefined && task.list !== action.list),
      );
      return kept.length === tasks.length ? tasks : kept;
    }
    default: {
      const unknown: never = action;
      return unknown;
    }
  }
}

/** Swaps a task with its neighbour in the same list; tasks in other lists keep their places. */
function moveWithinList(tasks: readonly Task[], id: string, offset: -1 | 1): readonly Task[] {
  const from = tasks.findIndex((task) => task.id === id);
  const task = tasks[from];
  if (!task) return tasks;
  let to = from + offset;
  while (to >= 0 && to < tasks.length && tasks[to]?.list !== task.list) to += offset;
  const neighbour = tasks[to];
  if (!neighbour) return tasks;
  const next = [...tasks];
  next[from] = neighbour;
  next[to] = task;
  return next;
}

export function tasksInList(tasks: readonly Task[], list: ListId) {
  return tasks.filter((task) => task.list === list);
}

export function listLabel(id: ListId) {
  return lists.find((list) => list.id === id)?.label ?? id;
}

/** Tasks whose titles contain every word of the query, in any case; an empty query finds nothing. */
export function searchTasks(tasks: readonly Task[], query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return tasks.filter((task) => {
    const title = task.title.toLowerCase();
    return words.every((word) => title.includes(word));
  });
}
