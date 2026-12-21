import type { ClassValue } from "cn";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { itemVariants } from "@/components/ui/item";

/*
 * Shared class names for the experiment's shadcn parts at Luma's sizes. The
 * mobile-lab-* names stay on each element as hooks for the browser harness;
 * what still needs bespoke CSS (motion, glass, the bar, sheets, hairlines)
 * lives in mobile-navigation.css.
 */

/** Hover and open fills match the translucent menu's highlight (foreground at 10%). */
const highlight =
  "hover:bg-foreground/10 dark:hover:bg-foreground/10 aria-expanded:bg-foreground/10 data-popup-open:bg-foreground/10";

/**
 * Button's transition-all also animates the visibility a button inherits, so
 * one inside the More panel stays hidden, and skipped by Tab, until the first
 * animation frame after the panel shows. These are the properties it needs.
 */
const transition =
  "transition-[color,background-color,border-color,outline-color,box-shadow,translate]";

/**
 * A ghost button at a Luma size. `glass` buttons sit on the translucent
 * chrome and keep the 2px focus outline from mobile-navigation.css, because
 * Luma's 30% ring is too faint on light glass; the rest use Luma's ring.
 */
export function ghostButtonClass(
  size: "icon-sm" | "icon" | "icon-lg" | "default" | "lg",
  { glass = false }: { glass?: boolean } = {},
  ...extra: ClassValue[]
) {
  return cn(
    buttonVariants({ variant: "ghost", size }),
    "mobile-lab-tap",
    transition,
    highlight,
    glass && "focus-visible:border-transparent focus-visible:ring-0",
    ...extra,
  );
}

/** One muted surface for a list of rows; rows are split by inset hairlines in the CSS. */
export const groupClass = "mobile-lab-group flex flex-col rounded-3xl bg-muted p-1";

/** A grouped row on shadcn's Item at Luma's size. */
export function rowClass(
  size: "default" | "xs" = "default",
  { interactive = false }: { interactive?: boolean } = {},
  ...extra: ClassValue[]
) {
  return cn(
    itemVariants({ size }),
    "mobile-lab-row relative flex-nowrap text-left",
    interactive && "cursor-pointer not-disabled:hover:bg-foreground/5 disabled:cursor-default",
    ...extra,
  );
}

export const rowLabelClass = "min-w-0 flex-1 truncate font-medium";
export const rowValueClass =
  "mobile-lab-row-value inline-flex flex-none items-center gap-2 text-muted-foreground";
export const rowIconClass = "size-4 flex-none";
export const rowMutedIconClass = "size-4 flex-none text-muted-foreground";

/** A menu row with Luma's sizes and corners that nest inside a 22px menu with 6px padding. */
export const menuItemClass = cn(
  "flex cursor-default items-center gap-2.5 rounded-[calc(var(--radius-3xl)-(--spacing(1.5)))] px-3 py-2 text-sm font-medium outline-hidden select-none",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
);

/** The menu surfaces the experiment draws itself: Luma's menu padding and the translucent highlight. */
export const menuContentClass =
  "p-1.5 **:data-[slot$=-item]:focus:bg-foreground/10 **:data-[slot$=-item]:data-highlighted:bg-foreground/10 **:data-[slot$=-separator]:bg-foreground/5";

export const sectionLabelClass = "px-3 text-sm text-muted-foreground";
