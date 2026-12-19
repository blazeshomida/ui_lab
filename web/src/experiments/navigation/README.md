# Web navigation experiment: static regions, tab persistence, stack trails and screen boundaries

Open `/experiments/navigation` after starting the web SPA. This is a UI Lab experiment, not a stable public package or a new router.

## What the experiment contains

- `Stack`: a header with metadata-derived title and an optional overview link, plus TanStack's outlet.
- `Tabs`: destination links with route-scoped active state, plus an outlet. The same markup uses a bottom bar below 720 px and a sidebar at wider widths.
- Headless parts: `Stack.Root`, `Stack.Header`, `Stack.Title`, `Stack.Back`, `Stack.Outlet`; `Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, `Tabs.Outlet`.
- `Screen` (Phase 4): `Screen.Header`, `Screen.Content` and `Screen.Footer` layout parts, `useScreenActive` and `scrollActiveScreenToTop`; opt-in screen-owned scrolling, focus transfer and activation state.
- The route definitions remain in `src/router.tsx`. All data and screen content are local fixtures.

| Example                     | Entry path relative to `/experiments/navigation` |
| --------------------------- | ------------------------------------------------ |
| Standalone stack            | `/stack`                                         |
| Stack history policies      | `/stack-history`                                 |
| Standalone tabs             | `/tabs`                                          |
| Stack within tabs           | `/tabs-stack`                                    |
| Tabs within stack           | `/stack-tabs`                                    |
| Combined nested navigators  | `/nested`                                        |
| Custom headless composition | `/headless` (redirects to overview)              |
| Screen boundaries           | `/screens` (redirects to the feed tab)           |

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

The default Back link has **Up-to-overview semantics** (ordinary link/push), not `history.back()` and not a native stack pop. The opt-in stack-history experiment below adds scoped pop behavior without changing the default. It is absent at the index and when there is no safely constructible index URL. Normal browser Back/Forward is untouched. Tabs use the policies below for restoration and reselection, while browser history remains the routing authority.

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

Synchronous validation cannot predict a data-dependent loader, guard or redirect. If a previously good URL later redirects out of its branch, the saved URL may be retried on the next switch; no automatic retry loop or speculative fallback overrides the router. Full validation of dynamically invalidated destinations remains open. Tab location restoration does not replay history state, model independent tab histories, retain inactive React trees, or provide general per-screen scroll restoration. Stack trails are a separate opt-in experiment.

Responsive changes are CSS-only; they do not unmount the navigator. Default layouts use document scrolling, safe-area padding and a sticky bottom bar. The default document scroll action is verified; custom containers can opt in through the callback. Dedicated keyboard/visual viewport handling still needs research. Phase 4 below enables TanStack's [scroll restoration](https://tanstack.com/router/latest/docs/framework/react/guide/scroll-restoration) for the whole router and adds focus transfer for `Screen` boundaries; remembering which destination a tab opens remains separate from restoring its scroll. Loading, errors, redirects, and blocking are still handled by TanStack's outlet/link behavior; the nested example now includes redirect, not-found, slow-load and unsaved-draft fixtures. Production hosts must provide the customary SPA fallback for deep links.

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

## Phase 3: opted-in stack trails

The original overview link remains the default. Opt in independently at each layout:

```tsx
<Stack backBehavior="history" />
```

Headless composition accepts the same option. Within its region, normal TanStack links work, and explicit action links allow typed destinations:

```tsx
<Stack.Link
  action="push"
  to="/experiments/navigation/stack-history/$accountId"
  params={{ accountId: "demo-02" }}
>
  Open another account
