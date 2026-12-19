# UI Lab — React

An independent SPA for exploring general UI, interaction, motion and visualization patterns.

## Local development

Node 24 and pnpm are used for this scaffold.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The Vite+ commands are available locally via `pnpm exec vp`.

```sh
pnpm exec vp fmt
pnpm exec vp check
pnpm typecheck
pnpm exec vp test
pnpm build
pnpm run ready
```

## Organization

- `src/experiments/`: independent, code-driven experiments. The counter is only a toolchain smoke example.
- `src/components/ui/`: shadcn-generated primitives, optional for experiments.
- `src/router.tsx`: TanStack Router route definitions.
- `src/index.css`: Tailwind CSS and the shadcn theme.
- `tooling/`: split configuration for plugins, formatting, linting, tests and file patterns.

The shadcn preset used is `bIkeymI` (Base Vega, neutral, Inter, Lucide).
React Compiler uses inference mode. No registry integration, motion library, or visualization library is installed by default.
