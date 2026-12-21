// Puts every app's build into the root dist/, the folder vercel.json publishes:
// the lab at /, the templates index at /templates/ and each template at /templates/<name>/.
// When the Vercel project's Root Directory is still web/, `pnpm build` runs only the lab's
// build and dist/ resolves to web/dist, so the templates aren't deployed until it moves.
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
cpSync("web/dist", "dist", { recursive: true });
cpSync("templates/index.html", "dist/templates/index.html");

for (const entry of readdirSync("templates", { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const build = `templates/${entry.name}/dist`;
  if (!existsSync(build)) throw new Error(`${build} is missing; build the template first.`);
  cpSync(build, `dist/templates/${entry.name}`, { recursive: true });
}
