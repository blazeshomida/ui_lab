import type { MobileDestination } from "./destinations";
import type { ReactNode, Ref } from "react";

import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowUpDown, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useNavigationPreferences } from "./experiment-context";
import { menuDestinations } from "./navigation-preferences";
import { workspaceName } from "./NavigationSheets";
import {
  ghostButtonClass,
  menuItemClass,
  menuLinkFocusClass,
  slotClass,
  slotIconClass,
  slotScrubScaleClass,
} from "./styles";

export type MenuSheet = "workspaces" | "customize";

interface MoreButtonProps {
  /** The current destination when it lives under More, not in the bar. */
  current: MobileDestination | undefined;
  indicator: ReactNode;
  open: boolean;
  menuId: string;
  ref: Ref<HTMLButtonElement>;
  /** A scrub across the bar is over this slot. */
  scrubOver?: boolean;
  onToggle: () => void;
}

/** The bar's fourth slot. It discloses the menu that grows out of the bar. */
export function MoreButton({
  current,
  indicator,
  open,
  menuId,
  ref,
  scrubOver = false,
  onToggle,
}: MoreButtonProps) {
  const CurrentIcon = current?.icon;
  return (
    <Button
      ref={ref}
      variant="ghost"
      size="lg"
      className={slotClass}
      data-mobile-slot="more"
      data-selected={current !== undefined}
      data-scrub-over={scrubOver}
      aria-label={current ? `More, current destination: ${current.label}` : "More"}
      aria-expanded={open}
      aria-controls={menuId}
      onClick={onToggle}
    >
      {indicator}
      {CurrentIcon ? (
        // The current destination under More, with a small chevron; the margin offsets
        // the chevron so the destination's icon stays centred.
        <span
          className={cn(
            "mobile-lab-slot-current ml-3.5 inline-flex max-w-full items-center gap-0.5 overflow-hidden whitespace-nowrap",
            slotScrubScaleClass,
          )}
        >
          <CurrentIcon aria-hidden="true" strokeWidth={1.8} className="size-5.5 flex-none" />
          <ChevronsUpDown
            aria-hidden="true"
            className="mobile-lab-slot-chevrons size-3 flex-none text-muted-foreground"
          />
        </span>
      ) : (
        <ChevronsUpDown aria-hidden="true" strokeWidth={1.8} className={slotIconClass} />
      )}
    </Button>
  );
}

interface DestinationMenuProps {
  headerRef: Ref<HTMLElement>;
  listRef: Ref<HTMLDivElement>;
  onNavigate: () => void;
  onOpenSheet: (sheet: MenuSheet) => void;
}

/** The expanded bar's contents: the workspace and Customize header, then every visible destination. */
export function DestinationMenu({
  headerRef,
  listRef,
  onNavigate,
  onOpenSheet,
}: DestinationMenuProps) {
  const [preferences] = useNavigationPreferences();
  return (
    <>
      <h2 className="sr-only">Destinations</h2>
      <header
        ref={headerRef}
        className="mobile-lab-expanded-header flex flex-none items-center justify-between border-b border-border pb-2"
      >
        <button
          type="button"
          className={ghostButtonClass(
            "lg",
            { glass: true },
            "mobile-lab-workspace-button px-3 font-medium [&_svg]:text-muted-foreground",
          )}
          aria-haspopup="dialog"
          aria-label={`Switch workspace, ${workspaceName}`}
          onClick={() => onOpenSheet("workspaces")}
        >
          <span>{workspaceName}</span>
          <ChevronsUpDown aria-hidden="true" size={16} />
        </button>
        <button
          type="button"
          className={ghostButtonClass("icon-lg", { glass: true }, "mobile-lab-expanded-icon")}
          aria-haspopup="dialog"
          aria-label="Customize tabs"
          onClick={() => onOpenSheet("customize")}
        >
          <ArrowUpDown aria-hidden="true" size={19} />
        </button>
      </header>
      <nav
        aria-label="All destinations"
        className="mobile-lab-expanded-list min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1"
      >
        <div ref={listRef}>
          {menuDestinations(preferences).map(({ id, label, to, icon: Icon }) => (
            <Link
              key={id}
              to={to}
              activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
              className={cn(
                menuItemClass,
                menuLinkFocusClass,
                "cursor-pointer hover:bg-foreground/10 aria-[current=page]:bg-foreground/10",
              )}
              data-menu-destination={id}
              onClick={onNavigate}
            >
              <Icon aria-hidden="true" />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
