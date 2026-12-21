import type { DestinationId } from "./destinations";

import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { ArrowUpRight, ChevronRight, ChevronsUpDown, CircleDot, LogOut } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";

import { DestinationOrderList } from "./CustomizeTabs";
import { basePath, destinations } from "./destinations";
import {
  appearanceLabels,
  isAppearance,
  useAppearance,
  usePortalContainer,
} from "./experiment-context";
import { WorkspaceAvatar, WorkspaceSheet, workspaceName } from "./NavigationSheets";
import {
  groupClass,
  floatingClass,
  menuLinkFocusClass,
  rowClass,
  rowIconClass,
  rowLabelClass,
  rowMutedIconClass,
  rowValueClass,
  sectionLabelClass,
} from "./styles";

const pageItems = {
  inbox: { label: "Waiting for you", items: ["Design review", "Draft feedback", "New reference"] },
  reviews: { label: "Requested", items: ["Navigation prototype", "Visual review"] },
  "my-issues": {
    label: "Assigned to you",
    items: ["Refine floating navigation", "Check sheet transitions", "Improve keyboard focus"],
  },
  search: { label: "Recent searches", items: ["Research notes", "Design sketches"] },
} satisfies Partial<Record<DestinationId, { label: string; items: string[] }>>;

const pageClass = "mobile-lab-page pt-1 pb-7";
const emptyClass = "mobile-lab-empty px-3 py-6 text-center text-sm text-muted-foreground";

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
      <h2 className={cn("mobile-lab-section-label mt-6 mb-2.5", sectionLabelClass)}>{label}</h2>
      <ul className={cn("mobile-lab-items", groupClass)}>
        {Array.from({ length: repeat ?? items.length }, (_, index) => (
          <li key={index} className={rowClass()}>
            <CircleDot aria-hidden="true" className={rowMutedIconClass} />
            <span className={rowLabelClass}>{items[index % items.length]}</span>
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
      <section className={pageClass}>
        <p className={emptyClass}>{destination.empty}</p>
      </section>
    );
  }

  return (
    <section className={pageClass}>
      {id === "search" && (
        <Input
          type="search"
          className="mobile-lab-search mt-4"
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
    <DropdownMenu>
      <DropdownMenuTrigger
        className={rowClass("default", { interactive: true })}
        aria-label={`Display: ${appearanceLabels[appearance]}`}
      >
        <span className={rowLabelClass}>Display</span>
        <span className={rowValueClass}>{appearanceLabels[appearance]}</span>
        <ChevronsUpDown aria-hidden="true" className={rowMutedIconClass} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        container={container}
        side="bottom"
        align="end"
        sideOffset={6}
        className={cn("mobile-lab-menu w-auto", floatingClass)}
      >
        <DropdownMenuRadioGroup
          value={appearance}
          onValueChange={(value) => {
            if (isAppearance(value)) setAppearance(value);
          }}
        >
          {(["system", "light", "dark"] as const).map((value) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              closeOnClick
              className={menuLinkFocusClass}
            >
              {appearanceLabels[value]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const demoLinks = ["Rate Fieldnotes", "Send feedback", "Support", "Privacy"] as const;

function SettingsPage() {
  return (
    <section className={cn("mobile-lab-settings grid gap-4 pt-4", pageClass)}>
      <div className={groupClass}>
        <WorkspaceSheet
          trigger={
            <button
              type="button"
              className={rowClass("default", { interactive: true })}
              aria-label={`Workspace: ${workspaceName}`}
            >
              <span className={rowLabelClass}>Workspace</span>
              <span className={rowValueClass}>
                <WorkspaceAvatar />
                {workspaceName}
              </span>
              <ChevronsUpDown aria-hidden="true" className={rowMutedIconClass} />
            </button>
          }
        />
      </div>
      <div className={groupClass}>
        <Link
          to={`${basePath}/settings/notifications`}
          className={rowClass("default", { interactive: true })}
        >
          <span className={rowLabelClass}>Notifications</span>
          <ChevronRight aria-hidden="true" className={rowMutedIconClass} />
        </Link>
        <DisplayRow />
        <Link
          to={`${basePath}/settings/tabs`}
          className={rowClass("default", { interactive: true })}
        >
          <span className={rowLabelClass}>Customize tabs</span>
          <ChevronRight aria-hidden="true" className={rowMutedIconClass} />
        </Link>
      </div>
      {/* Placeholders for the reference's outbound links; nothing to open in a demo. */}
      <div className={groupClass}>
        {demoLinks.map((label) => (
          <button
            key={label}
            type="button"
            className={rowClass("default", { interactive: true })}
            disabled
          >
            <span className={rowLabelClass}>{label}</span>
            <ArrowUpRight aria-hidden="true" className={rowMutedIconClass} />
          </button>
        ))}
      </div>
      <div className={groupClass}>
        <button
          type="button"
          className={rowClass("default", { interactive: true }, "text-destructive")}
          disabled
        >
          <span className={rowLabelClass}>Log out</span>
          <LogOut aria-hidden="true" className={rowIconClass} />
        </button>
      </div>
      <p className="mobile-lab-footer pt-4 pb-2 text-center text-sm text-muted-foreground">
        Fieldnotes demo · UI Lab
      </p>
    </section>
  );
}

export function MobileCustomizeTabsPage() {
  return (
    <section className={pageClass}>
      <DestinationOrderList />
    </section>
  );
}

export function MobileNotificationsPage() {
  return (
    <section className={pageClass}>
      <p className={emptyClass}>Notification preferences will appear here.</p>
    </section>
  );
}
