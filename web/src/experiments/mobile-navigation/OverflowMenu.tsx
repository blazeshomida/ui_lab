import type { MobileDestination } from "./destinations";
import type { ReactNode, Ref } from "react";

import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowUpDown, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useNavigationPreferences } from "./experiment-context";
import { menuDestinations } from "./navigation-preferences";
import { workspaceName } from "./NavigationSheets";
import { ghostButtonClass, menuItemClass } from "./styles";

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
      className="mobile-lab-slot"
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
        <span className="mobile-lab-slot-current">
          <CurrentIcon aria-hidden="true" size={22} strokeWidth={1.8} />
          <ChevronsUpDown aria-hidden="true" size={12} className="mobile-lab-slot-chevrons" />
        </span>
      ) : (
        <ChevronsUpDown aria-hidden="true" size={22} strokeWidth={1.8} />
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
      <header ref={headerRef} className="mobile-lab-expanded-header">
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
      <nav aria-label="All destinations" className="mobile-lab-expanded-list">
        <div ref={listRef} className="mobile-lab-stagger">
          {menuDestinations(preferences).map(({ id, label, to, icon: Icon }) => (
            <Link
              key={id}
              to={to}
              activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
              className={cn(
                menuItemClass,
                "mobile-lab-menu-link cursor-pointer hover:bg-foreground/10 aria-[current=page]:bg-foreground/10",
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
