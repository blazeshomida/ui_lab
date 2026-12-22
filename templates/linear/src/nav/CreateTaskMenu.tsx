import type { ListId } from "../tasks";

import { Menu } from "@base-ui/react/menu";
import { useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { CalendarDays, Inbox, Plus } from "lucide-react";
import { useRef } from "react";

import { MorphMenuPopup } from "@/components/navigation/MorphMenuPopup";
import { glassClass } from "@/components/navigation/styles";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { lists } from "../tasks";
import { usePortalContainer, useRequestNewTask } from "./experiment-context";

/** One New task row per list: each opens its list with the field for a new task focused. */
const listIcons = { inbox: Inbox, today: CalendarDays } as const satisfies Record<ListId, unknown>;

interface CreateMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The Create button opens a compact menu in place of the bottom chrome, as in
 * the reference (and Apple's guidance for a menu from a bottom button): the
 * button itself grows into the menu with the More menu's motion while the bar
 * shrinks and blurs away.
 */
export function CreateTaskMenu({ open, onOpenChange }: CreateMenuProps) {
  const container = usePortalContainer();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const requestNewTask = useRequestNewTask();
  // Set when a New task row is chosen, so focus goes to the list's field, not back to +.
  const toField = useRef(false);
  return (
    <Menu.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Menu.Trigger
        ref={triggerRef}
        render={
          <Button
            // A 60px glass circle beside the bar. It keeps the glass on hover, and fades
            // away while its menu takes the chrome's place.
            className={cn(
              "mobile-lab-create mobile-lab-glass size-15 rounded-full text-foreground [&_svg:not([class*='size-'])]:size-5.5",
              glassClass,
              "focus-outline-inset focus-visible:border-transparent focus-visible:ring-0",
              "transition-opacity duration-160 ease-[ease] hover:bg-popover/70 motion-reduce:duration-0 dark:hover:bg-popover/70",
              "group-data-[create-open=true]/chrome:pointer-events-none group-data-[create-open=true]/chrome:opacity-0",
            )}
            size="icon-lg"
            aria-label="Create"
          />
        }
      >
        <Plus aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        {/* A negative offset lays the menu over the button, anchored at its bottom-right corner. */}
        <Menu.Positioner
          side="top"
          align="end"
          sideOffset={({ anchor }) => -anchor.height}
          // The surface starts as the 60px circle.
          className="mobile-lab-create-positioner z-30 [--morph-h:60px] [--morph-w:60px]"
        >
          <MorphMenuPopup
            open={open}
            source={triggerRef}
            corner="bottom-end"
            radius={22}
            className="mobile-lab-create-menu"
            contentClassName="min-w-55"
            aria-label="Create"
            finalFocus={() => {
              const keep = toField.current;
              toField.current = false;
              return !keep;
            }}
          >
            {lists.map((list) => {
              const Icon = listIcons[list.id];
              return (
                <DropdownMenuItem
                  key={list.id}
                  className="mobile-lab-create-item"
                  onClick={() => {
                    toField.current = true;
                    requestNewTask(list.id);
                    void navigate({ to: list.to });
                  }}
                >
                  <Icon aria-hidden="true" />
                  New task in {list.label}
                </DropdownMenuItem>
              );
            })}
          </MorphMenuPopup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
