# Agent instructions

## Project and boundaries

UI Lab is an independent playground for general UI, interaction, motion and visualization experiments. The initial SPA is in `web/`; keep it client-side and deployment-agnostic. The repository root is a pnpm workspace: the lab is served at `/` and each todo template in `templates/` at `/templates/<name>/`. Do not assume experiments must become reusable components or impose one design system on them.

- The root `package.json`, `pnpm-workspace.yaml` and `pnpm-lock.yaml` own the workspace, the pnpm version, the Vite+ catalog and the single lockfile. Root scripts only delegate to workspace packages.
- `vercel.json` owns the hosting build: install with the root lockfile, run `pnpm build`, publish `dist`, and send each app's unknown paths to that app's `index.html` for deep links. From the root, `pnpm build` builds every package and `scripts/collect-dist.mjs` puts the lab at `dist/`, `templates/index.html` at `dist/templates/` and each template at `dist/templates/<name>/`. App code stays host-agnostic.
- `templates/` holds working todo apps, distinct from the lab's one-off experiments. `templates/base/` is default shadcn (Base Vega, neutral, Inter, Lucide) with the lab's tooling; a new template starts as a copy of it and owns everything it copies, including its preset, components and tests. `templates/linear/` adds the lab's Luma preset and its own navigation components in `src/components/navigation/` and Todo-specific composition in `src/nav/`, derived from `web/src/experiments/mobile-navigation/`; the two copies don't track each other. Share nothing between templates until a larger piece is worth extracting.
- A template's path comes from `templateName` in its `src/app-path.ts` (Vite `base`, router `basepath`, storage key) and is repeated in `public/manifest.webmanifest` (`id`, `scope`, `start_url`); `app-path.test.tsx` checks they agree. When copying a template, change the folder, `templateName`, the manifest, the Home Screen title and icons, the package name, and add it to `templates/index.html`, to the lab home page's template links in `web/src/App.tsx` and to the Templates browser workflow.
- `web/src/experiments/` owns independent experiments, variations, fixtures, styles and tests. Keep implementation details local.
- `web/src/router.tsx` owns code-based route definitions. Avoid a registration framework until actual experiments justify it.
- `web/src/index.css` and `web/components.json` own Tailwind and the initial shadcn theme. Base UI primitives are optional for experiments.
- `web/vite.config.ts` composes configuration owned by `web/tooling/`. Preserve the generator's minimal Vite+ compatibility catalog and override, strict TypeScript and stable Babel React Compiler in inference mode.
- Keep generated dependencies, build output and coverage out of Git. Do not commit private datasets, credentials or local environment files.

## Shared engineering guidance

Read relevant `skills/<name>/SKILL.md` entrypoints and pertinent references from [Skills at the reviewed revision](https://github.com/blazeshomida/skills/tree/8ee7f5a5dc002128ae4e840c2270dc40761e2729/skills). This is the revision used by the React starter and PropFit under the [approved reference-policy scope](https://github.com/blazeshomida/skills/blob/1268008a2dbf7adb23b33672825ab3c1d9b71afe/docs/migration/2026-12-14-authority-transition.md). Native installation is optional. If unavailable, follow local essentials and report material gaps.

| Work | Skills |
| --- | --- |
| Planning and decisions | grilling, linear-planning |
| Setup and dependencies | project-setup, dependency-management, ci-cd |
| JavaScript and TypeScript | javascript, typescript, code-safety |
| Design and code organization | software-design, web-ui, accessibility, interaction-design, visual-design, data-visualization |
| Testing and review | testing, debugging, code-review |
| Git and integration | git-commit, git-worktree, pull-request |

## Commands

Use the declared pnpm version and Node 24. Install from the repository root; run the other commands from `web/` or a template's folder, or `pnpm build` and `pnpm run ready` from the root to run them in every workspace package and assemble `dist/`.

| Task | Command |
| --- | --- |
| Install (root) | `pnpm install --frozen-lockfile` |
| Development | `pnpm dev` |
| Format | `pnpm exec vp fmt` |
| Check | `pnpm exec vp check` |
| Type check | `pnpm typecheck` |
| Tests | `pnpm test` |
| Build | `pnpm build` |
| All readiness checks | `pnpm run ready` |

## Working rules

- Inspect the current repository and actual contracts before editing. Preserve user work.
- Prefer simple, correct, cohesive implementations; add dependencies, shared infrastructure or cross-experiment conventions only when concrete needs justify them.
- Preserve strict TypeScript. Fix types and narrow untrusted values rather than using unsafe casts, suppressions or weakened checks.
- Use scoped commit and PR titles in the format `tag(scope): gitmoji imperative title`. Use meaningful commits and cohesive PRs.
- Keep PR CI read-only. The manually dispatched formatter may commit only tracked formatting changes on the selected trusted branch after readiness checks. Never use privileged PR-target automation or force-push to bypass protections.
- Verify with appropriate local checks and representative interaction evidence. Report the exact revision, actual checks, limitations and follow-ups. Do not merge, publish, deploy, rewrite published history or delete branches without applicable authorization.
