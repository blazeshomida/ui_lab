import type { ReactElement, ReactNode, RefObject } from "react";

import { Drawer } from "@base-ui/react/drawer";
import { cn } from "cn";
import { Check, Plus, X } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

import { customizeDescription, DestinationOrderList } from "./CustomizeTabs";
import { usePortalContainer } from "./experiment-context";
import { groupClass, rowClass, rowIconClass, rowLabelClass, tapClass } from "./styles";

interface SheetControl {
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Where focus returns when a sheet opened from elsewhere closes. */
  finalFocus?: RefObject<HTMLElement | null> | undefined;
}

interface NavigationSheetProps extends SheetControl {
  trigger?: ReactElement | undefined;
  variant: "full" | "partial";
  /** Heights the sheet can rest at, as Base UI snap points; the last is where it opens. */
  snapPoints?: Drawer.Root.SnapPoint[] | undefined;
  title: string;
  description: string;
  children: ReactNode;
}

function NavigationSheet({
  trigger,
  open,
  onOpenChange,
  finalFocus,
  variant,
  title,
  description,
  snapPoints,
  children,
}: NavigationSheetProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const container = usePortalContainer();
  const openPoint = snapPoints?.at(-1) ?? null;

  return (
    // Base UI's Drawer brings the sheet gestures: swipe down to dismiss with
    // velocity-aware release, rubber-banding past the top, snap points, and
    // arbitration with scrolling content.
    <Drawer.Root
      open={open}
      onOpenChange={onOpenChange}
      {...(snapPoints ? { snapPoints, defaultSnapPoint: openPoint } : {})}
    >
      {trigger && <Drawer.Trigger render={trigger} />}
      <Drawer.Portal container={container}>
        <Drawer.Backdrop className={backdropClass} data-mobile-backdrop={variant} />
        <Drawer.Viewport className="mobile-lab-sheet-viewport pointer-events-none fixed inset-0 z-41 flex items-end justify-center overflow-clip">
          <Drawer.Popup
            ref={popupRef}
            initialFocus={popupRef}
            finalFocus={finalFocus}
            className={sheetClass}
            data-mobile-sheet={variant}
            data-snap-points={snapPoints ? "" : undefined}
          >
            {/* The grabber shows the sheet can be dragged; drag down anywhere on the sheet to dismiss it. */}
            <span
              className="mobile-lab-sheet-grabber absolute top-1.5 left-1/2 h-[5px] w-9 -translate-x-1/2 rounded-full bg-foreground/22 in-data-[mobile-sheet=full]:top-[calc(max(16px,env(safe-area-inset-top,0px))_-_11px)]"
              aria-hidden="true"
              data-mobile-grabber=""
            />
            {/* A compact centred header; its divider spans the sheet edge to edge. */}
            <header className="mobile-lab-sheet-header ms-[calc(-1_*_var(--sheet-pad-left))] me-[calc(-1_*_var(--sheet-pad-right))] grid flex-none grid-cols-[44px_1fr_44px] items-center gap-2 border-b border-border pr-(--sheet-pad-right) pb-4 pl-(--sheet-pad-left) text-center">
              <Drawer.Close
                render={
                  <Button
                    variant="secondary"
                    size="icon-lg"
                    className={cn("mobile-lab-icon-button", tapClass)}
                  />
                }
                aria-label="Close sheet"
              >
                <X aria-hidden="true" />
              </Drawer.Close>
              <Drawer.Title className="mobile-lab-sheet-title text-base font-semibold">
                {title}
              </Drawer.Title>
              <span aria-hidden="true" />
              <Drawer.Description className="sr-only">{description}</Drawer.Description>
            </header>
            <Drawer.Content className="mobile-lab-sheet-content -mx-1 min-h-0 overflow-y-auto overscroll-contain px-1 pt-4 pb-1">
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

/**
 * The dimmed page behind a sheet. It lightens as the sheet is dragged down, and
 * runs at about 85% of the matching sheet's duration (the saved V2.5 fixture).
 */
const backdropClass = cn(
  "mobile-lab-sheet-backdrop fixed inset-0 z-40 bg-black/48 opacity-[calc(1_-_var(--drawer-swipe-progress,0))]",
  "transition-opacity duration-255 ease-out data-swiping:duration-0 data-[mobile-backdrop=full]:duration-323",
  "data-ending-style:opacity-0 data-ending-style:duration-187 data-ending-style:ease-in data-starting-style:opacity-0",
  "data-[mobile-backdrop=full]:data-ending-style:duration-238 motion-reduce:duration-0!",
);

/** The position Base UI's Drawer drives through its drag and snap offsets. */
const sheetOffset =
  "[transform:translateY(calc(var(--drawer-snap-point-offset,0px)_+_var(--drawer-swipe-movement-y,0px)))]";

/**
 * A sheet: partial ones open in 300ms and close in 220ms, full ones in 380ms
 * and 280ms, and a fast flick closes faster (Base UI scales
 * --drawer-swipe-strength by the release velocity). While a finger is down the
 * sheet follows it exactly; at a lower snap point the scroll area ends at the
 * screen's bottom edge.
 */
const sheetClass = cn(
  "mobile-lab-sheet pointer-events-auto relative flex max-h-dvh w-[min(100%,36rem)] touch-none flex-col rounded-t-[28px] bg-popover text-foreground outline-none",
  "[--sheet-pad-left:max(16px,env(safe-area-inset-left,0px))] [--sheet-pad-right:max(16px,env(safe-area-inset-right,0px))]",
  "pr-(--sheet-pad-right) pb-[max(24px,env(safe-area-inset-bottom,0px))] pl-(--sheet-pad-left)",
  "data-snap-points:pb-[max(max(24px,env(safe-area-inset-bottom,0px)),calc(var(--drawer-snap-point-offset,0px)_+_var(--drawer-swipe-movement-y,0px)))]",
  "data-[mobile-sheet=partial]:max-h-[min(80dvh,calc(100dvh_-_max(16px,env(safe-area-inset-top,0px))))] data-[mobile-sheet=partial]:pt-4",
  "data-[mobile-sheet=full]:h-dvh data-[mobile-sheet=full]:rounded-none data-[mobile-sheet=full]:pt-[max(16px,env(safe-area-inset-top,0px))]",
  sheetOffset,
  "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] data-swiping:duration-0 data-swiping:select-none data-[mobile-sheet=full]:duration-380",
  "data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)]",
  "data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)_*_220ms)] data-ending-style:ease-[cubic-bezier(0.4,0,1,1)]",
  "data-[mobile-sheet=full]:data-ending-style:duration-[calc(var(--drawer-swipe-strength,1)_*_280ms)] motion-reduce:duration-0!",
);

export const workspaceName = "Fieldnotes";

const customizeSnapPoints: Drawer.Root.SnapPoint[] = [0.55, 1];

export function WorkspaceAvatar({ size = "small" }: { size?: "small" | "large" }) {
  return (
    <span
      className={cn(
        "mobile-lab-avatar grid flex-none place-items-center bg-foreground font-semibold text-background",
        size === "large" ? "size-10 rounded-full text-base" : "size-7 rounded-md text-sm",
      )}
      aria-hidden="true"
    >
      {workspaceName[0]}
    </span>
  );
}

export function WorkspaceSheet({
  trigger,
  ...control
}: SheetControl & { trigger?: ReactElement | undefined }) {
  return (
    <NavigationSheet
      trigger={trigger}
      {...control}
      variant="partial"
      title="Workspaces"
      description="The demo has one workspace. Nothing here signs in or switches accounts."
    >
      <div className={groupClass}>
        <Drawer.Close
          render={
            <button
              type="button"
              className={rowClass("default", { interactive: true }, "mobile-lab-row-tall")}
              aria-label={`${workspaceName}, current workspace`}
            />
          }
        >
          <WorkspaceAvatar size="large" />
          <span className="mobile-lab-row-text grid min-w-0 flex-1 gap-0.5">
            <span className="truncate font-medium">{workspaceName}</span>
            <span className="mobile-lab-row-detail text-muted-foreground">Demo workspace</span>
          </span>
          <Check aria-hidden="true" className={rowIconClass} />
        </Drawer.Close>
        <button
          type="button"
          className={rowClass("default", { interactive: true }, "text-muted-foreground")}
          disabled
        >
          <Plus aria-hidden="true" className={rowIconClass} />
          <span className={rowLabelClass}>Add an account</span>
        </button>
      </div>
    </NavigationSheet>
  );
}

export function CustomizeSheet(control: SheetControl) {
  return (
    <NavigationSheet
      {...control}
      variant="full"
      // Like an iOS sheet with medium and large detents: it opens full height and
      // can rest at about half before a further drag dismisses it.
      snapPoints={customizeSnapPoints}
      title="Customize"
      description={customizeDescription}
    >
      <DestinationOrderList />
    </NavigationSheet>
  );
}
