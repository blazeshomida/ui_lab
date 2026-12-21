# UI Lab

An independent, code-driven playground for exploring UI, interaction, motion, responsive layouts and data visualization. Experiments can inform other projects, but this repository is neither a production application nor a component registry.

The initial environment is a React SPA in [`web/`](web/README.md). Keep other technologies in separate environments if concrete experiments need them.

[`templates/`](templates/index.html) holds working todo apps that try different interactions and looks. Each is its own app with its own preset, served at `/templates/<name>/` and meant to be tried from an iPhone's Home Screen. [`templates/base/`](templates/base) is the starting point: default shadcn, tasks in Inbox and Today, saved in the browser. [`templates/linear/`](templates/linear) copies it with the Luma preset and a copy of the lab's Linear-style mobile navigation.

## Getting started

Use Node 24 and pnpm 11.25.0.

The repository root is a pnpm workspace with one lockfile, so install from the root:

```sh
pnpm install --frozen-lockfile
cd web
pnpm dev
```

Run `pnpm run ready` from `web/`, or from the root for every workspace package, for formatting, linting, type checking, tests and a production build.

## Hosting

Vercel uses [`vercel.json`](vercel.json): it installs with the root lockfile, runs `pnpm build` and publishes `dist`. From the repository root, `pnpm build` builds every workspace package and assembles `dist/` with the lab at `/`, the templates index at `/templates/` and each template at `/templates/<name>/`. Rewrites send paths that are not files to the right app's `index.html`, so reloading a deep link such as `/experiments/mobile-navigation/settings` or `/templates/base/today` opens that app instead of a 404.

The Vercel project's Root Directory must be the repository root for the templates to deploy. With it set to `web`, the same build command builds only the lab, into `web/dist`.

## GitHub Actions

**Ready** runs on pull requests and pushes to `main`, and can also be run manually. It installs the locked dependencies, runs every package's readiness checks and assembles `dist/` without changing files. **Navigation browser** and **Templates browser** run Playwright against the lab's navigation experiments and each template when their files change.

**Format** is manual-only. Select a trusted repository branch in Actions, then run it to format tracked files in `web/` and `templates/`, verify them, and commit changes to that branch if necessary. It uses the workflow token, respects branch protections, and never force-pushes. Run **Ready** on the resulting commit if GitHub does not automatically trigger checks for the bot's push. The manual workflows become available once their definitions are on the default branch.

## Experiments

Keep each experiment and its variations, fixtures, styles and notes together in `web/src/experiments/`. Register routes in `web/src/router.tsx` as needed. The initial counter is a toolchain smoke example, not a requirement for future experiments.

Use local or generated mock data. Add specialized libraries and extract common infrastructure only when actual experiments justify them.
