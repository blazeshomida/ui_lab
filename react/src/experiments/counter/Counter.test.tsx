import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { Counter } from "./Counter";

describe("Counter experiment", () => {
  it("renders its initial state and an actual button", () => {
    const markup = renderToStaticMarkup(<Counter />);

    expect(markup).toContain("<button");
    expect(markup).toContain(">Count: 0</button>");
  });
});
