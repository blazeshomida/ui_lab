import { Circle, Square, Triangle, Star } from "lucide-react";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Header } from "./Header";
import { Layout } from "./Layout";
import { toggleHidden } from "./navigation-preferences";
import { NavigationEditor } from "./NavigationEditor";
import { TabBar } from "./TabBar";

const destinations = [
  { id: "alpha", label: "Alpha", icon: Circle },
  { id: "beta", label: "Beta", icon: Square },
  { id: "gamma", label: "Gamma", icon: Triangle },
  { id: "delta", label: "Delta", icon: Star },
] as const;
const preferences = { visible: destinations.map((destination) => destination.id), hidden: [] };
const noop = () => {};

describe("reusable navigation composition", () => {
  it("renders a different app catalog and supplied links, without Todo context or router", () => {
    const html = renderToStaticMarkup(
      <Layout
        dark={false}
        portalContainer={createRef<HTMLDivElement>()}
        header={
          <Header
            title="Library"
            leading={<a href="/back">Back</a>}
            trailing={<button>Options</button>}
          />
        }
        footer={
          <TabBar
            destinations={destinations}
            destination={destinations[3]}
            appName="Library"
            renderLink={(destination, props) => (
              <a href={`/${destination.id}`} {...props}>
                {props.children}
              </a>
            )}
            onSelect={noop}
            subscribeToNavigation={() => noop}
          />
        }
      >
        <p>Content</p>
      </Layout>,
    );
    expect(html).toContain("<header");
    expect(html).toContain("<main");
    expect(html).toContain("<footer");
    expect(html).toContain('href="/alpha"');
    // Delta lives under More, whose menu renders only while open.
    expect(html).not.toContain('href="/delta"');
    expect(html).toContain("current destination: Delta");
    expect(html).not.toContain('aria-label="Create"');
    expect(html).not.toContain('aria-label="Customize tabs"');
  });

  it("renders a supplied catalog with the three-visible floor and hidden marker", () => {
    const html = renderToStaticMarkup(
      <NavigationEditor
        destinations={destinations}
        preferences={toggleHidden(preferences, "delta")}
        onChange={noop}
        onReset={noop}
        container={createRef<HTMLDivElement>()}
      />,
    );
    expect(html).toContain('aria-label="Show Delta"');
    expect(html).toContain('data-list-break="hidden"');
    expect(html).toContain('data-floor-blocked="false"');
    expect(html).toContain('aria-label="Hide Alpha"');
    expect(html).not.toContain("Inbox");
  });
});
