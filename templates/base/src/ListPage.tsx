import type { ListId, Task } from "./tasks";
import type { FormEvent, KeyboardEvent } from "react";

import { ArrowDown, ArrowRightLeft, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

import { lists, tasksInList } from "./tasks";
import { newTaskAction, useTasks } from "./use-tasks";

function listLabel(id: ListId) {
  return lists.find((list) => list.id === id)?.label ?? id;
}

/** One list: a field to add a task, then its tasks in order. */
export function ListPage({ list }: { list: ListId }) {
  const { tasks, dispatch } = useTasks();
  const [title, setTitle] = useState("");
  const inputId = useId();
  const items = tasksInList(tasks, list);
  const open = items.filter((task) => !task.done).length;

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    dispatch(newTaskAction(title, list));
    setTitle("");
  }

  return (
    <section aria-labelledby={`${inputId}-heading`} className="grid gap-4">
      <div className="flex items-baseline justify-between">
        <h2 id={`${inputId}-heading`} className="text-lg font-semibold">
          {listLabel(list)}
        </h2>
        <p className="text-sm text-muted-foreground">{open} open</p>
      </div>
      <form onSubmit={add} className="flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          New task
        </label>
        <Input
          id={inputId}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={`Add to ${listLabel(list)}`}
          autoComplete="off"
          // 16px text keeps iOS from zooming in when the field is focused.
          className="h-10 text-base md:text-base"
        />
        <Button type="submit" size="lg">
          Add
        </Button>
      </form>
      {items.length === 0 ? (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          Nothing in {listLabel(list)} yet.
        </p>
      ) : (
        <ol className="divide-y rounded-md border">
          {items.map((task, index) => (
            <TaskRow
              key={task.id}
              task={task}
              first={index === 0}
              last={index === items.length - 1}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function TaskRow({ task, first, last }: { task: Task; first: boolean; last: boolean }) {
  const { dispatch } = useTasks();
  const [draft, setDraft] = useState<string | null>(null);
  const checkboxId = useId();
  const editRef = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  const otherList = lists.find((list) => list.id !== task.list);

  // Focus the field and select its text when renaming starts.
  useEffect(() => {
    if (editing) editRef.current?.select();
  }, [editing]);

  function save() {
    if (draft !== null) dispatch({ type: "rename", id: task.id, title: draft });
    setDraft(null);
  }

  function onEditKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") save();
    if (event.key === "Escape") setDraft(null);
  }

  return (
    // On a phone the actions sit under the title, so long titles keep the full width.
    <li className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[auto_1fr_auto]">
      <Checkbox
        id={checkboxId}
        checked={task.done}
        onCheckedChange={() => dispatch({ type: "toggle", id: task.id })}
      />
      {draft === null ? (
        <label
          htmlFor={checkboxId}
          className="min-w-0 py-1 text-base break-words data-[done=true]:text-muted-foreground data-[done=true]:line-through"
          data-done={task.done}
        >
          {task.title}
        </label>
      ) : (
        <Input
          aria-label={`Rename ${task.title}`}
          ref={editRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onEditKey}
          onBlur={save}
          className="h-10 text-base md:text-base"
        />
      )}
      <div className="col-start-2 -ml-2 flex items-center sm:col-start-auto sm:ml-0">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Rename ${task.title}`}
          onClick={() => setDraft(task.title)}
        >
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Move ${task.title} up`}
          disabled={first}
          onClick={() => dispatch({ type: "move", id: task.id, offset: -1 })}
        >
          <ArrowUp />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Move ${task.title} down`}
          disabled={last}
          onClick={() => dispatch({ type: "move", id: task.id, offset: 1 })}
        >
          <ArrowDown />
        </Button>
        {otherList ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Move ${task.title} to ${otherList.label}`}
            onClick={() => dispatch({ type: "moveToList", id: task.id, list: otherList.id })}
          >
            <ArrowRightLeft />
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Delete ${task.title}`}
          onClick={() => dispatch({ type: "delete", id: task.id })}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}
