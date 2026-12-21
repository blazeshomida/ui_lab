import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vite-plus/test";

import { router } from "@/router";

import indexHtml from "../index.html?raw";
import manifestText from "../public/manifest.webmanifest?raw";
import { basePath, routerBasepath, storageKey, templateName } from "./app-path";
import { TasksProvider } from "./TasksProvider";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function render(path: string) {
  const instance = createRouter({
    routeTree: router.routeTree,
    basepath: routerBasepath,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await instance.load();
  return renderToStaticMarkup(
    <TasksProvider>
      <RouterProvider router={instance} />
    </TasksProvider>,
  );
}

describe("the template's path", () => {
  it("is the same in the manifest, the router and the storage key", () => {
    const manifest: unknown = JSON.parse(manifestText);
    if (!isRecord(manifest)) throw new Error("The manifest isn't an object.");
    expect(basePath).toBe(`/templates/${templateName}/`);
    expect(manifest["id"]).toBe(basePath);
    expect(manifest["scope"]).toBe(basePath);
    expect(manifest["start_url"]).toBe(basePath);
    expect(manifest["display"]).toBe("standalone");
    expect(routerBasepath).toBe(`/templates/${templateName}`);
    expect(storageKey).toBe(`ui-lab:templates/${templateName}:tasks`);
  });

  it("asks iOS for a full-screen layout and links the manifest under the template's path", () => {
    const html = indexHtml;
    expect(html).toContain("viewport-fit=cover");
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style"');
    expect(html).toContain('href="%BASE_URL%manifest.webmanifest"');
    expect(html).toContain('href="%BASE_URL%apple-touch-icon.png"');
  });

  it.each([
    [`${routerBasepath}/`, "Inbox"],
    [`${routerBasepath}/today`, "Today"],
  ])("renders %s as the %s list", async (path, list) => {
    const html = await render(path);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${list}</h1>`));
    expect(html).toContain(`Nothing in ${list} yet.`);
  });
});
