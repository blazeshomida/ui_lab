import type { Task, TaskAction } from "./tasks";

import { describe, expect, it } from "vite-plus/test";

import { parseTasks, searchTasks, tasksInList, tasksReducer } from "./tasks";

const apply = (tasks: readonly Task[], ...actions: TaskAction[]) =>
  actions.reduce(tasksReducer, tasks);
const titles = (tasks: readonly Task[]) => tasks.map(({ title }) => title);

const start = apply(
  [],
  { type: "add", id: "a", title: "Buy milk", list: "inbox" },
  { type: "add", id: "b", title: "Call Sam", list: "today" },
  { type: "add", id: "c", title: "Book flights", list: "inbox" },
);

describe("tasks", () => {
  it("adds trimmed titles to the end of a list and ignores empty ones", () => {
    const next = apply(
      start,
      { type: "add", id: "d", title: "  Pay rent  ", list: "inbox" },
      { type: "add", id: "e", title: "   ", list: "inbox" },
    );
    expect(titles(tasksInList(next, "inbox"))).toEqual(["Buy milk", "Book flights", "Pay rent"]);
    expect(next).toHaveLength(4);
  });

  it("renames, completes and deletes one task", () => {
    const next = apply(
      start,
      { type: "rename", id: "a", title: "Buy oat milk" },
      { type: "rename", id: "c", title: " " },
      { type: "toggle", id: "a" },
      { type: "delete", id: "b" },
    );
    expect(next).toEqual([
      { id: "a", title: "Buy oat milk", done: true, list: "inbox" },
      { id: "c", title: "Book flights", done: false, list: "inbox" },
    ]);
  });

  it("reorders within a list, skipping tasks in other lists", () => {
    const down = apply(start, { type: "move", id: "a", offset: 1 });
    expect(titles(tasksInList(down, "inbox"))).toEqual(["Book flights", "Buy milk"]);
    expect(titles(tasksInList(down, "today"))).toEqual(["Call Sam"]);
    expect(apply(start, { type: "move", id: "a", offset: -1 })).toBe(start);
    expect(apply(start, { type: "move", id: "b", offset: 1 })).toBe(start);
  });

  it("moves a task to the end of another list", () => {
    const next = apply(start, { type: "moveToList", id: "a", list: "today" });
    expect(titles(tasksInList(next, "today"))).toEqual(["Call Sam", "Buy milk"]);
    expect(titles(tasksInList(next, "inbox"))).toEqual(["Book flights"]);
  });

  it("replaces the whole list with the one another tab saved", () => {
    const saved = apply(start, { type: "delete", id: "a" }, { type: "toggle", id: "b" });
    const next = apply(start, { type: "replace", tasks: saved });
    expect(next).toBe(saved);
    expect(apply(next, { type: "add", id: "d", title: "Pay rent", list: "inbox" })).toEqual([
      ...saved,
      { id: "d", title: "Pay rent", done: false, list: "inbox" },
    ]);
  });

  it("clears completed tasks from one list or from both", () => {
    const done = apply(start, { type: "toggle", id: "a" }, { type: "toggle", id: "b" });
    expect(titles(apply(done, { type: "clearCompleted", list: "inbox" }))).toEqual([
      "Call Sam",
      "Book flights",
    ]);
    expect(titles(apply(done, { type: "clearCompleted" }))).toEqual(["Book flights"]);
    expect(apply(start, { type: "clearCompleted" })).toBe(start);
  });

  it("finds tasks containing every word of the query", () => {
    expect(titles(searchTasks(start, "book"))).toEqual(["Book flights"]);
    expect(titles(searchTasks(start, "  CALL  sam "))).toEqual(["Call Sam"]);
    expect(searchTasks(start, "milk sam")).toEqual([]);
    expect(searchTasks(start, "   ")).toEqual([]);
  });

  it("reads saved tasks and drops anything malformed", () => {
    const saved = JSON.stringify([
      { id: "a", title: "Buy milk", done: false, list: "inbox" },
      { id: "b", title: "Bad list", done: false, list: "someday" },
      { id: 3, title: "Bad id", done: false, list: "inbox" },
      "not a task",
    ]);
    expect(titles(parseTasks(saved))).toEqual(["Buy milk"]);
    expect(parseTasks(null)).toEqual([]);
    expect(parseTasks("{not json")).toEqual([]);
    expect(parseTasks('{"a":1}')).toEqual([]);
  });
});
