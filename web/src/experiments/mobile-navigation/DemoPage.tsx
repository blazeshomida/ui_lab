import type { DestinationId } from "./destinations";

import { destinations } from "./destinations";
import { PartialSheet } from "./NavigationSheets";

const pageDetails = {
  home: {
    description: "Your workspace at a glance.",
    items: ["Review project notes", "Plan the week", "Organize references"],
  },
  inbox: {
    description: "Notes waiting for your attention.",
    items: ["Design review", "Draft feedback", "New reference"],
  },
  activity: {
    description: "Recent changes in your workspace.",
    items: ["Updated project notes", "Added a reference", "Archived a draft"],
  },
  search: {
    description: "Explore your workspace.",
    items: ["Research notes", "Design sketches", "Project briefs"],
  },
  settings: {
    description: "Workspace preferences and sheet examples.",
    items: ["Profile", "Notifications", "Workspace"],
  },
} satisfies Record<DestinationId, { description: string; items: string[] }>;

export function MobileDemoPage({ id }: { id: DestinationId }) {
  const destination = destinations.find((item) => item.id === id);
  const details = pageDetails[id];

  return (
    <section className="mobile-lab-page">
      <h1>{destination?.label}</h1>
      <p>{details.description}</p>
      {id === "search" && (
        <label className="mobile-lab-field">
          Search notes
          <input type="search" placeholder="Search workspace" />
        </label>
      )}
      {id === "settings" && (
        <div className="mobile-lab-settings">
          <PartialSheet />
          <PartialSheet long />
        </div>
      )}
      <ul className="mobile-lab-items">
        {Array.from({ length: id === "home" ? 15 : details.items.length }, (_, index) => {
          const item = details.items[index % details.items.length];
          return (
            <li key={index}>
              <span className="mobile-lab-item-mark" aria-hidden="true" />
              <span>{item}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
