# UI Lab

An independent, code-driven playground for exploring UI, interaction, motion, responsive layouts and data visualization. Experiments can inform other projects, but this repository is neither a production application nor a component registry.

The initial environment is a React SPA in [`react/`](react/README.md). Keep other technologies in separate environments if concrete experiments need them.

## Getting started

Use Node 24 and pnpm 11.25.0.

```sh
cd react
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm run ready` from `react/` for formatting, linting, type checking, tests and a production build.

## GitHub Actions

**Ready** runs on pull requests and pushes to `main`, and can also be run manually. It installs the locked dependencies and runs the React readiness checks without changing files.

**Format** is manual-only. Select a trusted repository branch in Actions, then run it to format tracked files in `react/`, verify them, and commit changes to that branch if necessary. It uses the workflow token, respects branch protections, and never force-pushes. Run **Ready** on the resulting commit if GitHub does not automatically trigger checks for the bot's push. The manual workflows become available once their definitions are on the default branch.

## Experiments

Keep each experiment and its variations, fixtures, styles and notes together in `react/src/experiments/`. Register routes in `react/src/router.tsx` as needed. The initial counter is a toolchain smoke example, not a requirement for future experiments.

Use local or generated mock data. Add specialized libraries and extract common infrastructure only when actual experiments justify them.
