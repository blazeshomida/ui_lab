import type { ComponentProps } from "react";

import { useMatch, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";

import { ScreenContext, useScreenIdentity } from "./screenContext";
import { screenIdentityKey, setupScreenFocus } from "./screenLifecycle";

/**
 * The boundary of one routed screen: the unit that owns its scroll region,
 * receives focus after navigation and has an activation state. Navigator
 * chrome (a tab bar, a shared stack header) stays outside; screen chrome
 * (a per-screen header, an action footer) goes inside.
 *
 * Render it from the route component of the screen it represents.
 */
export function Screen({ className, children, ...props }: ComponentProps<"section">) {
  const router = useRouter();
  const match = useMatch({
    strict: false,
    select: (value) => ({ routeId: value.routeId, pathname: value.pathname }),
  });
  // Like useNavigator, narrow the non-strict match before using its route ID.
  if (!match?.routeId) throw new Error("Screen requires a route match");
  const { routeId, pathname } = match;
  const identity = useMemo(() => ({ routeId, pathname }), [routeId, pathname]);
  useEffect(() => {
    setupScreenFocus(router);
  }, [router]);
  return (
    <ScreenContext.Provider value={identity}>
      <section
        {...props}
        className={className ? `screen ${className}` : "screen"}
        data-screen={screenIdentityKey(identity)}
      >
        {children}
      </section>
    </ScreenContext.Provider>
  );
}

function ScreenHeader({ className, ...props }: ComponentProps<"header">) {
  return (
    <header {...props} className={className ? `screen-header ${className}` : "screen-header"} />
  );
}

/**
 * The screen's independent scroll container. Its restoration ID is derived
 * from the screen identity, so TanStack restores it per history entry and
 * never copies one screen's position onto a different screen.
 */
function ScreenContent({ className, ...props }: ComponentProps<"div">) {
  const identity = useScreenIdentity();
  return (
    <div
      {...props}
      className={className ? `screen-content ${className}` : "screen-content"}
      data-screen-content=""
      data-scroll-restoration-id={`screen:${encodeURIComponent(screenIdentityKey(identity))}`}
    />
  );
}

function ScreenFooter({ className, ...props }: ComponentProps<"footer">) {
  return (
    <footer {...props} className={className ? `screen-footer ${className}` : "screen-footer"} />
  );
}

Screen.Header = ScreenHeader;
Screen.Content = ScreenContent;
Screen.Footer = ScreenFooter;
