import { Menu } from "@base-ui/react/menu";
import { FilePenLine, FolderPlus, NotebookPen, Plus, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";

import { usePortalContainer } from "./experiment-context";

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
 * button itself grows into the menu while the bar zooms out and blurs away.
 */
export function CreateMenu({ open, onOpenChange }: CreateMenuProps) {
  const container = usePortalContainer();
  return (
    <Menu.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Menu.Trigger
        render={
          <Button
            className="mobile-lab-create mobile-lab-glass"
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
          sideOffset={-60}
          className="mobile-lab-create-positioner mobile-lab-morph-positioner"
        >
          <Menu.Popup
            className="mobile-lab-create-menu mobile-lab-morph mobile-lab-stagger"
            data-morph="bottom-end"
            aria-label="Create"
          >
            <Menu.Item className="mobile-lab-create-item">
              <primaryAction.icon aria-hidden="true" />
              <span>{primaryAction.label}</span>
            </Menu.Item>
            <Menu.Separator className="mobile-lab-create-separator" />
            {createActions.map(({ label, icon: Icon }) => (
              <Menu.Item key={label} className="mobile-lab-create-item">
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
