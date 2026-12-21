import { Menu } from "@base-ui/react/menu";
import { FilePenLine, FolderPlus, NotebookPen, Plus, Zap } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

import { usePortalContainer } from "./experiment-context";
import { MorphMenuPopup } from "./MorphMenuPopup";

// Mock actions in the reference's shape: one primary action, a separator, then
// the kinds of thing to create. Choosing one only closes the menu.
const primaryAction = { label: "Quick capture", icon: Zap } as const;
const createActions = [
  { label: "Note", icon: NotebookPen },
  { label: "Draft", icon: FilePenLine },
  { label: "Collection", icon: FolderPlus },
] as const;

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
export function CreateMenu({ open, onOpenChange }: CreateMenuProps) {
  const container = usePortalContainer();
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <Menu.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Menu.Trigger
        ref={triggerRef}
        render={
          <Button
            className="mobile-lab-create mobile-lab-glass focus-visible:border-transparent focus-visible:ring-0"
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
          className="mobile-lab-create-positioner"
        >
          <MorphMenuPopup
            open={open}
            source={triggerRef}
            corner="bottom-end"
            radius={22}
            className="mobile-lab-create-menu"
            aria-label="Create"
          >
            <DropdownMenuItem className="mobile-lab-create-item">
              <primaryAction.icon aria-hidden="true" />
              {primaryAction.label}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="mobile-lab-create-separator" />
            {createActions.map(({ label, icon: Icon }) => (
              <DropdownMenuItem key={label} className="mobile-lab-create-item">
                <Icon aria-hidden="true" />
                {label}
              </DropdownMenuItem>
            ))}
          </MorphMenuPopup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
