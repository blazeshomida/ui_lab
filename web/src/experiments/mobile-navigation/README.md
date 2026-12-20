# Mobile navigation — Phase 1

A mobile-first Fieldnotes mock workspace, inspired by the interaction pattern of a three-destination bar, overflow and detached create action. The visual treatment is original. No real data or writes.

- Entry: `/experiments/mobile-navigation` (Home).
- Children: `/inbox`, `/activity`, `/search`, `/settings` relative to the entry.
- Use More to visit Search and Settings. Create opens a partial-height action sheet with mock actions. Settings lists the full-height composer and the compact and long partial sheets as presentation examples.
- The page toolbar's appearance button switches this experiment between light (default) and dark for the session. The lab-wide theme is unchanged.

## Decisions and boundaries

- The existing code-based TanStack Router owns the route tree. Its matched leaf is the single source of selection; the persistent parent renders an Outlet. Native links use exact matching, and More exposes the current overflow destination in its accessible name instead of claiming it is a link or tab. Popover visibility is local ephemeral state, also dismissed on resolved navigation/history.
- The installed shadcn CLI's Base Vega registry endpoint refused the request. Upstream shadcn base [Popover](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/popover.tsx), [Sheet](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/sheet.tsx) and [Drawer](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/drawer.tsx) source and installed Base UI 1.9.0 contracts were reviewed. The registry output itself could not be generated/verified. Compose installed **Base UI Popover and Dialog** directly with the existing generated shadcn Button and theme tokens, scoped to this experiment. Popover is a non-modal group of route links (normal Tab traversal). Dialog is the underlying Base UI Sheet primitive, with a deliberately simpler motion model than Drawer (which includes swipe/snap behavior deferred from this phase). No Vaul, Radix, or custom focus/dismissal/positioning controller.
- Motion 15.0.3 (the only new app dependency) owns the shared-layout indicator within a scoped LayoutGroup, with a 240ms non-overshooting easing and zero duration for reduced motion. The parent layout is lazy loaded to keep the animation implementation off the initial load of unrelated experiments. Existing router scroll restoration is unchanged.
- CSS owns the modal surface translation. The fixed, clipped Dialog.Viewport prevents scrolling to the translated popup; explicit initial focus targets the popup, not a field. Base UI manages focus, modal isolation, dismissal and animation presence. Both variants translate by their own height, enter in 280ms using cubic-bezier(0.2, 0.8, 0.2, 1) and exit in 200ms using cubic-bezier(0.4, 0, 1, 1). Reduced motion removes the transition. Full uses 100dvh (100vh fallback); partial is content-sized and viewport-clamped, with an independently scrolling body. The shell reserves chrome clearance and applies safe-area insets without modifying global styles.
- Visual refinement (review on `973d64d`): the reference archive's reconstructed Linear-inspired demo and saved V2.5 sheet fixture set the direction, not pixel parity. Changes are local CSS and composition:
  - Appearance: an experiment-local `dark` class on `.mobile-lab-theme`, light by default (Blaze's choice; the reference starts dark). Base UI Popover and Dialog portal into a container inside that root, so overlays get the same tokens. Inter and the Base Vega preset stay global.
  - Floating chrome: a translucent muted pill (`color-mix` 88%, 24px blur, border, soft shadow) and a 60px circular Create sharing that surface. Inactive slots use the muted foreground. The Motion indicator is unchanged apart from fill: `--background` in light and `--accent` in dark, because muted and accent share a value in both presets and an accent indicator disappears on the light bar.
  - More: 270px popover with a Destinations header and accent current row. Keyboard opens still focus the first destination; pointer opens focus the popup so no row looks highlighted.
  - Sheets: compact centered title, leading circular close, full-width header divider, no subtitle (kept as a visually hidden description) or Done footer, 28px partial radius, partial capped at 80% of the viewport, 48% backdrop. Timing follows V2.5: full 380ms entry / 280ms exit, partial 300ms / 220ms, entry `cubic-bezier(0.22, 1, 0.36, 1)`, exit `cubic-bezier(0.4, 0, 1, 1)`, backdrop about 85% of the sheet duration. CSS still owns the transform.
  - Pages: the layout renders the title beside the appearance button; content uses grouped muted rows with muted section labels.
- The shared procedural navigation experiment is not involved. Tab customization/reordering, persistence, gestures, nested sheets, page transitions, adaptive larger-screen compositions and registry extraction are deferred.

## Verification

Baseline `769059b8392179de9a1d8b543e1c921ba49154a2`, PR #6 merged, no open PRs at start. Root AGENTS.md reviewed. The required Skills revision `1268008a2dbf7adb23b33672825ab3c1d9b71afe` was absent from the cloned Skills history and explicit Git fetch returned `not our ref`; local essentials followed without changing the pin.

From `web/`, with Node 24.24.0 / pnpm 11.25.0:

```sh
pnpm install --frozen-lockfile
pnpm run ready
pnpm preview --host 127.0.0.1 --port 4175 --strictPort
```

In a separate shell, using the isolated Python Playwright 1.62.0 environment (see Navigation browser workflow):

```sh
python tooling/browser/navigation.py
UI_LAB_MOBILE_EVIDENCE=/tmp/mobile-navigation-evidence python tooling/browser/mobile_navigation.py
```

The new harness exercises real links, history and reload, rapid destination changes, indicator geometry, popover keyboard and outside dismissal, independent full and partial transitions, clipped viewport and scroll invariants, long content, interrupted entry and repeated dismissal, focus return, reduced motion, asymmetric emulated safe-area insets and 320×568 / 390×844 / 430×932 viewport layouts. It captures screenshots and per-frame top, bottom, height, CSS transform and scroll data. Geometry tolerance is 2 CSS px; the sampled start/end positions allow frame scheduling latency. CI runs this alongside the prior navigation harness and uploads evidence (14-day retention).

Local Playwright's CDN download was blocked, so an isolated `@sparticuz/chromium@158.0.1` binary (Chromium 158.0.8127.0) was provisioned outside the repo; `UI_LAB_CHROMIUM_EXECUTABLE` overrides only that local browser path. The original navigation harness was run unchanged with the binary supplied to its Playwright launch call. CI continues to install Playwright's pinned Chromium. No physical iOS, Safari/WebKit, screen-reader or on-screen keyboard validation is implied by headless Chromium or emulated safe areas.

Visual refinement verification (Node 24.24.0 / pnpm 11.25.0, local Chromium 158.0.8127.0 from `@sparticuz/chromium@158.0.1`): `pnpm run ready` passed (47/47 tests, existing Button Fast Refresh warning only); `mobile_navigation.py` passed all three viewports, indicator motion, matched light/dark captures with portaled overlays inside the theme root, safe areas and reduced motion; unchanged `navigation.py` passed with the local executable substituted at launch. The harness now captures `390x844-{light,dark}-{default,primary-selected,overflow-open,overflow-selected,create,full}` screenshots. Still emulated Chromium only.

Next: review the refined PR and its CI evidence, then validate on a physical mobile device. Customization (customize sheet, Settings navigation tabs page, show/hide, reorder) is a separate Phase 2 PR.