</Stack.Link>
<Stack.Back />
<Stack.Back count={2}>Back two entries</Stack.Back>
<Stack.PopToRoot>Return to stack start</Stack.PopToRoot>
```

| Action                        | Local stack trail                                                                    | Browser history        |
| ----------------------------- | ------------------------------------------------------------------------------------ | ---------------------- |
| Ordinary Link                 | Append a different direct screen, or update current screen on same-screen navigation | TanStack Link behavior |
| `Stack.Link action="push"`    | Append an entry, even at the exact same URL                                          | Push                   |
| `Stack.Link action="replace"` | Replace the current entry                                                            | Replace                |
| `Stack.Link action="reset"`   | Start a new trail with the resolved destination                                      | Replace                |
| `Stack.Back`                  | Return to previous known location and truncate the local trail                       | Replace                |
| `Stack.Back count={2}`        | Return two entries if the destination is available                                   | Replace                |
| `Stack.PopToRoot`             | Return to the first observed entry in this stack trail                               | Replace                |
| Browser Back/Forward          | Recover the trail snapshot for a recognized history entry                            | Native traversal       |

A stack action's destination is an actual anchor URL; regular and modified clicks retain Link behavior. `Stack.Link` owns the history state marker and replacement option; author-supplied `state` and `replace` are rejected by the type contract, and ordinary `Link` is available when needed. Explicit full-document, masked and href links are not annotated with stack intent. Like Tabs.Trigger, the Link destination is typed against the registered route tree, not restricted at compile time to the enclosing region; a cross-region action has ordinary routing semantics but cannot create an entry in that originating stack.

**A local pop is not browser traversal.** Calling `history.back()` blindly can exit a direct-entry stack or switch tabs. Asking the browser to jump to a known entry is also unsafe if it has been replaced or intervening entries belong to another region. The chosen experiment navigates through TanStack with replacement instead. Earlier browser entries may remain reachable (even after a logical reset); browser Back and Forward can restore earlier stack snapshots. We do not delete browser history or synthesize a second router.

Stack scope is the layout route ID and its concrete pathname; each entry has the installed TanStack history entry key (`__TSR_key`) and index (`__TSR_index`), direct screen identity (matched child route ID and concrete child pathname), and full resolved location. In a parent stack, navigating inside a child layout updates its top location instead of growing the parent's trail. A different concrete parameterized screen creates a different entry; search/hash changes on the same immediate screen update the top unless explicitly pushed. Explicit push changes the scoped history state marker even for duplicate URLs, which prevents the installed router from coalescing the same-URL navigation. Duplicate entries are not duplicate mounted React components.

Each observed browser entry stores an immutable trail snapshot in router-scoped session memory. An existing entry key selects its snapshot on browser traversal. New in-region entries derive from the previously resolved entry, with push/replace decided by index and screen identity; explicit action annotations are scoped to the particular source entry and region. A suspended stack restores its last trail if the resolved URL exactly matches its previous top (as when a parent tab restores the last location). Other direct arrivals begin a new trail. This is intentionally not a complete independent navigation history model, and switching/reselecting tabs only applies tab location policies; it does not dispatch stack reset or pop actions. In particular, the existing active-tab root link may append an ordinary stack destination. Coordinating such policies without inter-navigator coupling needs additional design.

Only resolved successful locations are recorded. Candidate pop URLs are synchronously revalidated against the exact region and screen; actual navigations retain TanStack guards, blockers, loaders and redirects. A lone detail screen entered directly has no guessed browser predecessor: the Back action falls back to a discoverable index using replacement and a logical reset, or is absent if no safe index exists. A multi-pop with no valid target is omitted. Pop to root means the first observed entry, not necessarily the route index. Failed/redirected destinations cannot be preflighted fully; a redirected final URL that differs from the pop target is treated as normal navigation, not a successful pop. Stack actions emitted before the current entry resolves have ordinary Link behavior rather than an annotated trail mutation.

### Feasibility and evidence

- [React Navigation stack actions](https://reactnavigation.org/docs/stack-actions/) distinguish push, replacement, pop and parameterized identity. Its native state model is inspiration, not a dependency.
- [TanStack history types](https://tanstack.com/router/latest/docs/guide/history-types) and [navigation blocking](https://tanstack.com/router/latest/docs/guide/navigation-blocking) describe the browser-backed abstraction. The installed History 1.162.5 source exposes keyed/indexed history state and push/replace; Router Core 1.172.0 `router.ts` compares href **and user history state** before coalescing navigation, and `load-client.ts` emits `onResolved` after commit. These are version-sensitive implementation details; the public link, state and event APIs are the contract.
- `stackHistory.test.ts` exercises known-key traversal, scoped restore, different and same-screen pushes, replacement, duplicate entry identity, logical pop/reset, route-backed identity, masked/failed/unrelated destinations, and scope validation. `navigation.test.tsx` checks typed stack destinations, mandatory params and reserved action props.

Phase 3 verification: `pnpm run ready` passed formatting, lint/type checking, all 28 tests across five files and the production build (the pre-existing shadcn Fast Refresh warning remains). The following checks passed against development and production preview using Playwright 1.62.1 and isolated Chromium 158.0.1, without page exceptions:

- At `/stack-history`, open account 01, push account 02 and explicitly push the duplicate URL. Verify Back targets the previous logical entry and browser history length grows for explicit pushes.
- Replace with account 03, use Back then Back two entries; verify logical pops and replacement leave browser history length unchanged. Browser Back/Forward recovers known snapshots.
- Pop to stack start, reset to overview, and open `/stack-history/demo-02` directly; verify the index fallback.
- At `/nested/app/accounts`, open account and trade details, select Orders to change search/hash, switch Strategies and return to Accounts; verify the previous Account location is still available as Back. Open Edit account and use root-stack Back to return to the complete tab interface.
- Navigate from Accounts to Unsaved draft, mark it dirty, try Stack Back and choose Stay; verify the URL and target remain unchanged. Repeat and choose Leave; verify the pop succeeds.

The implementation preserves browser URL history but does not claim native-style history eviction or focus restoration.

Remaining limitations: no bounded snapshot eviction, no reload persistence, no arbitrary screen retention, no history-state replay for arbitrary business data, no full data-dependent validation of pop targets, no modal/sheet dismissal or animation. Same-URL duplicates do not force React remounts. Parametric layout region isolation is based on actual matched pathname and route ID. The exported underscored TanStack key/index/notFound fields must be revisited on dependency updates.

## Phase 4: screen boundaries and lifecycle

Open `/experiments/navigation/screens` (it redirects to `/screens/app/feed`). This phase separates where a screen begins and ends from how it animates, how gestures drive it, and whether it is retained. Those are Phases 5–7 and are not implemented here.

### Consumer API

A route component returns a `Screen`. Navigators stay as they are:

```tsx
export function FeedItem() {
  const titleId = useId();
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <Stack.Back className="nav-back" />
        <h1 id={titleId}>Post 03</h1>
      </Screen.Header>
      <Screen.Content>{/* the screen's own scroll region */}</Screen.Content>
      <Screen.Footer>{/* actions pinned above the tab bar or home indicator */}</Screen.Footer>
    </Screen>
  );
}

