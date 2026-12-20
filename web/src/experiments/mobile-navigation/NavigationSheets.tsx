import type { ReactElement, ReactNode, RefObject } from "react";

import { Dialog } from "@base-ui/react/dialog";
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
  children,
}: NavigationSheetProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const container = usePortalContainer();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger render={trigger} />}
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="mobile-lab-sheet-backdrop" data-mobile-backdrop={variant} />
        <Dialog.Viewport className="mobile-lab-sheet-viewport">
          <Dialog.Popup
            ref={popupRef}
            initialFocus={popupRef}
            finalFocus={finalFocus}
            className="mobile-lab-sheet"
            data-mobile-sheet={variant}
          >
            {/* The grabber bar marks the sheet as a sheet; close it with the button, Escape or the backdrop. */}
            <span className="mobile-lab-sheet-grabber" aria-hidden="true" data-mobile-grabber="" />
            <header className="mobile-lab-sheet-header">
              <Dialog.Close
                render={
                  <Button variant="ghost" size="icon-lg" className="mobile-lab-icon-button" />
                }
                aria-label="Close sheet"
              >
                <X aria-hidden="true" />
              </Dialog.Close>
              <Dialog.Title className="mobile-lab-sheet-title">{title}</Dialog.Title>
              <span aria-hidden="true" />
              <Dialog.Description className="sr-only">{description}</Dialog.Description>
            </header>
            <div className="mobile-lab-sheet-content">{children}</div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const workspaceName = "Fieldnotes";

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
        <Dialog.Close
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
        </Dialog.Close>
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
      title="Customize"
      description={customizeDescription}
    >
      <DestinationOrderList />
    </NavigationSheet>
  );
}
