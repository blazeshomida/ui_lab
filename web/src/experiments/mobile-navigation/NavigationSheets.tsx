import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactElement, ReactNode, RefObject } from "react";

import { Dialog } from "@base-ui/react/dialog";
import {
  Check,
  ChevronRight,
  FilePenLine,
  NotebookPen,
  PanelBottom,
  PanelBottomOpen,
  Plus,
  Rows3,
  X,
} from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

import { DestinationOrderList } from "./CustomizeTabs";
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

const createActions = [
  { label: "New note", icon: NotebookPen },
  { label: "New draft", icon: FilePenLine },
] as const;

export function CreateSheet() {
  return (
    <NavigationSheet
      trigger={
        <Button className="mobile-lab-create mobile-lab-glass" size="icon-lg" aria-label="Create">
          <Plus aria-hidden="true" />
        </Button>
      }
      variant="partial"
      title="Create"
      description="Choose what to add to your workspace. Demo actions only."
    >
      <div className="mobile-lab-group">
        {createActions.map(({ label, icon: Icon }) => (
          // Mock actions dismiss the sheet; nothing is written.
          <Dialog.Close
            key={label}
            render={<button type="button" className="mobile-lab-row" aria-label={label} />}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </Dialog.Close>
        ))}
      </div>
    </NavigationSheet>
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
      description="The order of destinations. The first three appear in the bar."
    >
      <DestinationOrderList />
    </NavigationSheet>
  );
}

interface SheetRowProps extends ComponentProps<"button"> {
  icon: LucideIcon;
  label: string;
}

function SheetRow({ icon: Icon, label, ...props }: SheetRowProps) {
  // Dialog.Trigger merges its props and ref through the rendered element.
  return (
    <button type="button" className="mobile-lab-row" {...props}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
      <ChevronRight aria-hidden="true" className="mobile-lab-row-chevron" />
    </button>
  );
}

export function FullSheetExample() {
  return (
    <NavigationSheet
      trigger={<SheetRow icon={PanelBottomOpen} label="Full-screen sheet" />}
      variant="full"
      title="New note"
      description="A full-height mock composer. Nothing is saved."
    >
      <label className="mobile-lab-field">
        Title
        <input placeholder="Untitled note" />
      </label>
      <label className="mobile-lab-field">
        Note
        <textarea rows={6} placeholder="Write something…" />
      </label>
    </NavigationSheet>
  );
}

export function PartialSheetExample({ long = false }: { long?: boolean }) {
  return (
    <NavigationSheet
      trigger={
        <SheetRow
          icon={long ? Rows3 : PanelBottom}
          label={long ? "Long partial sheet" : "Partial-height sheet"}
        />
      }
      variant="partial"
      title={long ? "Workspace details" : "Compact sheet"}
      description={
        long ? "Scroll the details without moving the sheet." : "A compact, content-sized surface."
      }
    >
      {long ? (
        <ul className="mobile-lab-group">
          {Array.from({ length: 24 }, (_, index) => (
            <li key={index} className="mobile-lab-row">
              Workspace detail {index + 1}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mobile-lab-sheet-text">
          A content-sized example. It rests at the bottom and keeps its height while it moves.
        </p>
      )}
    </NavigationSheet>
  );
}