function LiveQuote() {
  const active = useScreenActive();
  useEffect(() => {
    if (!active) return () => {};
    const stop = subscribeToQuotes();
    return stop;
  }, [active]);
  // ...
}
```

| Part                      | Element   | Owns                                                                             |
| ------------------------- | --------- | -------------------------------------------------------------------------------- |
| `Screen`                  | `section` | Boundary identity, focus target, activation context; a labelled region           |
| `Screen.Header`           | `header`  | Screen-owned chrome, such as a title with `Stack.Back` or actions                |
| `Screen.Content`          | `div`     | The independent scroll container, with a `data-scroll-restoration-id` per screen |
| `Screen.Footer`           | `footer`  | Pinned actions. It pads the bottom safe area only when nothing is below it       |
| `useScreenActive`         | hook      | Whether the router's current or in-flight location still contains this screen    |
| `scrollActiveScreenToTop` | function  | Tab reselection for screen-owned scrolling, passed as `Tabs.Root onScrollToTop`  |

Navigator chrome that persists across screens, such as the tab bar or the Phase 1 shared stack header, stays outside `Screen`. Screen-specific chrome goes inside, as in Ionic, where each routed view is an `IonPage` with its own `IonHeader`, `IonContent` and `IonFooter`. The example uses screen-owned headers in a headless stack. The default `<Stack />` header and document scrolling of the earlier examples are unchanged; `Screen` is opt-in.

### Example structure

```text
screens                 root Stack.Root (backBehavior="history")
├── app                 Tabs.Root (restore, onScrollToTop=scrollActiveScreenToTop)
│   ├── feed            Stack.Root (history), no navigator chrome
│   │   ├── /           Screen: 40-item list, Compose link
│   │   └── $itemId     Screen: Back, long content, Next post (Stack.Link push), reply footer
│   ├── activity        Stack.Root (history)
│   │   ├── /           Screen: lifecycle probe
│   │   └── slow        Screen: 1.5 s loader, lifecycle probe
│   └── settings        Screen: short content, viewport readout
└── compose             Screen: root-stack sibling that replaces the tab interface
```

### Scroll ownership and restoration

**Installed source facts** (`@tanstack/router-core@1.172.0`, `src/scroll-restoration.ts` and `router.ts`, tag commit `b8fbe03`):

- The router always installs its render-time scroll handler. Without `scrollRestoration: true`, every push, replace _and_ browser traversal reset the window to the top, so browser Back lost the previous position in all earlier examples.
- With it enabled, the cache is keyed by `getScrollRestorationKey(location)` (default `__TSR_key`, falling back to `href`), held in memory and written to `sessionStorage` (`tsr-scroll-restoration-v1_3`) on `pagehide`, so it survives reload.
- A capturing `scroll` listener tracks _any_ element that scrolled. An element is identified by `data-scroll-restoration-id`, otherwise by an `nth-child` selector path. Positions are snapshotted in `onBeforeLoad` and restored in `onRendered`.
- On a new navigation, positions of elements that are still in the DOM are **copied from the previous entry to the new one** unless they match `scrollToTopSelectors`. A layout-level scroll container shared by several screens would therefore carry one screen's position onto the next.
- The function form of `scrollRestoration` returns before the top-of-page and hash handling, so gating restoration by route would also stop pushes on other routes from resetting scroll.

**Decision.** The application router now sets `scrollRestoration: true` and `getScrollRestorationKey: screenRestorationKey`. This is the one deliberate change to the existing examples: browser Back and Forward restore document scroll instead of jumping to the top, and positions survive reload. Pushes still start at the top.

`Screen.Content` derives its restoration ID from the screen identity (route ID plus concrete pathname). Different screens never share an ID, so the copy rule above cannot leak a position between them; a search or hash change on the same screen keeps its position, which is the intended behavior for filters and in-page sections.

**Logical pops.** Phase 3's `Stack.Back` replaces the current entry and receives a new history key, so restoration keyed by `__TSR_key` alone returns the popped-to screen at the top. `screenRestorationKey` reads a well-formed `popTo` intent from history state and reuses the target entry's canonical restoration key, so a logical pop restores the scroll position (and focus, below) that the screen had when it was left. Stack entries retain both their actual browser key (for trail snapshots) and their canonical restoration key (for scroll and focus). Each new pop carries the target's canonical key and href, so repeated logical pops restore the same entry without conflating browser history identity. Browser traversal uses the restoration key persisted with that history entry. Malformed, empty or redirected pop intents fall back to the entry key.

**Tab switching.** A restored tab location is a new push entry, so the tab opens at the restored URL but at the top. Per-tab scroll memory needs either retained screens (Phase 6) or URL-keyed restoration, which was rejected below.

### Focus management

Focus is planned by a pure function and applied by a router-level subscriber that the first rendered `Screen` installs once per router, the same pattern TanStack uses for scroll restoration. Pages without a `Screen` are untouched.

| Situation after a rendered navigation                                 | Focus                                                                  |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Initial load, reload, same history key, or same screen (search/hash)  | Unchanged                                                              |
| Returning to a known entry (browser traversal or logical pop)         | The control focused when the entry was left, then announce the screen  |
| The focused control survived, e.g. a tab trigger or persistent header | Kept; the new screen's label is announced in a polite status region    |
| The focused control was removed with the previous screen              | The destination's `[data-screen-focus]` or first `h1`, else the screen |

Programmatic focus uses `preventScroll` and runs after TanStack's `onRendered` scroll handler, so focus never fights restoration. Non-focusable headings receive `tabindex="-1"` on demand, and the ring follows `:focus-visible`. The recorded control is a child-index path within the innermost screen, kept in memory per restoration key; if the path no longer resolves to a focusable element, focus goes to the heading.

Focusing the heading rather than the whole region avoids screen readers reading the entire screen. Keeping focus on a surviving tab trigger preserves keyboard movement through the tab bar; always moving focus to the heading would break it.

### Activation versus mounting

Screen identity is the matched route ID plus its concrete pathname, the same identity Phase 3 uses for stack entries. `useScreenActive()` is true while the router's current or in-flight target location still contains that identity.

| Event                                               | Mounted       | Active       |
| --------------------------------------------------- | ------------- | ------------ |
| Screen rendered and settled                         | Yes           | Yes          |
| Navigation away started; destination loader pending | Yes           | **No**       |
| Navigation held by a blocker (location unchanged)   | Yes           | Yes          |
| Search or hash change on the same screen            | Yes           | Yes          |
| Destination rendered                                | No            | n/a          |
| Same route, different parameter (default TanStack)  | Same instance | No, then Yes |

Without retention, activation and mounting coincide except during pending navigation; the Lifecycle tab's probe pauses its timer while the slow screen's loader runs and logs the unmount only when the destination renders. The definitions are designed to remain valid when Phase 6 keeps inactive screens mounted.

The installed `Match.tsx` keys a route component only by `remountDeps`, so by default a parameter change reuses the same component instance and its local state. The feed detail route sets `remountDeps: ({ params }) => params`, so "Mark as read" resets for a different post. Development StrictMode double-invokes effects, so the probe shows an extra mount/unmount pair there but not in a production build.

Prior art: Ionic keeps pages in the DOM and adds `ionViewWillEnter`/`DidEnter`/`WillLeave`/`DidLeave` because mount and unmount no longer track visibility. React Navigation (used by Expo Router) keeps stack screens mounted and exposes `useIsFocused` and `useFocusEffect`. A boolean hook plus an ordinary effect covers the same need without a parallel lifecycle API.

### Headers, footers, viewport sizing and safe areas

- `.nav-lab:has(.screen-shell)` fixes the lab page to `100dvh`; the shell, tabs and `Screen` are flex/grid children with `min-height: 0`, and a screen is a three-row grid (`auto minmax(0, 1fr) auto`). Only `Screen.Content` scrolls, with `overscroll-behavior: contain`.
- `index.html` now sets `viewport-fit=cover`. Without it, every `env(safe-area-inset-*)` value is zero, so the existing safe-area padding in the earlier examples was inert. This is a global change; the root and counter pages use centered content with padding.
- Only the bottom-most chrome pads `env(safe-area-inset-bottom)`: the tab bar inside the tab interface, or the footer in the full-screen composer.
- Inputs use 16 px text to avoid iOS Safari's focus zoom. On-screen keyboards are not handled: Chrome for Android resizes only the visual viewport by default, so a pinned footer can be covered. `interactive-widget=resizes-content` would change that in Chromium but not in Safari, and was not adopted without device testing. The Layout tab shows layout and visual viewport sizes for that work.
- Trade-offs of screen-owned scrolling: mobile browser toolbars no longer collapse on scroll, and Chromium makes scroll containers keyboard-focusable while Safari does not. A scrollable screen with no focusable content would need a focusable, labelled region.
- At 720 px and wider the tab bar becomes a sidebar after the content, keeping DOM, visual and focus order aligned.

### Compatibility

Tab location memory, reselection policies and stack trails are unchanged. `Tabs.Root onScrollToTop={scrollActiveScreenToTop}` makes "scroll to top" act on the active screen's content instead of the window. Stack actions and `Stack.Back` work from inside `Screen.Header` because the stack context encloses the outlet.

### Rejected approaches

- **Route-gated `scrollRestoration` function.** It also disables top-of-page reset for pushes on excluded routes.
- **URL-keyed restoration (`getScrollRestorationKey: (l) => l.href`).** It would provide tab scroll memory, but separate visits to the same URL would share positions and focus. It is also a global semantic change.
- **One scroll container in the navigator layout.** TanStack copies its position onto each new screen unless it is listed in `scrollToTopSelectors`, and it cannot hold independent positions per screen.
- **A custom scroll cache.** TanStack already snapshots and restores per entry and persists across reload; only the key needed to change.
- **Focusing the screen region** (reads the whole region) or **always focusing the heading** (breaks tab bar keyboard flow).
- **Ionic-style retention and enter/leave events now.** Retention is Phase 6.
- **A DOM test environment.** It needs a new dev dependency and lockfile change, which this environment could not install. DOM focus and scroll behavior are covered by browser checks.

### Verification

`screenLifecycle.test.tsx` covers the router wiring, entry and href keys, logical pop keys and malformed intents, activation identity across search, parameter, tab and layout changes, every focus plan branch, screen-owned markup inside tabs, distinct per-screen scroll IDs, the root-stack sibling replacing tabs, and active state at render. GitHub Actions **Ready** on `75a8c3e` passed formatting, lint and type checking (0 errors, the pre-existing shadcn Fast Refresh warning), all 40 tests across six files and the production build. The follow-up regression test exercises repeated logical pops and redirected intents. The isolated Navigation browser workflow builds the SPA and runs Chromium against localhost without depending on Vercel protection or changing application dependencies. See the PR for current verification status.

### Remaining limitations

- Without retention, the innermost screen is the last `[data-screen]` in document order. Retention must mark the active screen explicitly.
- Focus records are in memory and lost on reload; scroll positions persist. Child-index paths can point to a different control if the screen's structure changed; only focusable targets are accepted.
- Not tested with screen readers, mobile hardware, notched devices or on-screen keyboards.
- The default `Stack.Back` link inherits TanStack's fuzzy active state and renders `aria-current="page"` on detail screens. This predates Phase 4 and should be fixed separately.
- `useScreenActive` re-matches the in-flight location on each location change. That is fine for a handful of screens; it has not been profiled with many.

### Implications for later phases

- **Phase 5, View Transitions:** `Screen` is the natural transition unit. Scroll restoration and focus both run in `onRendered`; a transition must not snapshot before restoration or let focus scroll the old view. Headers inside screens transition with their screen, while navigator chrome can stay still.
- **Phase 6, component retention:** retained screens need an explicit active marker for focus and scroll-to-top, must be `inert` or hidden so restoration and focus never target them, and can keep their DOM scroll position, which would also provide per-tab scroll memory. Scroll IDs are already unique per identity, and `useScreenActive` already distinguishes mounted from active.
- **Phase 7, interactive gestures:** an interactive back gesture needs both screens mounted (retention) and screen-owned scroll regions, so horizontal gestures and vertical scrolling can be separated, with `overscroll-behavior` preventing browser navigation gestures from competing.

## Next phases (not implemented)

1. Phase 5: view transitions using `Screen` as the transition boundary.
2. Phase 6: component retention, including explicit active-screen marking and tab scroll memory.
3. Phase 7: interruptible interactive gestures, after retention provides both screens.
4. Still open from earlier phases: stack semantics when a tab root is reselected, exact failure/redirect handling, bounded memory, and modal presentations.

Treat this experiment as an API candidate. Do not extract it to a standalone package or add compilation until real consumers justify it.
