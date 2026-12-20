import type { ReactNode } from "react";

import { Popover } from "@base-ui/react/popover";
import { Link, useRouter } from "@tanstack/react-router";
import { Check, Ellipsis } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { overflowDestinations } from "./destinations";
import { usePortalContainer } from "./portal-container";

interface OverflowMenuProps {
  active: boolean;
  current: string | undefined;
  indicator: ReactNode;
}

export function OverflowMenu({ active, current, indicator }: OverflowMenuProps) {
  const router = useRouter();
  const container = usePortalContainer();
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // History traversal can change destinations without pressing a navigation link.
  useEffect(() => router.subscribe("onResolved", () => setOpen(false)), [router]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={<Button variant="ghost" size="lg" />}
        className="mobile-lab-slot"
        data-mobile-slot="more"
        data-selected={active}
        aria-label={active ? `More, current destination: ${current}` : "More"}
      >
        {active && indicator}
        <Ellipsis aria-hidden="true" size={20} strokeWidth={1.8} />
        <span>{active ? current : "More"}</span>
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
            // Keyboard opens focus the first destination; pointer opens keep the
            // list unhighlighted until the person moves through it.
            initialFocus={(openType) => (openType === "keyboard" ? true : popupRef.current)}
            className="mobile-lab-popover"
          >
            <header className="mobile-lab-popover-header">
              <Popover.Title className="mobile-lab-popover-title">Destinations</Popover.Title>
            </header>
            {overflowDestinations.map(({ id, label, to, icon: Icon }) => (
              <Link
                key={id}
                to={to}
                activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
                className="mobile-lab-menu-link"
                onClick={() => setOpen(false)}
              >
                <Icon aria-hidden="true" size={19} />
                <span>{label}</span>
                {current === label && <Check aria-hidden="true" size={17} />}
              </Link>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
