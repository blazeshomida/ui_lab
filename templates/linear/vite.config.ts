import { defineConfig, lazyPlugins } from "vite-plus";

import { basePath } from "./src/app-path.ts";
import { fmt } from "./tooling/format.ts";
import { lint } from "./tooling/lint.ts";
import { createPlugins } from "./tooling/plugins.ts";
import { test } from "./tooling/test.ts";

export default defineConfig({
  base: basePath,
  fmt,
  lint,
  test,
  resolve: { tsconfigPaths: true },
  plugins: lazyPlugins(createPlugins),
});
