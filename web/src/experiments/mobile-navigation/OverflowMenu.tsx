import type { MobileDestination } from "./destinations";
import type { ReactNode } from "react";

import { Popover } from "@base-ui/react/popover";
import { Link, useRouter } from "@tanstack/react-router";
import { ArrowUpDown, ChevronsUpDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { useNavigationPreferences, usePortalContainer } from "./experiment-context";
import { menuDestinations } from "./navigation-preferences";
import { CustomizeSheet, WorkspaceSheet, workspaceName } from "./NavigationSheets";

interface OverflowMenuProps {
  /** The current destination when it lives under More, not in the bar. */
  current: MobileDestination | undefined;
  indicator: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type MenuSheet = "workspaces" | "customize";

export function OverflowMenu({ current, indicator, open, onOpenChange }: OverflowMenuProps) {
  const router = useRouter();
  const container = usePortalContainer();
  const [preferences] = useNavigationPreferences();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<MenuSheet | null>(null);
  // A sheet opens only after the popover has finished closing, so the two
  // overlays never overlap and focus has a single owner at a time.
  const pendingSheet = useRef<MenuSheet | null>(null);

  // History traversal can change destinations without pressing a navigation link.
  useEffect(
    () => router.subscribe("onResolved", () => onOpenChange(false)),
    [router, onOpenChange],
  );

  function openSheet(next: MenuSheet) {
    pendingSheet.current = next;
    onOpenChange(false);
  }

  function closeSheet(isOpen: boolean) {
    if (!isOpen) setSheet(null);
  }

  const CurrentIcon = current?.icon;

  return (
    <>
      <Popover.Root
        open={open}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen && pendingSheet.current) {
            setSheet(pendingSheet.current);
            pendingSheet.current = null;
          }
        }}
      >
        <Popover.Trigger
          ref={triggerRef}
          render={<Button variant="ghost" size="lg" />}
          className="mobile-lab-slot"
          data-mobile-slot="more"
          data-selected={current !== undefined}
          aria-label={current ? `More, current destination: ${current.label}` : "More"}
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
        </Popover.Trigger>
        <Popover.Portal container={container}>
          <Popover.Positioner
            side="top"
            align="end"
            sideOffset={12}
            className="mobile-lab-popover-positioner"
          >
            <Popover.Popup
              ref={popupRef}
              // Keyboard opens focus the first control; pointer opens keep the
              // list unhighlighted until the person moves through it.
              initialFocus={(openType) => (openType === "keyboard" ? true : popupRef.current)}
              className="mobile-lab-popover"
            >
              <Popover.Title className="sr-only">Destinations</Popover.Title>
              <header className="mobile-lab-popover-header">
                <button
                  type="button"
                  className="mobile-lab-workspace-button"
                  aria-haspopup="dialog"
                  aria-label={`Switch workspace, ${workspaceName}`}
                  onClick={() => openSheet("workspaces")}
                >
                  <span>{workspaceName}</span>
                  <ChevronsUpDown aria-hidden="true" size={16} />
                </button>
                <button
                  type="button"
                  className="mobile-lab-popover-icon"
                  aria-haspopup="dialog"
                  aria-label="Customize tabs"
                  onClick={() => openSheet("customize")}
                >
                  <ArrowUpDown aria-hidden="true" size={19} />
                </button>
              </header>
              <nav aria-label="All destinations">
                {menuDestinations(preferences).map(({ id, label, to, icon: Icon }) => (
                  <Link
                    key={id}
                    to={to}
                    activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
                    className="mobile-lab-menu-link"
                    data-menu-destination={id}
                    onClick={() => onOpenChange(false)}
                  >
                    <Icon aria-hidden="true" size={19} />
                    <span>{label}</span>
                  </Link>
                ))}
              </nav>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <WorkspaceSheet
        open={sheet === "workspaces"}
        onOpenChange={closeSheet}
        finalFocus={triggerRef}
      />
      <CustomizeSheet
        open={sheet === "customize"}
        onOpenChange={closeSheet}
        finalFocus={triggerRef}
      />
    </>
  );
}
