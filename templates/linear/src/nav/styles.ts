import type { ClassValue } from "cn";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { itemVariants } from "@/components/ui/item";

/*
 * Shared class names for the experiment, all Tailwind: shadcn's parts at
 * Luma's sizes and the chrome's own surfaces. The mobile-lab-* names carry no
 * styles; they stay on each element as hooks for the tests and the browser
 * harness.
 */

/**
 * shadcn's translucent menu surface (transform-menu.ts at shadcn-ui/ui
 * b37b8de): the popover colour at 70% with a 2xl backdrop blur and 150%
 * saturation. Every surface of the chrome uses it.
 */
export const glassClass =
  "border border-border bg-popover/70 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_8px_24px_rgb(0_0_0/12%)]";

/** The 2px focus outline for controls on the glass, where Luma's 30% ring is too faint. */
export const glassFocusClass =
  "focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

/** Controls drawn smaller than 44px keep a 44px touch target with an invisible layer. */
export const tapClass =
  "relative after:absolute after:top-1/2 after:left-1/2 after:size-[max(100%,44px)] after:-translate-1/2";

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
 * chrome and take the 2px focus outline; the rest use Luma's ring.
 */
export function ghostButtonClass(
  size: "icon-sm" | "icon" | "icon-lg" | "default" | "lg",
  { glass = false }: { glass?: boolean } = {},
  ...extra: ClassValue[]
) {
  return cn(
    buttonVariants({ variant: "ghost", size }),
    tapClass,
    transition,
    highlight,
    glass && glassFocusClass,
    ...extra,
  );
}

/** One muted surface for a list of rows; each row draws the hairline above it (rowClass). */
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
    // An inset hairline above every row but the first, not a border on each row's rounded top.
    "[&+&]:before:pointer-events-none [&+&]:before:absolute [&+&]:before:inset-x-(--separator-inset,16px) [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-border",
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

/** Keyboard focus on a menu row: a 2px outline inside the row. */
export const menuLinkFocusClass =
  "mobile-lab-menu-link focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring";

/** The menu surfaces the experiment draws itself: Luma's menu padding and the translucent highlight. */
export const menuContentClass =
  "p-1.5 **:data-[slot$=-item]:focus:bg-foreground/10 **:data-[slot$=-item]:data-highlighted:bg-foreground/10 **:data-[slot$=-separator]:bg-foreground/5";

export const sectionLabelClass = "px-3 text-sm text-muted-foreground";

/**
 * The Display menu and the section hints: the translucent glass, growing out
 * of Base UI's anchor point on the action menus' spring and fading quickly on
 * the way out. With reduced motion they only fade.
 */
export const floatingClass = cn(
  "mobile-lab-floating origin-(--transform-origin) border border-border bg-popover/70 text-popover-foreground backdrop-blur-2xl backdrop-saturate-150",
  "[transition:scale_750ms_var(--ease-corner-spring),opacity_160ms_ease-out]",
  "data-ending-style:scale-50 data-ending-style:opacity-0 data-starting-style:scale-50 data-starting-style:opacity-0",
  "data-ending-style:[transition:scale_180ms_cubic-bezier(0.4,0,1,1),opacity_140ms_ease-in]",
  "motion-reduce:[transition:opacity_150ms_ease]! motion-reduce:data-ending-style:scale-100 motion-reduce:data-starting-style:scale-100",
);

/**
 * One of the bar's four slots. Every icon is full strength in both themes, as
 * in Linear; the pill marks the selection. The overrides undo the ghost
 * Button's sizing, fills and ring for More, which shares these classes.
 */
export const slotClass = cn(
  "mobile-lab-slot group/slot relative isolate flex h-full min-w-0 flex-col items-center justify-center gap-1 rounded-full border-0 bg-transparent px-0.5",
  "text-[10px] leading-[1.2] font-[550] text-foreground no-underline transition-colors duration-160 ease-[ease] motion-reduce:duration-0",
  "hover:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent",
  "focus-visible:border-0 focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid",
);

/** A slot's icon grows a little while a scrub across the bar is over its slot. */
export const slotScrubScaleClass =
  "[transition:scale_260ms_var(--ease-corner-spring)] in-data-[scrubbing=true]:group-data-[scrub-over=true]/slot:scale-112";
export const slotIconClass = cn("size-5.5 flex-none", slotScrubScaleClass);
