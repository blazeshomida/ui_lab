import type { ReactElement, ReactNode } from "react";

import { Dialog } from "@base-ui/react/dialog";
import { Plus, X } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";

interface NavigationSheetProps {
  trigger: ReactElement;
  variant: "full" | "partial";
  title: string;
  description: string;
  children: ReactNode;
}

function NavigationSheet({ trigger, variant, title, description, children }: NavigationSheetProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog.Root>
      <Dialog.Trigger render={trigger} />
      <Dialog.Portal>
        <Dialog.Backdrop className="mobile-lab-sheet-backdrop" />
        <Dialog.Viewport className="mobile-lab-sheet-viewport">
          <Dialog.Popup
            ref={popupRef}
            initialFocus={popupRef}
            className="mobile-lab-sheet"
            data-mobile-sheet={variant}
          >
            <header className="mobile-lab-sheet-header">
              <div>
                <Dialog.Title className="mobile-lab-sheet-title">{title}</Dialog.Title>
                <Dialog.Description className="mobile-lab-sheet-description">
                  {description}
                </Dialog.Description>
              </div>
              <Dialog.Close
                render={<Button variant="ghost" size="icon-lg" className="mobile-lab-close" />}
                aria-label="Close sheet"
              >
                <X aria-hidden="true" />
              </Dialog.Close>
            </header>
            <div className="mobile-lab-sheet-content">{children}</div>
            <footer className="mobile-lab-sheet-footer">
              <Dialog.Close render={<Button variant="outline" className="mobile-lab-done" />}>
                Done
              </Dialog.Close>
            </footer>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ComposerSheet() {
  return (
    <NavigationSheet
      trigger={
        <Button className="mobile-lab-create" size="icon-lg" aria-label="Create">
          <Plus aria-hidden="true" />
        </Button>
      }
      variant="full"
      title="New note"
      description="Capture a thought for your workspace."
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

export function PartialSheet({ long = false }: { long?: boolean }) {
  return (
    <NavigationSheet
      trigger={
        <Button variant="outline" className="mobile-lab-example-trigger">
          {long ? "Open long sheet" : "Open partial sheet"}
        </Button>
      }
      variant="partial"
      title={long ? "Workspace details" : "Appearance"}
      description={
        long ? "Scroll the details without moving the sheet." : "A compact, content-sized surface."
      }
    >
      {long ? (
        <ul className="mobile-lab-sheet-list">
          {Array.from({ length: 24 }, (_, index) => (
            <li key={index}>Workspace detail {index + 1}</li>
          ))}
        </ul>
      ) : (
        <p>Follow the system appearance. This example does not save preferences.</p>
      )}
    </NavigationSheet>
  );
}
