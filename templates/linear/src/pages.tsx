import type { ListId, Task } from "./tasks";
import type { FormEvent, KeyboardEvent } from "react";

import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowUpRight, ChevronRight, ChevronsUpDown, Ellipsis } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { floatingClass, sectionLabelClass } from "@/components/navigation/styles";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";

import { CustomizeTabs } from "./nav/CustomizeNavigation";
import {
  appearanceLabels,
  isAppearance,
  useAppearance,
  useHideCompleted,
  usePortalContainer,
  useTakeNewTaskRequest,
} from "./nav/experiment-context";
import { listLabel, lists, searchTasks, tasksInList } from "./tasks";
import { newTaskAction, useTasks } from "./use-tasks";

const pageClass = "mobile-lab-page pt-1 pb-7";

/** One list: a field to add a task, then its tasks in order. */
export function ListPage({ list }: { list: ListId }) {
  const { tasks, dispatch } = useTasks();
  const [hideCompleted] = useHideCompleted();
  const takeNewTaskRequest = useTakeNewTaskRequest();
  const [title, setTitle] = useState("");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const items = tasksInList(tasks, list);
  const shown = hideCompleted ? items.filter((task) => !task.done) : items;
  const open = items.filter((task) => !task.done).length;

  // Create's New task row for this list lands here with the field focused.
  useEffect(() => {
    if (takeNewTaskRequest(list)) inputRef.current?.focus();
  }, [takeNewTaskRequest, list]);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    dispatch(newTaskAction(title, list));
    setTitle("");
  }

  return (
    <section className={pageClass}>
      <form onSubmit={add} className="mobile-lab-add mt-4 flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          New task
        </label>
        <Input
          id={inputId}
          ref={inputRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder={`Add to ${listLabel(list)}`}
          autoComplete="off"
          enterKeyHint="done"
        />
        <Button type="submit" size="lg" className="h-11">
          Add
        </Button>
      </form>
      <h2 className={cn("mt-6 mb-2.5", sectionLabelClass)}>
        {open} open{hideCompleted && items.length > open ? ", completed hidden" : ""}
      </h2>
      {shown.length === 0 ? (
        <Empty className="mobile-lab-empty">
          <EmptyDescription>
            {items.length === 0 ? `Nothing in ${listLabel(list)} yet.` : "Everything here is done."}
          </EmptyDescription>
        </Empty>
      ) : (
        <ItemGroup render={<ol />} className="mobile-lab-group">
          {shown.map((task, index) => (
            <TaskRow
              key={task.id}
              task={task}
              // With completed tasks hidden, a move could swap with a task you can't see.
              reorder={
                hideCompleted ? undefined : { first: index === 0, last: index === shown.length - 1 }
              }
            />
          ))}
        </ItemGroup>
      )}
    </section>
  );
}

/** Every completed task, from either list. Unticking one puts it back in its list. */
export function CompletedPage() {
  const { tasks } = useTasks();
  const done = tasks.filter((task) => task.done);
  return (
    <section className={pageClass}>
      <h2 className={cn("mt-4 mb-2.5", sectionLabelClass)}>{done.length} completed</h2>
      {done.length === 0 ? (
        <Empty className="mobile-lab-empty">
          <EmptyDescription>Tasks you complete will appear here.</EmptyDescription>
        </Empty>
      ) : (
        <ItemGroup render={<ol />} className="mobile-lab-group">
          {done.map((task) => (
            <TaskRow key={task.id} task={task} showList />
          ))}
        </ItemGroup>
      )}
    </section>
  );
}

/** Finds tasks in either list by the words in their titles. */
export function SearchPage() {
  const { tasks } = useTasks();
  const [query, setQuery] = useState("");
  const results = searchTasks(tasks, query);
  return (
    <section className={pageClass}>
      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="mobile-lab-search mt-4"
        placeholder="Search tasks"
        aria-label="Search tasks"
        enterKeyHint="search"
      />
      {query.trim() === "" ? null : results.length === 0 ? (
        <Empty className="mobile-lab-empty mt-6">
          <EmptyDescription>No tasks match.</EmptyDescription>
        </Empty>
      ) : (
        <>
          <h2 className={cn("mt-6 mb-2.5", sectionLabelClass)}>
            {results.length} {results.length === 1 ? "task" : "tasks"}
          </h2>
          <ItemGroup render={<ol />} className="mobile-lab-group">
            {results.map((task) => (
              <TaskRow key={task.id} task={task} showList />
            ))}
          </ItemGroup>
        </>
      )}
    </section>
  );
}

interface TaskRowProps {
  task: Task;
  /** Shown in a list view, where moving up and down makes sense; `first` and `last` disable the ends. */
  reorder?: { first: boolean; last: boolean } | undefined;
  /** Views across both lists name the task's list. */
  showList?: boolean;
}

