# Web navigation experiment: static regions and tab location persistence

Open `/experiments/navigation` after starting the web SPA. This is a UI Lab experiment, not a stable public package or a new router.

## What the experiment contains

- `Stack`: a header with metadata-derived title and an optional overview link, plus TanStack's outlet.
- `Tabs`: destination links with route-scoped active state, plus an outlet. The same markup uses a bottom bar below 720 px and a sidebar at wider widths.
- Headless parts: `Stack.Root`, `Stack.Header`, `Stack.Title`, `Stack.Back`, `Stack.Outlet`; `Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, `Tabs.Outlet`.
- The route definitions remain in `src/router.tsx`. All data and screen content are local fixtures.

| Example                     | Entry path relative to `/experiments/navigation` |
| --------------------------- | ------------------------------------------------ |
| Standalone stack            | `/stack`                                         |
| Standalone tabs             | `/tabs`                                          |
| Stack within tabs           | `/tabs-stack`                                    |
| Tabs within stack           | `/stack-tabs`                                    |
| Combined nested navigators  | `/nested`                                        |
| Custom headless composition | `/headless` (redirects to overview)              |

## API decisions

A layout can return `<Stack />` or `<Tabs />`. No screen registrations, custom compiler, file router, separate navigation history or animation dependency are required.

For explicit overrides, use the layout's registered route ID and an object keyed by **immediate relative route ID**, not URL:

```tsx
<Stack
  from="/experiments/navigation/stack"
  screenOptions={{ headerShown: true, backButtonShown: true }}
  screens={{
    "/": { title: "Accounts" },
    $accountId: { title: "Account details" },
  }}
/>
```

`/` is the index name; pathless IDs retain their underscore; a multi-segment direct child has a multi-segment name. The `from` prop is only required for overrides and also checks the actual layout at runtime. An object is easier to type than JSX children, whose generics are inferred independently of the parent's generic. `ScreenName<LayoutId>` derives keys from `RouteById<RegisteredRouter["routeTree"], Id>["types"]["children"]`; `NoInfer` prevents the override object from widening the inferred layout ID.

Route metadata remains an optional, colocated configuration:

```tsx
staticData: {
  navigation: {
    title: "Accounts",
    stack: { headerShown: true },
    tab: { icon: Wallet },
  },
}
```

Precedence is fallback title/label and built-in defaults, navigator-level options, shared route title, navigator-specific route metadata, explicit screen overrides. No runtime overrides yet. Metadata configures the existing screen; it never creates a route.

A custom layout can use normal DOM and layout CSS with the headless parts:

```tsx
<Tabs.Root switchBehavior="restore">
  <Tabs.List aria-label="Workspace navigation">
    <Tabs.Trigger screen="_reports" to="/experiments/navigation/headless/reports">
      Reports
    </Tabs.Trigger>
    <Tabs.Trigger
      screen="$accountId"
      to="/experiments/navigation/headless/$accountId"
      params={{ accountId: "demo-01" }}
      search={{ view: "activity" }}
      hash="activity"
    >
      Account
    </Tabs.Trigger>
  </Tabs.List>
  <Tabs.Outlet />
