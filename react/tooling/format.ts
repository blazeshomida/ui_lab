import type { UserConfig } from "vite-plus";

import { outputPatterns } from "./patterns.ts";

export const fmt = {
  ignorePatterns: outputPatterns,
  sortImports: {
    customGroups: [
      {
        groupName: "project-alias",
        elementNamePattern: ["@/**"],
      },
    ],
    groups: [
      "type-import",
      ["value-builtin", "value-external"],
      "project-alias",
      ["value-parent", "value-sibling", "value-index"],
      "unknown",
    ],
  },
  sortTailwindcss: {
    functions: ["clsx", "cn", "cva"],
    stylesheet: "src/index.css",
  },
} satisfies NonNullable<UserConfig["fmt"]>;
