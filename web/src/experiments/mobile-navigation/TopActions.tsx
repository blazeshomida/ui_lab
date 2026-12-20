import type { DestinationId } from "./destinations";
import type { LucideIcon } from "lucide-react";
import type { RefObject } from "react";

import { Menu } from "@base-ui/react/menu";
import { Toolbar } from "@base-ui/react/toolbar";
import { Ellipsis, ListFilter, SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";

import { usePortalContainer } from "./experiment-context";

interface TopAction {
  label: string;
  icon: LucideIcon;
  /** Mock menu items; choosing one only closes the menu. */
  items: readonly string[];
}

const filter: TopAction = {
  label: "Filter",
  icon: ListFilter,
  items: ["All", "Unread", "Mentions"],
};
const display: TopAction = {
  label: "Display options",
  icon: SlidersHorizontal,
  items: ["Group by status", "Group by project", "Show completed"],
};

/**
 * Top actions belong to a page: only the pages that need them get any. Pages
 * without an entry, such as Search and Settings, show none.
 */
const pageActions: Partial<Record<DestinationId, readonly TopAction[]>> = {
  inbox: [
    filter,
    { label: "More actions", icon: Ellipsis, items: ["Mark all as read", "Snooze all"] },
  ],
  reviews: [filter],
  "my-issues": [
    display,
    { label: "More actions", icon: Ellipsis, items: ["Copy link", "Archive completed"] },
  ],
  teams: [{ label: "More actions", icon: Ellipsis, items: ["Invite people", "Team settings"] }],
};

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
        render={<Menu.Trigger />}
        className="mobile-lab-top-action"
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
          className="mobile-lab-menu-positioner mobile-lab-morph-positioner"
        >
          <Menu.Popup
            className="mobile-lab-menu mobile-lab-top-menu mobile-lab-morph mobile-lab-stagger"
            data-morph="top-end"
          >
            {action.items.map((item) => (
              <Menu.Item key={item} className="mobile-lab-menu-link">
                <span>{item}</span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** A page's top actions share one glass capsule, smaller than the bottom bar, like iOS toolbars. */
export function TopActions({ id, label }: { id: DestinationId; label: string }) {
  const actions = pageActions[id];
  const groupRef = useRef<HTMLDivElement>(null);
  const [openAction, setOpenAction] = useState<string | null>(null);
  if (!actions) return null;
  return (
    // The wrapper is the menu's anchor: it keeps the capsule's resting size and
    // place while the capsule itself pinches, blurs and fades into the menu.
    <div ref={groupRef} className="mobile-lab-top-actions-anchor">
      <Toolbar.Root
        className="mobile-lab-top-actions mobile-lab-glass"
        data-menu-open={openAction !== null}
        aria-label={`${label} actions`}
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
