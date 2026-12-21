import type { UserConfig } from "vite-plus";

import { outputPatterns, testPatterns } from "./patterns.ts";

type LintOptions = NonNullable<UserConfig["lint"]>;

const plugins = [
  "eslint",
  "typescript",
  "unicorn",
  "oxc",
  "react",
  "jsx-a11y",
] satisfies LintOptions["plugins"];

export const lint = {
  plugins,
  categories: {
    correctness: "error",
    suspicious: "error",
    perf: "warn",
  },
  ignorePatterns: outputPatterns,
  jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
  rules: {
    "react/react-in-jsx-scope": "off",
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { allowConstantExport: true }],
    "vite-plus/prefer-vite-plus-imports": "error",
  },
  options: {
    reportUnusedDisableDirectives: "error",
    typeAware: true,
    typeCheck: true,
  },
  overrides: [
    {
      files: testPatterns,
      plugins: [...plugins, "vitest"],
      env: { vitest: true },
    },
  ],
} satisfies LintOptions;
