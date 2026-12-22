import type {
  AnimationOptions,
  DOMKeyframesDefinition,
  Transition,
  ValueTransition,
} from "motion/react";

import { spring } from "motion/react";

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

/** The menu's contents clear from a blur; its rows then sharpen in one after another (rowsIn). */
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

/**
 * Rows sharpen in one after another as a menu grows: each fades in, clears
 * from a 4px blur and rises 6px on the grow spring, 28ms after the row above
 * it and starting 120ms after the menu opens. Later rows share one delay so a
 * long list doesn't trail. `first` is the first row's place in that sequence.
 */
const rowDelay = (first: number) => (index: number) => 0.12 + Math.min(first + index, 10) * 0.028;

export const rowHidden = { opacity: 0, filter: "blur(4px)", y: 6 } satisfies DOMKeyframesDefinition;

/**
 * Hides the rows at once and returns the keyframes that reveal them. The hidden
 * style is written straight to each row, so the later rows stay hidden through
 * their delay; `fromY` is negative for a menu that grows downward.
 */
export function hideRows(rows: Element[], fromY = rowHidden.y) {
  for (const row of rows) {
    if (!(row instanceof HTMLElement)) continue;
    row.style.opacity = "0";
    row.style.filter = rowHidden.filter;
    row.style.transform = `translateY(${fromY}px)`;
  }
  // The rows hold no glass, so their blur can rest at 0px.
  return {
    opacity: [0, 1],
    filter: [rowHidden.filter, "blur(0px)"],
    y: [fromY, 0],
  } satisfies DOMKeyframesDefinition;
}

export const rowsIn = (first = 0): AnimationOptions => ({
  opacity: { duration: 0.26, ease: "easeOut" },
  filter: { duration: 0.32, ease: "easeOut" },
  y: growSpring,
  delay: rowDelay(first),
});
/** The More menu's rows fade back together as it closes. */
export const rowsOut: Transition = { duration: 0.12, ease: "easeIn" };

/**
 * A spring sampled as a CSS linear() easing, for the CSS transitions that move
 * with the menus (the bar icons' scrub scale, the Display menu and hints).
 */
function linearEasing(options: typeof growSpring | typeof cornerSpring, durationMs: number) {
  const points = 40;
  // Tiny rest thresholds keep the sampled curve from snapping to 1 before it ends.
  const generator = spring({ ...options, keyframes: [0, 1], restDelta: 1e-6, restSpeed: 1e-6 });
  const values = Array.from({ length: points }, (_, i) =>
    i === points - 1
      ? 1
      : Math.round(generator.next((durationMs * i) / (points - 1)).value * 1000) / 1000,
  );
  return `linear(${values.join(", ")})`;
}

/** cornerSpring over 750ms: about 13% past its target before it settles. */
export const cornerSpringEase = linearEasing(cornerSpring, 750);
