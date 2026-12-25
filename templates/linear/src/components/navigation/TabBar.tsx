import type { NavigationDestination, RenderNavigationLink } from "./destination";
import type { MenuSheet } from "./OverflowMenu";
import type { ComponentType, ReactNode, RefObject } from "react";

import { cn } from "cn";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { Fragment, useEffect, useId, useRef, useState } from "react";

import { useBarScrub } from "./bar-scrub";
import { barDestinations, slotFor } from "./destination";
import { LayoutFooter } from "./Layout";
import { reducedFade, sourceHidden, sourceIn, sourceOut, sourceShown } from "./menu-motion";
import { OverflowMenu, MoreButton } from "./OverflowMenu";
import { glassClass, slotClass, slotIconClass } from "./styles";

// Bar geometry follows Blaze's reference. The menus that take the chrome's place
// (More out of the whole bar, Create out of its button) share menu-motion.ts.

/** The selection pill behind a slot's icon: the translucent menu's highlight. */
const indicatorClass =
  "mobile-lab-indicator pointer-events-none absolute -z-1 rounded-[inherit] bg-foreground/10 shadow-[0_1px_3px_rgb(0_0_0/8%)]";

interface ActionControl {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface TabBarProps<D extends NavigationDestination> {
  destination: D | undefined;
  destinations: readonly D[];
  appName: string;
  renderLink: RenderNavigationLink<D>;
  onSelect: (destination: D) => void;
  subscribeToNavigation: (onNavigate: () => void) => () => void;
  renderAction?: (control: ActionControl) => ReactNode;
  Editor?: ComponentType<ActionControl & { finalFocus: RefObject<HTMLButtonElement | null> }>;
  /** Where the More menu portals to, so it takes the app's theme. */
  portalContainer?: RefObject<HTMLElement | null> | undefined;
}

export function TabBar<D extends NavigationDestination>({
  destination,
  destinations,
  appName,
  renderLink,
  onSelect,
  subscribeToNavigation,
  renderAction,
  Editor,
  portalContainer,
}: TabBarProps<D>) {
  const tabs = barDestinations(destinations);
  const activeSlot = slotFor(destination, destinations);
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const layoutGroupId = useId();
  const menuId = useId();
  const moreRef = useRef<HTMLButtonElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLElement>(null);
  const [sheet, setSheet] = useState<MenuSheet | null>(null);
  // Customize closes the menu first; its sheet opens once focus is back on More.
  const pendingSheet = useRef<MenuSheet | null>(null);
  // While either menu takes the chrome's place, the bar shrinks, blurs and fades.
  const barHidden = menuOpen || actionOpen;

  const indicator = (
    <motion.span
      aria-hidden="true"
      className={cn(indicatorClass, "inset-0")}
      data-mobile-indicator=""
      layoutId="active-slot"
      // Only the position animates between slots; the size is always the slot's own,
      // so a measurement taken while the bar is mid-transform can't distort it.
      layout="position"
      initial={false}
      transition={{ layout: { duration: reduceMotion ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] } }}
    />
  );

  // Press and slide across the bar to pick a tab; releasing on More opens the menu.
  const scrub = useBarScrub({
    track: trackRef,
    enabled: !menuOpen && !actionOpen,
    activeSlot,
    onSelect(slot) {
      if (slot === "more") {
        setMenuOpen(true);
        return;
      }
      const tab = tabs.find(({ id }) => id === slot);
      if (tab && slot !== activeSlot) onSelect(tab);
    },
  });
  // While scrubbing, the indicator follows the finger instead of sitting in its slot.
  const slotIndicator = scrub.active ? null : indicator;

  // History traversal can change destinations without pressing a menu link.
  useEffect(() => subscribeToNavigation(() => setMenuOpen(false)), [subscribeToNavigation]);

  function openSheet(next: MenuSheet) {
    pendingSheet.current = next;
    setMenuOpen(false);
  }

  function openPendingSheet() {
    if (!pendingSheet.current) return;
    setSheet(pendingSheet.current);
    pendingSheet.current = null;
  }

