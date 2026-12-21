// Copies the lab's build into the root dist/, the folder vercel.json publishes.
// When the Vercel project's Root Directory is still web/, `pnpm build` runs web's own
// build and dist/ resolves to web/dist, so the same vercel.json works either way.
import { cpSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
cpSync("web/dist", "dist", { recursive: true });
