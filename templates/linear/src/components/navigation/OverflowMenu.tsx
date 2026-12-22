import type { NavigationDestination, RenderNavigationLink } from "./destination";
import type { ReactNode, Ref } from "react";

import { cn } from "cn";
import { ArrowUpDown, ChevronsUpDown } from "lucide-react";
import { Fragment } from "react";

import { Button } from "@/components/ui/button";

import { menuItemClass, slotClass, slotIconClass, slotScrubScaleClass } from "./styles";

export type MenuSheet = "customize";

interface MoreButtonProps {
  /** The current destination when it lives under More, not in the bar. */
  current: NavigationDestination | undefined;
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

interface OverflowMenuProps<D extends NavigationDestination> {
  destinations: readonly D[];
  appName: string;
  renderLink: RenderNavigationLink<D>;
  headerRef: Ref<HTMLElement>;
  listRef: Ref<HTMLDivElement>;
  onNavigate: () => void;
  onOpenSheet?: ((sheet: MenuSheet) => void) | undefined;
}

/** The expanded bar's contents: the app's name and Customize, then every visible destination. */
export function OverflowMenu<D extends NavigationDestination>({
  destinations,
  appName,
  renderLink,
  headerRef,
  listRef,
  onNavigate,
  onOpenSheet,
}: OverflowMenuProps<D>) {
  return (
    <>
      <h2 className="sr-only">Destinations</h2>
      <header
        ref={headerRef}
        className="mobile-lab-expanded-header flex flex-none items-center justify-between border-b border-border pb-2"
      >
        {/* The lab's header opened a workspace switcher; a todo app has one space, so it names the app. */}
        <span className="mobile-lab-app-name px-3 font-medium">{appName}</span>
        {onOpenSheet && (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="mobile-lab-expanded-icon touch-target-44 focus-outline-inset focus-visible:border-transparent focus-visible:ring-0"
            aria-haspopup="dialog"
            aria-label="Customize tabs"
            onClick={() => onOpenSheet("customize")}
          >
            <ArrowUpDown aria-hidden="true" size={19} />
          </Button>
        )}
      </header>
      <nav
        aria-label="All destinations"
        className="mobile-lab-expanded-list min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1"
      >
        <div ref={listRef}>
          {destinations.map((destination) => {
            const { id, label, icon: Icon } = destination;
            return (
              <Fragment key={id}>
                {renderLink(destination, {
                  className: cn(
                    menuItemClass,
                    "mobile-lab-menu-link focus-outline-inset",
                    "cursor-pointer hover:bg-foreground/10 aria-[current=page]:bg-foreground/10",
                  ),
                  "data-menu-destination": id,
                  onClick: onNavigate,
                  children: (
                    <>
                      <Icon aria-hidden="true" />
                      {label}
                    </>
                  ),
                })}
              </Fragment>
            );
          })}
        </div>
      </nav>
    </>
  );
}
