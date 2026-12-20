import type { Transition, ValueTransition } from "motion/react";

/**
 * One motion configuration for every menu that grows out of the chrome: the
 * More menu out of the tab bar, the Create menu out of its button and the top
 * action menus out of their capsule. All of them spring a little past their
 * open size and settle on the same spring, with the same blur and row stagger.
 * The More surface first pinches toward the bar's centre (Linear's recording);
 * the action menus grow straight out of their anchor corner. Keeping the
 * numbers here stops them drifting apart.
 */

/** A slightly bouncy spring: the surface rises about 6% past its height and settles in about half a second. */
export const growSpring = { type: "spring", stiffness: 340, damping: 24, mass: 1 } as const;
/** Closing settles without bouncing. */
export const settleSpring = { type: "spring", stiffness: 380, damping: 34, mass: 1 } as const;

/** The pinch: share of the source's width at its narrowest, then where it holds as the height starts. */
export const pinchShare = 0.66;
export const pinchHoldShare = 0.7;
/** The height spring starts once the pinch is under way. */
export const growDelay = 0.12;

/** Width: pinch in, hold narrow while the height starts, then open out. */
export const pinchTransition: ValueTransition = {
  duration: 0.6,
  times: [0, 0.22, 0.42, 1],
  ease: ["easeOut", "linear", [0.2, 0.9, 0.25, 1]],
};
/** Height and corner radius: spring past the open size and settle. */
export const riseTransition: ValueTransition = { ...growSpring, delay: growDelay };
/**
 * Action menus: width, height and radius grow out of the anchor corner at once.
 * They are smaller than More, so they get the same stiffness with less damping:
 * about 13% past their open size instead of 7%.
 */
export const cornerSpring = { ...growSpring, damping: 20 } as const;
export const cornerGrowTransition: ValueTransition = { ...cornerSpring };

export const surfaceOpen: Transition = {
  width: pinchTransition,
  height: riseTransition,
  borderRadius: riseTransition,
};

export const surfaceClose: Transition = {
  width: { duration: 0.42, times: [0, 0.4, 1], ease: ["easeOut", [0.2, 0.9, 0.25, 1]] },
  height: settleSpring,
  borderRadius: settleSpring,
};

/** A quicker close for menus that fold back into a small button. */
export const surfaceFold: Transition = { duration: 0.2, ease: [0.4, 0, 0.2, 1] };

/** The source's own contents shrink, blur and fade as the surface takes over. */
export const sourceOut = { duration: 0.18, ease: [0.4, 0, 1, 1] } as const;
export const sourceIn = { duration: 0.24, delay: 0.12, ease: [0, 0, 0.2, 1] } as const;
export const sourceHidden = { opacity: 0, scale: 0.7, filter: "blur(6px)" } as const;
/**
 * At rest the filter is cleared to none, not left at blur(0px): any filter on
 * the bar's frame (or the capsule) makes it a backdrop root, and the glass
 * inside then frosts an empty layer instead of the page behind it.
 */
export const sourceShown = {
  opacity: 1,
  scale: 1,
  filter: "blur(0px)",
  transitionEnd: { filter: "none" },
} as const;

/** The menu's contents clear from a blur; rows then stagger in by CSS (see .mobile-lab-stagger). */
export const contentIn = { duration: 0.24, delay: 0.1, ease: [0, 0, 0.2, 1] } as const;
export const contentOut = { duration: 0.12, ease: [0.4, 0, 1, 1] } as const;
export const contentHidden = { opacity: 0, filter: "blur(8px)" } as const;
export const contentShown = {
  opacity: 1,
  filter: "blur(0px)",
  transitionEnd: { filter: "none" },
} as const;

export const reducedFade = { duration: 0.15 } as const;
export const instant = { duration: 0 } as const;
