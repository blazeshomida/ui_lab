import type { ReactNode, RefObject } from "react";

import { Menu } from "@base-ui/react/menu";
import { useAnimate, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef } from "react";

import {
  contentHidden,
  contentIn,
  contentOut,
  contentShown,
  pinchHoldShare,
  pinchShare,
  pinchTransition,
  reducedFade,
  riseTransition,
  surfaceFold,
} from "./menu-motion";

interface MorphMenuPopupProps {
  open: boolean;
  /** The element the menu grows out of; its size is the surface's first frame. */
  source: RefObject<HTMLElement | null>;
  corner: "bottom-end" | "top-end";
  /** The open surface's corner radius. */
  radius: number;
  className: string;
  "aria-label"?: string | undefined;
  children: ReactNode;
}

const px = (value: number) => `${value}px`;

/**
 * A Base UI menu popup that grows out of its source the way More grows out of
 * the tab bar, with the same motion from menu-motion.ts: the surface pinches,
 * then springs past its height and settles while the rows sharpen in turn.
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
    if (reduceMotion) {
      animate(popup, { "--sw": px(to.w), "--sh": px(to.h), "--sr": px(radius) }, { duration: 0 });
      animate(content, open ? { opacity: 1 } : { opacity: 0 }, reducedFade);
      return;
    }
    if (open) {
      animate(
        popup,
        {
          "--sw": [px(from.w), px(from.w * pinchShare), px(from.w * pinchHoldShare), px(to.w)],
          "--sh": [px(from.h), px(to.h)],
          "--sr": [px(from.h / 2), px(radius)],
        },
        {
          "--sw": pinchTransition,
          "--sh": riseTransition,
          "--sr": riseTransition,
        },
      );
      animate(content, { ...contentShown }, contentIn);
    } else {
      animate(
        popup,
        { "--sw": px(from.w), "--sh": px(from.h), "--sr": px(from.h / 2) },
        surfaceFold,
      );
      animate(content, { ...contentHidden }, contentOut);
    }
  }, [animate, open, radius, reduceMotion, scope, source]);

  return (
    <Menu.Popup ref={scope} className="mobile-lab-morph-popup" data-morph={corner} {...props}>
      <span className={`mobile-lab-morph-surface ${className}`} aria-hidden="true" />
      <div ref={contentRef} className="mobile-lab-morph-content mobile-lab-stagger">
        {children}
      </div>
    </Menu.Popup>
  );
}
