/**
 * The template's folder under templates/. Its URL path, Home Screen scope and
 * storage key all come from this name; public/manifest.webmanifest repeats the
 * path, and app-path.test.ts checks that the two agree.
 */
export const templateName = "linear";

/** Where the template is served, with a trailing slash, as Vite's `base` expects. */
export const basePath = `/templates/${templateName}/`;

/** The same path without the trailing slash, as TanStack Router's `basepath` expects. */
export const routerBasepath = basePath.slice(0, -1);

/** Every app shares one origin, so each template keeps its tasks under its own key. */
export const storageKey = `ui-lab:templates/${templateName}:tasks`;