</Tabs.Root>
```

The trigger is created with TanStack's public `createLink`, preserving its typed `to`, `from`, `params`, `search`, hash and anchor contract. The local `screen` identifies the direct child for active/hidden/disabled state. It is validated against the actual region at runtime; JSX does not statically tie it to the parent or prove that the supplied link points into that screen's subtree. Use the scoped `data-status` and `aria-current` for tab selection rather than TanStack's fuzzy active class. Ordinary TanStack links and outlets remain usable.

Automatic destinations are conservative: a static direct child must be a leaf or have a direct index child. Pathless children, parameterized paths (including inherited parameters), splats, and routes with search validators in their root chain do not automatically become links. They can be reached using explicitly parameterized headless triggers. An index is linked using TanStack's normalized `route.to`, not a manually constructed pathname. This is a runtime-discovered string; explicit author-provided destinations retain full link type inference. Hidden options omit a trigger; disabled options render visibly unavailable text rather than a focusable or clickable link. Neither option is authorization or a redirect.

## Ownership and behavior

TanStack is the routing authority. A region reads the nearest route with `useMatch({ strict: false })`, discovers the route's direct children via `router.routesById`, and picks the first descendant match from `useChildMatches`. An ordinary `Outlet` renders the next match. No navigator tracks a second active index or interprets URL prefixes for selection. A route layout can render another navigator without either knowing which kind of navigator surrounds it.

In the nested example, `nested/app/accounts/demo-01/trades/trade-01` has an Accounts stack header and the Accounts tab selected. A root-stack sibling such as `nested/edit/demo-01` replaces the entire tab region. Browser history returns to the previous URL as normal.

The static Back link has **Up-to-overview semantics** (ordinary link/push), not `history.back()` and not a native stack pop. It is absent at the index and when there is no safely constructible index URL. Normal browser Back/Forward is untouched. Tabs use the policies below for restoration and reselection, while browser history remains the routing authority.

## Tab location persistence

Both the default and headless roots accept the same options:

```tsx
<Tabs switchBehavior="restore" reselectBehavior="pop-to-root-or-scroll-to-top" />
```

| Policy                                                      | Behavior                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `switchBehavior="reset"` (default)                          | Link to the authored or discovered root on each switch.                                                |
| `switchBehavior="restore"`                                  | Link to the last successfully resolved location in the destination branch; otherwise link to its root. |
| `reselectBehavior="pop-to-root-or-scroll-to-top"` (default) | Navigate to the root if the current URL differs; scroll to the top when already there.                 |
| `reselectBehavior="pop-to-root"`                            | Navigate to the root, or do nothing if already there.                                                  |
| `reselectBehavior="scroll-to-top"`                          | Scroll the current screen to the top without changing the URL.                                         |
| `reselectBehavior="none"`                                   | Do nothing on ordinary activation of the active tab.                                                   |

"Pop to root" is currently a destination link with ordinary TanStack history behavior, **not** a native stack pop. Root equality includes search and hash. The default scroll action calls `window.scrollTo`; a headless root can supply `onScrollToTop` to scroll its own container instead. Only an ordinary activation of an active, resolved destination is intercepted for scrolling or no action. Modified clicks, target links, caller-cancelled events, and normal browser history are not intercepted by these policies.

Memory stores one successful concrete location (including params, search and hash encoded in the URL) per immediate child, keyed by the layout route ID and concrete layout pathname. It is scoped to the current router instance, survives unmounting the navigator, and is discarded on a page reload. There is no separate active index, history stack, persistent storage or retained React screen. A router-scoped map has one entry per visited layout-path/tab pair; no eviction policy for large numbers of parameterized layout instances has been added yet.

The memory listens for TanStack's `onResolved` event and seeds already committed matches on mount. Pending, interrupted, failed and unrelated matches do not replace a good location. A saved destination that resolves unsuccessfully in its own branch is forgotten. Synchronous route matching checks that a remembered URL still matches the same concrete region and child, and passes param/search validation; otherwise the link falls back to its root. The final destination of a same-branch redirect is remembered, not its requested URL. Cross-branch redirects are attributed only to the final branch.

Restoration replaces the actual anchor href so the URL can be copied, opened separately, or activated by ordinary TanStack links. Masked, externally rewritten, or external resolved locations are not recorded. Triggers with explicit href, route masking, full-document navigation, external destinations, functional params or explicit history state keep their authored behavior rather than applying restoration/reselection. The trigger's screen name must still correspond to its authored destination branch.

Synchronous validation cannot predict a data-dependent loader, guard or redirect. If a previously good URL later redirects out of its branch, the saved URL may be retried on the next switch; no automatic retry loop or speculative fallback overrides the router. Full validation of dynamically invalidated destinations remains open. This implementation does not replay location history state, model independent tab histories, retain inactive React trees, or provide general per-screen scroll restoration.

Responsive changes are CSS-only; they do not unmount the navigator. Default layouts use document scrolling, safe-area padding and a sticky bottom bar. The default document scroll action is verified; custom containers can opt in through the callback. Dedicated keyboard/visual viewport handling, focus transfer after navigation, and per-screen scroll restoration still need research and tests. TanStack's [scroll restoration](https://tanstack.com/router/latest/docs/framework/react/guide/scroll-restoration) supports history-entry keys and element scroll positions, a separate concern from remembering which destination to open. The root router's global restoration policy has not been changed. Loading, errors, redirects, and blocking are still handled by TanStack's outlet/link behavior; the nested example now includes redirect, not-found, slow-load and unsaved-draft fixtures. Production hosts must provide the customary SPA fallback for deep links.

## Feasibility evidence

Locked versions: TanStack React Router 1.171.0, Router Core 1.172.0, History 1.162.5, React 19.3.1, TypeScript 7.0.2, Vite+ 1.11.0, pnpm 11.25.0, Node 24.24.0. The installed package source (not upstream main) is authoritative for the actual APIs.

- `@tanstack/react-router/src/useMatch.tsx`, `Matches.tsx` and `Match.tsx`: nearest route and child match context; outlet renders the next route with router-managed match boundaries.
- `@tanstack/react-router/src/link.tsx` and `typePrimitives.ts`: `createLink` retains the generic link signature; `ValidateLinkOptions` and arrays are useful for future structured destination configuration, but unnecessary for this compound link.
- `@tanstack/router-core/src/route.ts`, `routeInfo.ts`: typed direct children and route IDs, runtime parent/child relationships, normalized `to` and static metadata.
- `@tanstack/react-router/src/Transitioner.tsx` and `@tanstack/router-core/src/load-client.ts`: `onResolved` follows committed navigation rather than an in-flight location. See [router events](https://tanstack.com/router/latest/docs/framework/react/api/router/RouterEventsType).
- `@tanstack/router-core/src/router.ts` and match types: synchronous `matchRoutes` validation and concrete href resolution. The exported match field `_notFound` distinguishes global 404s in this installed release; its underscored name is a version-specific boundary to revisit on upgrades. The href override with typed `createLink` was validated against the installed implementation.
- [TanStack child matches](https://tanstack.com/router/latest/docs/api/router/useChildMatchesHook), [Expo screen discovery](https://github.com/expo/expo/blob/main/packages/expo-router/src/useScreens.tsx), [Expo layout context](https://github.com/expo/expo/blob/main/packages/expo-router/src/layouts/withLayoutContext.tsx), [Ionic nested tab outlets](https://ionicframework.com/docs/react/navigation), and [Base UI composition](https://base-ui.com/react/handbook/composition): prior art, not code dependencies or exact interface commitments.

`feasibility.test.tsx` exercises an independent route tree, index/pathless/parameterized routes, direct child inference and conservative automatic destinations. `navigation.test.tsx` includes positive/negative compile-time checks and renders actual route hierarchies via memory history. Run `pnpm run ready` from `web/`: format/lint, TypeScript, tests and production build. At Phase 2 verification the suite contained 20 passing tests across four files, no errors and the pre-existing shadcn button fast-refresh warning.

Phase 1 browser checks passed against both the dev server and the production preview using Playwright 1.62.1 with an isolated Chromium 158.0.1 shell (system Chromium unavailable; no dependency added to the project). Reproduce via the dev server or production preview:

- At `/stack/demo-02`, follow Back to the overview, then browser Back and Forward.
- At `/tabs`, verify disabled Settings and omitted hidden/dynamic routes; select Activity, reload, resize 390×844 → 1280×800 and confirm selection and bottom-bar/sidebar placement.
- At `/tabs-stack/accounts/demo-01`, switch Home then Accounts; verify the tab remains selected on deep entry and the subsequent switch resets to Accounts root (this example retains reset mode).
- At `/stack-tabs/workspace/activity`, select Overview then open its sibling edit screen; verify the parent title and tab replacement.
- At `/nested/app/accounts/demo-01/trades/trade-01?view=fills`, inspect both mobile and desktop layouts; follow Account details then Edit account and browser Back.
- At `/headless`, verify redirect, pathless Reports activation, account href with params/search/hash, Control-click not intercepted, direct opening of the href in a separate page, and Enter activation. The serverless shell did not produce a modifier-click popup; the browser event and separate direct URL were verified instead.

## Phase 2 verification

`tabLocationMemory.test.ts` exercises concrete location capture, independent branches, failed and pending matches, exact bad-location eviction, scope separation, path/search validation and all reselection policies using independent memory routers. The existing typed destination and screen-configuration contract tests remain in place.

The following Phase 2 scenarios passed against both the development server and production preview in the same isolated Playwright/Chromium environment, with no page exceptions. The nested and headless examples provide reproducible interactive checks:

- Enter Accounts and Strategies detail URLs, then switch between tabs; verify restoration of the account/trade parameters, URL search and hash. Exercise browser Back/Forward and resize between mobile and desktop without losing the selected location.
- Reselect Accounts from a detail screen to navigate to root, then reselect after scrolling the fixture list and verify no extra history entry is added.
- Follow the same-branch redirect and verify only its final location is restored. Leave the entire nested tab interface for its root-stack sibling, then return and verify router-session memory.
- Follow the cross-branch redirect, unavailable destination, and interrupted slow-load fixtures; verify that unrelated unsuccessful destinations do not poison a previously remembered location.
- In the unsaved-draft fixture, verify Stay cancels a tab switch and Leave permits it. Return to the draft URL and verify its checkbox state is not retained.
- In the headless example, switch between the explicit parameterized Account and Reports destinations, change switching/reselection policies, use Enter and Control-click, copy/open the resolved href separately, and refresh to start a fresh memory session.

## Next phases (not implemented)

1. Evaluate independent tab/stack histories separately from browser history. Define stack identity, pop/reset versus ordinary Up links, unsaved-change blocking, and safe direct-entry behavior.
2. Decide per-location scroll/focus and component retention policy independently. Retaining React Activity alone cannot supply previous route match contexts.
3. Add modal presentations, view transitions, and eventually interruptible Motion gestures only when their state and lifecycle contracts have tests.

Treat this experiment as an API candidate. Do not extract it to a standalone package or add compilation until real consumers justify it.
