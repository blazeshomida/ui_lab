# UI Lab

An independent, code-driven playground for exploring UI, interaction, motion, responsive layouts and data visualization. Experiments can inform other projects, but this repository is neither a production application nor a component registry.

The initial environment is a React SPA in [`web/`](web/README.md). Keep other technologies in separate environments if concrete experiments need them.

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

Vercel uses [`vercel.json`](vercel.json): it installs with the root lockfile, runs `pnpm build` and publishes `dist`. From the repository root, `pnpm build` builds every workspace package and copies `web/dist` to `dist`; with the project's Root Directory set to `web`, the same command builds the lab straight into `web/dist`. A rewrite sends paths that are not files to `index.html`, so reloading a deep link such as `/experiments/mobile-navigation/settings` opens the SPA instead of a 404.

## GitHub Actions

**Ready** runs on pull requests and pushes to `main`, and can also be run manually. It installs the locked dependencies and runs the React readiness checks without changing files.

**Format** is manual-only. Select a trusted repository branch in Actions, then run it to format tracked files in `web/`, verify them, and commit changes to that branch if necessary. It uses the workflow token, respects branch protections, and never force-pushes. Run **Ready** on the resulting commit if GitHub does not automatically trigger checks for the bot's push. The manual workflows become available once their definitions are on the default branch.

## Experiments

Keep each experiment and its variations, fixtures, styles and notes together in `web/src/experiments/`. Register routes in `web/src/router.tsx` as needed. The initial counter is a toolchain smoke example, not a requirement for future experiments.

Use local or generated mock data. Add specialized libraries and extract common infrastructure only when actual experiments justify them.