/** A grouped row: tick, title, and a menu of the task's other actions. */
function TaskRow({ task, reorder, showList = false }: TaskRowProps) {
  const { dispatch } = useTasks();
  const container = usePortalContainer();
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
    <Item render={<li />} className="mobile-lab-row mobile-lab-task gap-3 py-2 pr-2">
      <Checkbox
        id={checkboxId}
        checked={task.done}
        onCheckedChange={() => dispatch({ type: "toggle", id: task.id })}
      />
      <ItemContent>
        {editing ? (
          <Input
            aria-label={`Rename ${task.title}`}
            ref={editRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onEditKey}
            onBlur={save}
            enterKeyHint="done"
          />
        ) : (
          <label
            htmlFor={checkboxId}
            className="group/title grid min-w-0 flex-1 gap-0.5 py-2 text-base font-medium wrap-anywhere"
            data-done={task.done}
          >
            <span className="mobile-lab-task-title group-data-[done=true]/title:text-muted-foreground group-data-[done=true]/title:line-through">
              {task.title}
            </span>
            {showList ? (
              <span className="mobile-lab-row-detail text-sm font-normal text-muted-foreground">
                {listLabel(task.list)}
              </span>
            ) : null}
          </label>
        )}
      </ItemContent>
      <ItemActions>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="mobile-lab-task-actions touch-target-44 flex-none"
              />
            }
            aria-label={`Actions for ${task.title}`}
          >
            <Ellipsis aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            container={container}
            side="bottom"
            align="end"
            sideOffset={4}
            className={cn("mobile-lab-menu w-auto min-w-44", floatingClass)}
          >
            <DropdownMenuItem onClick={() => setDraft(task.title)}>Rename</DropdownMenuItem>
            {reorder ? (
              <>
                <DropdownMenuItem
                  disabled={reorder.first}
                  onClick={() => dispatch({ type: "move", id: task.id, offset: -1 })}
                >
                  Move up
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={reorder.last}
                  onClick={() => dispatch({ type: "move", id: task.id, offset: 1 })}
                >
                  Move down
                </DropdownMenuItem>
              </>
            ) : null}
            {otherList ? (
              <DropdownMenuItem
                onClick={() => dispatch({ type: "moveToList", id: task.id, list: otherList.id })}
              >
                Move to {otherList.label}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => dispatch({ type: "delete", id: task.id })}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ItemActions>
    </Item>
  );
}

function DisplayRow() {
  const [appearance, setAppearance] = useAppearance();
  const container = usePortalContainer();

  return (
    <DropdownMenu>
      <Item
        render={<DropdownMenuTrigger />}
        className="mobile-lab-row"
        aria-label={`Display: ${appearanceLabels[appearance]}`}
      >
        <ItemTitle>Display</ItemTitle>
        <span className="mobile-lab-row-value flex-none text-muted-foreground">
          {appearanceLabels[appearance]}
        </span>
        <ChevronsUpDown aria-hidden="true" className="size-4 flex-none text-muted-foreground" />
      </Item>
      <DropdownMenuContent
        container={container}
        side="bottom"
        align="end"
        sideOffset={6}
        className={cn("mobile-lab-menu w-auto", floatingClass)}
      >
        <DropdownMenuRadioGroup
          value={appearance}
          onValueChange={(value) => {
            if (isAppearance(value)) setAppearance(value);
          }}
        >
          {(["system", "light", "dark"] as const).map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              {appearanceLabels[value]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SettingsPage() {
  return (
    <section className={cn("mobile-lab-settings grid gap-4 pt-4", pageClass)}>
      <ItemGroup render={<div />} className="mobile-lab-group">
        <DisplayRow />
        <Item render={<Link to="/settings/tabs" />} className="mobile-lab-row">
          <ItemContent>
            <ItemTitle>Customize tabs</ItemTitle>
          </ItemContent>
          <ChevronRight aria-hidden="true" className="size-4 flex-none text-muted-foreground" />
        </Item>
      </ItemGroup>
      <ItemGroup render={<div />} className="mobile-lab-group">
        {/* Outside the template's scope, so a Home Screen app opens the lab in a browser view. */}
        <Item render={<a href="/" aria-label="UI Lab" />} className="mobile-lab-row">
          <ItemContent>
            <ItemTitle>UI Lab</ItemTitle>
          </ItemContent>
          <ArrowUpRight aria-hidden="true" className="size-4 flex-none text-muted-foreground" />
        </Item>
      </ItemGroup>
      <p className="mobile-lab-footer pt-4 pb-2 text-center text-sm text-muted-foreground">
        Linear template · UI Lab
      </p>
    </section>
  );
}

export function CustomizeTabsPage() {
  return (
    <section className={pageClass}>
      <CustomizeTabs />
    </section>
  );
}
