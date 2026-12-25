import type { ReactNode, RefObject } from "react";

import { Menu } from "@base-ui/react/menu";
import { cn } from "cn";
import { useAnimate, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";

import {
  contentHidden,
  contentIn,
  contentOut,
  contentShown,
  cornerGrowTransition,
  instant,
  pinchHoldShare,
  pinchShare,
  pinchTransition,
  reducedFade,
  hideRows,
  riseTransition,
  rowHidden,
  rowsIn,
  rowsOut,
  settleSpring,
  pinchCloseShare,
  pinchCloseTransition,
  surfaceFold,
} from "./menu-motion";
import { glassClass, menuContentClass } from "./styles";

interface MorphMenuPopupProps {
  open: boolean;
  /** The element the menu grows out of; its size is the surface's first frame. */
  source: RefObject<HTMLElement | null>;
  /**
   * Where the surface grows from. The action menus grow out of a corner; the
   * More menu grows up from the bar's bottom centre, pinching first.
   */
  corner: "bottom-end" | "top-end" | "bottom-center";
  /** The open surface's corner radius. */
  radius: number;
  /** For the glass surface; a hook for tests. */
  className: string;
  /** Sizes the rows, and so the open surface. */
  contentClassName: string;
  "aria-label"?: string | undefined;
  /** Where focus goes when the menu closes; by default, back to its trigger. */
  finalFocus?: Menu.Popup.Props["finalFocus"];
  id?: string | undefined;
  onFocus?: Menu.Popup.Props["onFocus"];
  children: ReactNode;
}

const px = (value: number) => `${value}px`;

type Animate = ReturnType<typeof useAnimate>[1];

interface PinchTargets {
  popup: HTMLDivElement;
  content: HTMLDivElement;
  rows: Element[];
  from: { w: number; h: number };
  to: { w: number; h: number };
  radius: number;
}

/** The rows that sharpen in turn: each child, or the children of one marked data-morph-rows. */
function morphRows(content: HTMLElement) {
  const rows: Element[] = [];
  for (const child of content.children) {
    if (child instanceof HTMLElement && child.dataset["morphRows"] !== undefined) {
      rows.push(...child.children);
    } else {
      rows.push(child);
    }
  }
  return rows;
}

/**
 * The More menu's motion: the surface pinches toward the bar's centre, holds
 * narrow while its height springs up past the open size, then opens out; it
 * closes without bouncing while its rows fade back together.
 */
function animatePinch(
  animate: Animate,
  opening: boolean,
  { popup, content, rows, from, to, radius: openRadius }: PinchTargets,
) {
  if (opening) {
    animate(
      popup,
      {
        "--sw": [px(from.w), px(from.w * pinchShare), px(from.w * pinchHoldShare), px(to.w)],
        "--sh": [px(from.h), px(to.h)],
        "--sr": [px(from.h / 2), px(openRadius)],
      },
      { "--sw": pinchTransition, "--sh": riseTransition, "--sr": riseTransition },
    );
    animate(content, { opacity: contentShown.opacity, filter: contentShown.filter }, contentIn);
    animate(rows, hideRows(rows), rowsIn());
    return;
  }
  animate(
    popup,
    {
      "--sw": [px(to.w), px(from.w * pinchCloseShare), px(from.w)],
      "--sh": px(from.h),
      "--sr": px(from.h / 2),
    },
    { "--sw": pinchCloseTransition, "--sh": settleSpring, "--sr": settleSpring },
  );
  animate(content, { ...contentHidden }, contentOut);
  animate(rows, rowHidden, rowsOut);
}

/**
 * A Base UI menu popup that grows out of its source on the springs in
 * menu-motion.ts. The action menus grow outward from a corner in width and
 * height, pass their open size a little and settle; the More menu pinches
 * toward the bar's centre first (animatePinch). The rows sharpen in turn.
 *
 * The popup keeps the open size throughout, so Base UI positions it once. The
 * glass surface behind the rows is sized by three CSS variables that Motion
 * animates (--sw, --sh, --sr), and the rows are clipped to the same rectangle.
 * A child marked data-morph-rows has its own children animated as rows, so a
 * scrolling list can sit inside the menu.
 */
export function MorphMenuPopup({
  open,
  source,
  corner,
  radius,
  className,
  contentClassName,
  children,
  ...props
}: MorphMenuPopupProps) {
  const reduceMotion = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const popup = scope.current;
    const content = contentRef.current;
    const origin = source.current;
    if (!popup || !content || !origin) return;
    // Layout sizes, not the bounding box: a source that shrinks away while the menu is open
    // still folds the menu back to its resting size.
    const from = { w: origin.offsetWidth, h: origin.offsetHeight };
    const to = { w: content.offsetWidth, h: content.offsetHeight };
    const rows = morphRows(content);
    if (reduceMotion) {
      animate(popup, { "--sw": px(to.w), "--sh": px(to.h), "--sr": px(radius) }, { duration: 0 });
      animate(content, open ? { opacity: 1 } : { opacity: 0 }, reducedFade);
      animate(rows, { opacity: 1, filter: "none", y: 0 }, instant);
      return;
    }
    if (corner === "bottom-center") {
      // The More menu is as wide as the bar. Its rows take the anchor's width only
      // once Base UI has measured it, which can be after this first frame.
      const opened = { w: from.w, h: to.h };
      animatePinch(animate, open, { popup, content, rows, from, to: opened, radius });
      return;
    }
    if (open) {
      animate(
        popup,
        {
          "--sw": [px(from.w), px(to.w)],
          "--sh": [px(from.h), px(to.h)],
          "--sr": [px(from.h / 2), px(radius)],
        },
        {
          "--sw": cornerGrowTransition,
          "--sh": cornerGrowTransition,
          "--sr": cornerGrowTransition,
        },
      );
      // The content isn't an ancestor of any glass, so its blur can rest at 0px.
      animate(content, { opacity: contentShown.opacity, filter: contentShown.filter }, contentIn);
      // The rows sharpen in turn, rising toward the corner the menu grows from.
      animate(rows, hideRows(rows, corner === "top-end" ? -rowHidden.y : rowHidden.y), rowsIn(1));
    } else {
      animate(
        popup,
        { "--sw": px(from.w), "--sh": px(from.h), "--sr": px(from.h / 2) },
        surfaceFold,
      );
      animate(content, { ...contentHidden }, contentOut);
      // Base UI unmounts the popup once its own fade ends.
      animate(rows, { opacity: 0 }, { duration: 0.1 });
    }
  }, [animate, corner, open, radius, reduceMotion, scope, source]);

  // While open, the surface follows the menu's own size, as when a phone rotates.
  useLayoutEffect(() => {
    const popup = scope.current;
    const content = contentRef.current;
    const origin = source.current;
    if (!open || !popup || !content || !origin) return undefined;
    const openSize = () => ({
      w: corner === "bottom-center" ? origin.offsetWidth : content.offsetWidth,
      h: content.offsetHeight,
    });
    let last = openSize();
    const observer = new ResizeObserver(() => {
      const next = openSize();
      if (next.w === last.w && next.h === last.h) return;
      last = next;
      animate(popup, { "--sw": px(next.w), "--sh": px(next.h) }, instant);
    });
    observer.observe(origin);
    observer.observe(content);
    return () => observer.disconnect();
  }, [animate, corner, open, scope, source]);

  return (
    <Menu.Popup
      ref={scope}
      // Base UI waits for this fade before it unmounts, while the surface folds back.
      className="mobile-lab-morph-popup group/morph relative outline-none [--sh:var(--morph-h,44px)] [--sr:calc(var(--sh)/2)] [--sw:var(--morph-w,44px)] data-ending-style:opacity-0 data-ending-style:[transition:opacity_100ms_ease-in_120ms]"
      data-morph={corner}
      {...props}
    >
      <span
        className={cn(
          "mobile-lab-morph-surface absolute right-0 bottom-0 h-(--sh) w-(--sw) rounded-(--sr) group-data-[morph=top-end]/morph:top-0 group-data-[morph=top-end]/morph:bottom-auto",
          "group-data-[morph=bottom-center]/morph:right-auto group-data-[morph=bottom-center]/morph:left-1/2 group-data-[morph=bottom-center]/morph:-translate-x-1/2",
          glassClass,
          "shadow-[0_16px_48px_rgb(0_0_0/22%)]",
          className,
        )}
        aria-hidden="true"
      />
      {/* The rows are clipped to the surface's rectangle as it grows. */}
      <div
        ref={contentRef}
        className={cn(
          "mobile-lab-morph-content relative text-popover-foreground opacity-0 blur-[8px] motion-reduce:filter-none",
          "[clip-path:inset(calc(100%_-_var(--sh))_0_0_calc(100%_-_var(--sw))_round_var(--sr))]",
          "group-data-[morph=top-end]/morph:[clip-path:inset(0_0_calc(100%_-_var(--sh))_calc(100%_-_var(--sw))_round_var(--sr))]",
          "group-data-[morph=bottom-center]/morph:[clip-path:inset(calc(100%_-_var(--sh))_calc((100%_-_var(--sw))/2)_0_calc((100%_-_var(--sw))/2)_round_var(--sr))]",
          menuContentClass,
          contentClassName,
        )}
      >
        {children}
      </div>
    </Menu.Popup>
  );
}