  function closeSheet(isOpen: boolean) {
    if (!isOpen) setSheet(null);
  }

  return (
    // The floating chrome: the bar grows upward into the More menu, and Create stays at the bottom beside it.
    <LayoutFooter data-create-open={actionOpen}>
      {/* The anchor holds the bar's place in the row and its resting size, so Create stays
          put and the More menu grows out of the whole bar while the bar itself fades. */}
      <div
        ref={anchorRef}
        // Three tabs plus More at 72px each, shrinking to fit narrow screens.
        className="mobile-lab-bar-anchor relative h-15 w-[298px] min-w-0 flex-[0_1_auto]"
      >
        <motion.div
          // While Create's menu is open the bar can't be pressed; while More's is, the
          // open menu stands in for it, so the faded bar leaves the tab order.
          className="mobile-lab-bar-frame absolute inset-0 origin-bottom group-data-[create-open=true]/chrome:pointer-events-none"
          inert={menuOpen}
          initial={false}
          // A menu takes the chrome's place: the bar shrinks, blurs and fades while it grows.
          animate={
            reduceMotion ? { opacity: barHidden ? 0 : 1 } : barHidden ? sourceHidden : sourceShown
          }
          transition={reduceMotion ? reducedFade : barHidden ? sourceOut : sourceIn}
        >
          <div
            // The glass sits on the frame's bottom edge, centred.
            className={cn(
              "mobile-lab-bar mobile-lab-glass absolute inset-x-0 bottom-0 isolate mx-auto h-15 w-full overflow-hidden rounded-[30px]",
              glassClass,
            )}
          >
            <LayoutGroup id={layoutGroupId}>
              <nav
                ref={trackRef}
                aria-label="Mobile destinations"
                // Vertical swipes still scroll the page; sideways ones scrub across the tabs (bar-scrub.ts).
                className="mobile-lab-track absolute inset-x-1 bottom-1 isolate grid h-12.5 touch-pan-y grid-cols-4 select-none"
                data-scrubbing={scrub.active}
                {...scrub.handlers}
              >
                {tabs.map((tab) => {
                  const { id, label, icon: Icon } = tab;
                  return (
                    <Fragment key={id}>
                      {renderLink(tab, {
                        className: slotClass,
                        "data-mobile-slot": id,
                        "data-selected": activeSlot === id,
                        "data-scrub-over": scrub.over === id,
                        children: (
                          <>
                            {activeSlot === id && slotIndicator}
                            <Icon aria-hidden="true" strokeWidth={1.8} className={slotIconClass} />
                            <span className="sr-only">{label}</span>
                          </>
                        ),
                      })}
                    </Fragment>
                  );
                })}
                <MoreButton
                  ref={moreRef}
                  current={activeSlot === "more" ? destination : undefined}
                  // The indicator stays on the route's slot until a new destination is chosen.
                  indicator={activeSlot === "more" ? slotIndicator : null}
                  scrubOver={scrub.over === "more"}
                  open={menuOpen}
                  menuId={menuId}
                  onToggle={() => setMenuOpen((open) => !open)}
                />
                {scrub.active ? (
                  <motion.span
                    aria-hidden="true"
                    // Its pill radius is set inline, because the track it sits in has none.
                    className={cn(indicatorClass, "mobile-lab-scrub-indicator inset-y-0 left-0")}
                    data-mobile-scrub-indicator=""
                    style={{ x: scrub.left, width: scrub.width, borderRadius: 999 }}
                  />
                ) : null}
              </nav>
            </LayoutGroup>
          </div>
        </motion.div>
      </div>
      <OverflowMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        onClosed={openPendingSheet}
        menuId={menuId}
        bar={anchorRef}
        more={moreRef}
        container={portalContainer}
        destinations={destinations}
        appName={appName}
        renderLink={renderLink}
        onOpenSheet={Editor ? openSheet : undefined}
      />
      {renderAction?.({ open: actionOpen, onOpenChange: setActionOpen })}
      {Editor && (
        <Editor open={sheet === "customize"} onOpenChange={closeSheet} finalFocus={moreRef} />
      )}
    </LayoutFooter>
  );
}
