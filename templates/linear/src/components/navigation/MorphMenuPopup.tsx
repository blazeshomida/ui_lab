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
  reducedFade,
  hideRows,
  rowHidden,
  rowsIn,
  surfaceFold,
} from "./menu-motion";
import { glassClass, menuContentClass } from "./styles";

interface MorphMenuPopupProps {
  open: boolean;
  /** The element the menu grows out of; its size is the surface's first frame. */
  source: RefObject<HTMLElement | null>;
  corner: "bottom-end" | "top-end";
  /** The open surface's corner radius. */
  radius: number;
  /** For the glass surface; a hook for tests. */
  className: string;
  /** Sizes the rows, and so the open surface. */
  contentClassName: string;
  "aria-label"?: string | undefined;
  /** Where focus goes when the menu closes; by default, back to its trigger. */
  finalFocus?: Menu.Popup.Props["finalFocus"];
  children: ReactNode;
}

const px = (value: number) => `${value}px`;

/**
 * A Base UI menu popup that grows out of its source's corner on the More menu's
 * spring from menu-motion.ts: the surface grows outward in width and height,
 * passes its open size a little and settles while the rows sharpen in turn.
 *
 * The popup keeps the open size throughout, so Base UI positions it once. The
 * glass surface behind the rows is sized by three CSS variables that Motion
 * animates (--sw, --sh, --sr), and the rows are clipped to the same rectangle.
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
    const origin = source.current?.getBoundingClientRect();
    if (!popup || !content || !origin) return;
    const from = { w: origin.width, h: origin.height };
    const to = { w: content.offsetWidth, h: content.offsetHeight };
    const rows = [...content.children];
    if (reduceMotion) {
      animate(popup, { "--sw": px(to.w), "--sh": px(to.h), "--sr": px(radius) }, { duration: 0 });
      animate(content, open ? { opacity: 1 } : { opacity: 0 }, reducedFade);
      animate(rows, { opacity: 1, filter: "none", y: 0 }, instant);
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
          menuContentClass,
          contentClassName,
        )}
      >
        {children}
      </div>
    </Menu.Popup>
  );
}
