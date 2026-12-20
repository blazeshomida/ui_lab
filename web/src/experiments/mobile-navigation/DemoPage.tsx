import type { DestinationId } from "./destinations";

import { CircleDot } from "lucide-react";

import { FullSheetExample, PartialSheetExample } from "./NavigationSheets";

const pageDetails = {
  home: {
    label: "Workspace",
    items: ["Review project notes", "Plan the week", "Organize references"],
  },
  inbox: {
    label: "Waiting for you",
    items: ["Design review", "Draft feedback", "New reference"],
  },
  activity: {
    label: "Recent changes",
    items: ["Updated project notes", "Added a reference", "Archived a draft"],
  },
  search: {
    label: "Recent searches",
    items: ["Research notes", "Design sketches", "Project briefs"],
  },
  settings: {
    label: "Preferences",
    items: ["Profile", "Notifications", "Workspace"],
  },
} satisfies Record<DestinationId, { label: string; items: string[] }>;

// The layout renders the page title beside the appearance control.
export function MobileDemoPage({ id }: { id: DestinationId }) {
  const details = pageDetails[id];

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
      {id === "settings" && (
        <>
          <h2 className="mobile-lab-section-label">Presentation examples</h2>
          <div className="mobile-lab-group">
            <FullSheetExample />
            <PartialSheetExample />
            <PartialSheetExample long />
          </div>
        </>
      )}
      <h2 className="mobile-lab-section-label">{details.label}</h2>
      <ul className="mobile-lab-items mobile-lab-group">
        {Array.from({ length: id === "home" ? 15 : details.items.length }, (_, index) => {
          const item = details.items[index % details.items.length];
          return (
            <li key={index} className="mobile-lab-row">
              <CircleDot aria-hidden="true" className="mobile-lab-row-mark" />
              <span>{item}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
