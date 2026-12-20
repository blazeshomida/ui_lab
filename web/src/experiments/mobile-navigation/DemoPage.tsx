import type { DestinationId } from "./destinations";

import { Menu } from "@base-ui/react/menu";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, ChevronRight, ChevronsUpDown, CircleDot, LogOut } from "lucide-react";

import { DestinationOrderList } from "./CustomizeTabs";
import { basePath, destinations } from "./destinations";
import {
  appearanceLabels,
  isAppearance,
  useAppearance,
  usePortalContainer,
} from "./experiment-context";
import {
  FullSheetExample,
  PartialSheetExample,
  WorkspaceAvatar,
  WorkspaceSheet,
  workspaceName,
} from "./NavigationSheets";

const pageItems = {
  inbox: { label: "Waiting for you", items: ["Design review", "Draft feedback", "New reference"] },
  reviews: { label: "Requested", items: ["Navigation prototype", "Visual review"] },
  "my-issues": {
    label: "Assigned to you",
    items: ["Refine floating navigation", "Check sheet transitions", "Improve keyboard focus"],
  },
  search: { label: "Recent searches", items: ["Research notes", "Design sketches"] },
} satisfies Partial<Record<DestinationId, { label: string; items: string[] }>>;

function hasItems(id: DestinationId): id is keyof typeof pageItems {
  return Object.hasOwn(pageItems, id);
}

function ItemList({
  label,
  items,
  repeat,
}: {
  label: string;
  items: string[];
  repeat?: number | undefined;
}) {
  return (
    <>
      <h2 className="mobile-lab-section-label">{label}</h2>
      <ul className="mobile-lab-items mobile-lab-group">
        {Array.from({ length: repeat ?? items.length }, (_, index) => (
          <li key={index} className="mobile-lab-row">
            <CircleDot aria-hidden="true" className="mobile-lab-row-mark" />
            <span>{items[index % items.length]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

// The layout renders the page title. Destinations without mock content show
// an empty state, so every route in More leads somewhere real.
export function MobileDemoPage({ id }: { id: DestinationId }) {
  const destination = destinations.find((item) => item.id === id);

  if (id === "settings") return <SettingsPage />;
  if (destination && "empty" in destination) {
    return (
      <section className="mobile-lab-page">
        <p className="mobile-lab-empty">{destination.empty}</p>
      </section>
    );
  }

  return (
    <section className="mobile-lab-page">
      {id === "search" && (
        <input
          type="search"
          className="mobile-lab-search"
          placeholder="Search workspace"
          aria-label="Search workspace"
        />
      )}
      {hasItems(id) && <ItemList {...pageItems[id]} repeat={id === "inbox" ? 15 : undefined} />}
    </section>
  );
}

function DisplayRow() {
  const [appearance, setAppearance] = useAppearance();
  const container = usePortalContainer();

  return (
    <Menu.Root>
      <Menu.Trigger
        className="mobile-lab-row"
        aria-label={`Display: ${appearanceLabels[appearance]}`}
      >
        <span>Display</span>
        <span className="mobile-lab-row-value">{appearanceLabels[appearance]}</span>
        <ChevronsUpDown aria-hidden="true" className="mobile-lab-row-chevron" />
      </Menu.Trigger>
      <Menu.Portal container={container}>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          className="mobile-lab-popover-positioner"
        >
          <Menu.Popup className="mobile-lab-popover mobile-lab-menu">
            <Menu.RadioGroup
              value={appearance}
              onValueChange={(value) => {
                if (isAppearance(value)) setAppearance(value);
              }}
            >
              {(["light", "dark", "system"] as const).map((value) => (
                <Menu.RadioItem
                  key={value}
                  value={value}
                  closeOnClick
                  className="mobile-lab-menu-link"
                >
                  <span>{appearanceLabels[value]}</span>
                  <Menu.RadioItemIndicator>
                    <Check aria-hidden="true" size={17} />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const demoLinks = ["Rate Fieldnotes", "Send feedback", "Support", "Privacy"] as const;

function SettingsPage() {
  return (
    <section className="mobile-lab-page mobile-lab-settings">
      <div className="mobile-lab-group">
        <WorkspaceSheet
          trigger={
            <button
              type="button"
              className="mobile-lab-row"
              aria-label={`Workspace: ${workspaceName}`}
            >
              <span>Workspace</span>
              <span className="mobile-lab-row-value">
                <WorkspaceAvatar />
                {workspaceName}
              </span>
              <ChevronsUpDown aria-hidden="true" className="mobile-lab-row-chevron" />
            </button>
          }
        />
      </div>
      <div className="mobile-lab-group">
        <Link to={`${basePath}/settings/notifications`} className="mobile-lab-row">
          <span>Notifications</span>
          <ChevronRight aria-hidden="true" className="mobile-lab-row-chevron" />
        </Link>
        <DisplayRow />
        <Link to={`${basePath}/settings/tabs`} className="mobile-lab-row">
          <span>Customize tabs</span>
          <ChevronRight aria-hidden="true" className="mobile-lab-row-chevron" />
        </Link>
      </div>
      <h2 className="mobile-lab-section-label">Presentation examples</h2>
      <div className="mobile-lab-group">
        <FullSheetExample />
        <PartialSheetExample />
        <PartialSheetExample long />
      </div>
      {/* Placeholders for the reference's outbound links; nothing to open in a demo. */}
      <div className="mobile-lab-group">
        {demoLinks.map((label) => (
          <button key={label} type="button" className="mobile-lab-row" disabled>
            <span>{label}</span>
            <ArrowUpRight aria-hidden="true" className="mobile-lab-row-chevron" />
          </button>
        ))}
      </div>
      <div className="mobile-lab-group">
        <button type="button" className="mobile-lab-row mobile-lab-row-destructive" disabled>
          <span>Log out</span>
          <LogOut aria-hidden="true" />
        </button>
      </div>
      <p className="mobile-lab-footer">Fieldnotes demo · UI Lab</p>
    </section>
  );
}

export function MobileCustomizeTabsPage() {
  return (
    <section className="mobile-lab-page">
      <DestinationOrderList />
    </section>
  );
}

export function MobileNotificationsPage() {
  return (
    <section className="mobile-lab-page">
      <p className="mobile-lab-empty">Notification preferences will appear here.</p>
    </section>
  );
}
