import type { DestinationId } from "./destinations";

import { Ellipsis } from "lucide-react";

import type { TopAction } from "@/components/navigation/HeaderActions";
import { HeaderActions } from "@/components/navigation/HeaderActions";

import { tasksInList } from "../tasks";
import { useTasks } from "../use-tasks";
import { useHideCompleted, usePortalContainer } from "./experiment-context";

/**
 * Top actions belong to a page: the lists and Completed get a menu that acts
 * on their tasks. Search and Settings show none.
 */
function usePageActions(id: DestinationId): readonly TopAction[] | undefined {
  const { tasks, dispatch } = useTasks();
  const [hideCompleted, setHideCompleted] = useHideCompleted();
  if (id === "inbox" || id === "today") {
    const done = tasksInList(tasks, id).some((task) => task.done);
    return [
      {
        label: "List actions",
        icon: Ellipsis,
        items: [
          {
            label: hideCompleted ? "Show completed" : "Hide completed",
            onSelect: () => setHideCompleted(!hideCompleted),
          },
          {
            label: "Clear completed",
            disabled: !done,
            onSelect: () => dispatch({ type: "clearCompleted", list: id }),
          },
        ],
      },
    ];
  }
  if (id === "completed") {
    return [
      {
        label: "Completed actions",
        icon: Ellipsis,
        items: [
          {
            label: "Clear all completed",
            disabled: !tasks.some((task) => task.done),
            onSelect: () => dispatch({ type: "clearCompleted" }),
          },
        ],
      },
    ];
  }
  return undefined;
}

export function PageActions({ id, label }: { id: DestinationId; label: string }) {
  const actions = usePageActions(id);
  const container = usePortalContainer();
  return <HeaderActions actions={actions} label={label} container={container} />;
}
