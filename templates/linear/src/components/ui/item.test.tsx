import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Item, ItemActions, ItemContent, ItemFooter, ItemHeader, ItemTitle } from "./item";

describe("Item composition", () => {
  it("supports full-width header and footer alongside a content row", () => {
    const html = renderToStaticMarkup(
      <Item>
        <ItemHeader>Header</ItemHeader>
        <ItemContent>
          <ItemTitle>Content</ItemTitle>
        </ItemContent>
        <ItemActions>Actions</ItemActions>
        <ItemFooter>Footer</ItemFooter>
      </Item>,
    );
    expect(html).toMatch(/<div[^>]*class="[^"]*\bflex-wrap\b[^>]*>/);
    expect(html).not.toContain("flex-nowrap");
    expect(html).toMatch(/data-slot="item-header" class="[^"]*\bbasis-full\b/);
    expect(html).toMatch(/data-slot="item-footer" class="[^"]*\bbasis-full\b/);
  });
});
