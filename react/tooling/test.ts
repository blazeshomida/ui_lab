import type { UserConfig } from "vite-plus";

import { testPatterns } from "./patterns.ts";

export const test = {
  include: testPatterns,
} satisfies NonNullable<UserConfig["test"]>;
