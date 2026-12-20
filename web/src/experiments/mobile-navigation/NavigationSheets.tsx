import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { Dialog } from "@base-ui/react/dialog";
import {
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

import { usePortalContainer } from "./portal-container";

interface NavigationSheetProps {
  trigger: ReactElement;
  variant: "full" | "partial";
  title: string;
  description: string;
  children: ReactNode;
}

function NavigationSheet({ trigger, variant, title, description, children }: NavigationSheetProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const container = usePortalContainer();

  return (
    <Dialog.Root>
      <Dialog.Trigger render={trigger} />
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="mobile-lab-sheet-backdrop" data-mobile-backdrop={variant} />
        <Dialog.Viewport className="mobile-lab-sheet-viewport">
          <Dialog.Popup
            ref={popupRef}
            initialFocus={popupRef}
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
      title={long ? "Workspace details" : "Appearance"}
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
          Use the appearance button beside the page title. This example does not save preferences.
        </p>
      )}
    </NavigationSheet>
  );
}
