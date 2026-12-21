import type { ReactElement, ReactNode, RefObject } from "react";

import { Drawer } from "@base-ui/react/drawer";
import { Check, Plus, X } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

import { customizeDescription, DestinationOrderList } from "./CustomizeTabs";
import { usePortalContainer } from "./experiment-context";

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
        <Drawer.Backdrop className="mobile-lab-sheet-backdrop" data-mobile-backdrop={variant} />
        <Drawer.Viewport className="mobile-lab-sheet-viewport">
          <Drawer.Popup
            ref={popupRef}
            initialFocus={popupRef}
            finalFocus={finalFocus}
            className="mobile-lab-sheet"
            data-mobile-sheet={variant}
            data-snap-points={snapPoints ? "" : undefined}
          >
            {/* The grabber shows the sheet can be dragged; drag down anywhere on the sheet to dismiss it. */}
            <span className="mobile-lab-sheet-grabber" aria-hidden="true" data-mobile-grabber="" />
            <header className="mobile-lab-sheet-header">
              <Drawer.Close
                render={
                  <Button
                    variant="secondary"
                    size="icon-lg"
                    className="mobile-lab-icon-button mobile-lab-tap"
                  />
                }
                aria-label="Close sheet"
              >
                <X aria-hidden="true" />
              </Drawer.Close>
              <Drawer.Title className="mobile-lab-sheet-title">{title}</Drawer.Title>
              <span aria-hidden="true" />
              <Drawer.Description className="sr-only">{description}</Drawer.Description>
            </header>
            <Drawer.Content className="mobile-lab-sheet-content">{children}</Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export const workspaceName = "Fieldnotes";

const customizeSnapPoints: Drawer.Root.SnapPoint[] = [0.55, 1];

export function WorkspaceAvatar() {
  return (
    <span className="mobile-lab-avatar" aria-hidden="true">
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
      <div className="mobile-lab-group">
        <Drawer.Close
          render={
            <button
              type="button"
              className="mobile-lab-row mobile-lab-row-tall"
              aria-label={`${workspaceName}, current workspace`}
            />
          }
        >
          <WorkspaceAvatar />
          <span className="mobile-lab-row-text">
            <span>{workspaceName}</span>
            <span className="mobile-lab-row-detail">Demo workspace</span>
          </span>
          <Check aria-hidden="true" />
        </Drawer.Close>
        <button type="button" className="mobile-lab-row mobile-lab-row-muted" disabled>
          <Plus aria-hidden="true" />
          <span>Add an account</span>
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
