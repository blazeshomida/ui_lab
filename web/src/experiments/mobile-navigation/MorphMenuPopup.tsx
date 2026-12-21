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
  reducedFade,
  surfaceFold,
} from "./menu-motion";
import { menuContentClass } from "./styles";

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
      <div
        ref={contentRef}
        className={cn("mobile-lab-morph-content mobile-lab-stagger", menuContentClass)}
      >
        {children}
      </div>
    </Menu.Popup>
  );
}
