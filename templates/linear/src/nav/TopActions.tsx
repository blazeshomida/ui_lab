import type { DestinationId } from "./destinations";
import type { LucideIcon } from "lucide-react";
import type { RefObject } from "react";

import { Menu } from "@base-ui/react/menu";
import { Toolbar } from "@base-ui/react/toolbar";
import { cn } from "cn";
import { Ellipsis } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { tasksInList } from "../tasks";
import { useTasks } from "../use-tasks";
import { useHideCompleted, usePortalContainer } from "./experiment-context";
import { reducedFade, sourceHidden, sourceIn, sourceOut, sourceShown } from "./menu-motion";
import { MorphMenuPopup } from "./MorphMenuPopup";
import { glassClass } from "./styles";

interface TopActionItem {
  label: string;
  disabled?: boolean | undefined;
  onSelect: () => void;
}

interface TopAction {
  label: string;
  icon: LucideIcon;
  items: readonly TopActionItem[];
}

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

interface TopActionMenuProps {
  action: TopAction;
  /** The capsule: the menu grows out of the whole group, as More grows out of the bar. */
  group: RefObject<HTMLDivElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function TopActionMenu({ action, group, open, onOpenChange }: TopActionMenuProps) {
  const container = usePortalContainer();
  const Icon = action.icon;
  return (
    <Menu.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Toolbar.Button
        render={
          <Menu.Trigger
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                className="mobile-lab-top-action touch-target-44 focus-outline-inset focus-visible:border-transparent focus-visible:ring-0"
              />
            }
          />
        }
        aria-label={action.label}
      >
        <Icon aria-hidden="true" />
      </Toolbar.Button>
      <Menu.Portal container={container}>
        <Menu.Positioner
          anchor={group}
          side="bottom"
          align="end"
          // A negative offset lays the menu over the capsule, anchored at its top-right corner.
          sideOffset={({ anchor }) => -anchor.height}
          // The surface starts as the whole capsule (Base UI's anchor size).
          className="mobile-lab-menu-positioner z-30 [--morph-h:var(--anchor-height,44px)] [--morph-w:var(--anchor-width,44px)]"
        >
          <MorphMenuPopup
            open={open}
            source={group}
            corner="top-end"
            radius={22}
            className="mobile-lab-top-menu"
            contentClassName="w-50"
          >
            {action.items.map((item) => (
              <DropdownMenuItem key={item.label} disabled={item.disabled} onClick={item.onSelect}>
                {item.label}
              </DropdownMenuItem>
            ))}
          </MorphMenuPopup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** A page's top actions share one glass capsule, smaller than the bottom bar, like iOS toolbars. */
export function TopActions({ id, label }: { id: DestinationId; label: string }) {
  const actions = usePageActions(id);
  const groupRef = useRef<HTMLDivElement>(null);
  const [openAction, setOpenAction] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  if (!actions) return null;
  return (
    // The wrapper is the menu's anchor: it keeps the capsule's resting size and
    // place while the capsule itself pinches, blurs and fades into the menu.
    <div ref={groupRef} className="mobile-lab-top-actions-anchor flex flex-none">
      <Toolbar.Root
        // 44px tall against the bottom bar's 60px; Motion shrinks, blurs and fades it while
        // its menu is open, so it can't be pressed then.
        className={cn(
          "mobile-lab-top-actions mobile-lab-glass flex h-11 flex-none origin-center items-center rounded-full px-0.5 data-[menu-open=true]:pointer-events-none",
          glassClass,
        )}
        data-menu-open={openAction !== null}
        aria-label={`${label} actions`}
        render={
          <motion.div
            initial={false}
            // The capsule shrinks, blurs and fades as the More tabs do, while its menu grows.
            animate={
              reduceMotion
                ? { opacity: openAction ? 0 : 1 }
                : openAction
                  ? sourceHidden
                  : sourceShown
            }
            transition={reduceMotion ? reducedFade : openAction ? sourceOut : sourceIn}
          />
        }
      >
        {actions.map((action) => (
          <TopActionMenu
            key={action.label}
            action={action}
            group={groupRef}
            open={openAction === action.label}
            onOpenChange={(open) =>
              setOpenAction((current) =>
                open ? action.label : current === action.label ? null : current,
              )
            }
          />
        ))}
      </Toolbar.Root>
    </div>
  );
}
