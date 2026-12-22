import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { TemplateLinks } from "./App";

describe("Home page template links", () => {
  it("links each template and the templates index with plain anchors", () => {
    const markup = renderToStaticMarkup(<TemplateLinks />);

    expect(markup).toContain('href="/templates/base/"');
    expect(markup).toContain('href="/templates/linear/"');
    expect(markup).toContain('href="/templates/"');
    expect(markup.match(/<a /g)).toHaveLength(3);
  });
});
