import type { MobileDestination } from "./destinations";
import type { MenuSheet } from "./OverflowMenu";
import type { Transition } from "motion/react";
import type { FocusEvent, MouseEvent } from "react";

import { Link, useRouter } from "@tanstack/react-router";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { CreateMenu } from "./CreateMenu";
import { useNavigationPreferences } from "./experiment-context";
import { barDestinations, slotFor } from "./navigation-preferences";
import { CustomizeSheet, WorkspaceSheet } from "./NavigationSheets";
import { DestinationMenu, MoreButton } from "./OverflowMenu";

// Bar geometry and motion follow Blaze's reference and Linear's recording: the
// bar's own glass surface pinches toward its centre while the tabs shrink and
// blur away, then springs up into the menu, whose rows sharpen in turn.
const barHeight = 60;
const barRadius = 30;
const expandedRadius = 32;
const expandedPadding = 10;
/** Space kept above the expanded bar, as in the reference. */
const viewportMargin = 100;
/** How far the surface pinches in, as a share of the bar's width. */
const pinchWidth = "66%";
const pinchHold = "70%";
/** A slightly bouncy spring: the menu grows a little past its height and settles. */
const growSpring = { type: "spring", stiffness: 340, damping: 24, mass: 1 } as const;
const settleSpring = { type: "spring", stiffness: 380, damping: 34, mass: 1 } as const;
const tabsOut = { duration: 0.18, ease: [0.4, 0, 1, 1] } as const;
const tabsIn = { duration: 0.24, delay: 0.12, ease: [0, 0, 0.2, 1] } as const;
const menuIn = { duration: 0.24, delay: 0.1, ease: [0, 0, 0.2, 1] } as const;
const menuOut = { duration: 0.12, ease: [0.4, 0, 1, 1] } as const;
const fade = { duration: 0.15 } as const;
const instant = { duration: 0 } as const;

// Opening: the surface pinches in first, holds narrow while it starts to rise,
// then widens back to the bar's width as the height springs past and settles.
const surfaceOpen: Transition = {
  width: {
    duration: 0.6,
    times: [0, 0.22, 0.42, 1],
    ease: ["easeOut", "linear", [0.2, 0.9, 0.25, 1]],
  },
  height: { ...growSpring, delay: 0.12 },
  borderRadius: { ...growSpring, delay: 0.12 },
};
const surfaceClose: Transition = {
  width: { duration: 0.42, times: [0, 0.4, 1], ease: ["easeOut", [0.2, 0.9, 0.25, 1]] },
  height: settleSpring,
  borderRadius: settleSpring,
};

interface BottomNavigationProps {
  destination: MobileDestination | undefined;
}

export function BottomNavigation({ destination }: BottomNavigationProps) {
  const router = useRouter();
  const [preferences] = useNavigationPreferences();
  const tabs = barDestinations(preferences);
  const activeSlot = slotFor(destination, preferences);
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const layoutGroupId = useId();
  const menuId = useId();
  const moreRef = useRef<HTMLButtonElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [expandedHeight, setExpandedHeight] = useState(barHeight);
  const [sheet, setSheet] = useState<MenuSheet | null>(null);
  // A header button closes the menu first; its sheet opens once focus is back on More.
  const pendingSheet = useRef<MenuSheet | null>(null);
  const wasOpen = useRef(false);
  // The closed menu stays visible while it fades out, then leaves the accessibility tree.
  const [panelHidden, setPanelHidden] = useState(true);
  if (menuOpen && panelHidden) setPanelHidden(false);

  const indicator = (
    <motion.span
      aria-hidden="true"
      className="mobile-lab-indicator"
      data-mobile-indicator=""
      layoutId="active-slot"
      initial={false}
      transition={{ layout: { duration: reduceMotion ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] } }}
    />
  );

  // History traversal can change destinations without pressing a menu link.
  useEffect(() => router.subscribe("onResolved", () => setMenuOpen(false)), [router]);

  // Size the expanded bar to its contents, leaving room above it; the list scrolls past that.
  useLayoutEffect(() => {
    const header = headerRef.current;
    const list = listRef.current;
    function measure() {
      if (!header || !list) return;
      const natural = expandedPadding * 2 + header.offsetHeight + list.offsetHeight;
      setExpandedHeight(Math.max(barHeight, Math.min(natural, innerHeight - viewportMargin)));
    }
    measure();
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    if (list) observer.observe(list);
    addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      removeEventListener("resize", measure);
    };
  }, []);

  // Opening moves focus to the current destination (or the menu itself); closing
  // returns it to More when it was inside the menu, then opens a pending sheet.
  useEffect(() => {
    if (menuOpen === wasOpen.current) return;
    wasOpen.current = menuOpen;
    const panel = panelRef.current;
    if (menuOpen) {
      const current = panel?.querySelector<HTMLElement>('[aria-current="page"]');
      (current ?? panel)?.focus({ preventScroll: true });
      return;
    }
    const focused = document.activeElement;
    if (!focused || focused === document.body || panel?.contains(focused)) {
      moreRef.current?.focus({ preventScroll: true });
    }
    if (pendingSheet.current) {
      setSheet(pendingSheet.current);
      pendingSheet.current = null;
    }
  }, [menuOpen]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (menuOpen && event.key === "Escape") setMenuOpen(false);
    }
    addEventListener("keydown", closeOnEscape);
    return () => removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  function closeWhenFocusLeaves(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget;
    if (next instanceof Node && !event.currentTarget.contains(next)) setMenuOpen(false);
  }

  // Pressing Create (or anything else in the chrome outside the bar) closes the menu.
  function closeFromOutside(event: MouseEvent<HTMLElement>) {
    if (menuOpen && event.target instanceof Node && !barRef.current?.contains(event.target)) {
      setMenuOpen(false);
    }
  }

  function openSheet(next: MenuSheet) {
    pendingSheet.current = next;
    setMenuOpen(false);
  }

  function closeSheet(isOpen: boolean) {
    if (!isOpen) setSheet(null);
  }

  return (
    <footer
      className="mobile-lab-chrome"
      data-create-open={createOpen}
      onClickCapture={closeFromOutside}
    >
      {menuOpen ? (
        // Presses outside the expanded bar dismiss it without reaching the page.
        <div className="mobile-lab-dismiss" data-mobile-dismiss="" aria-hidden="true" />
      ) : null}
      {/* The frame holds the bar's place in the row, so Create stays put while the surface pinches. */}
      <div className="mobile-lab-bar-frame">
        <motion.div
          ref={barRef}
          className="mobile-lab-bar mobile-lab-glass"
          data-expanded={menuOpen}
          initial={false}
          animate={{
            width: reduceMotion
              ? "100%"
              : menuOpen
                ? ["100%", pinchWidth, pinchHold, "100%"]
                : ["100%", "84%", "100%"],
            height: menuOpen ? expandedHeight : barHeight,
            borderRadius: menuOpen ? expandedRadius : barRadius,
          }}
          transition={reduceMotion ? instant : menuOpen ? surfaceOpen : surfaceClose}
        >
          <LayoutGroup id={layoutGroupId}>
            <motion.nav
              aria-label="Mobile destinations"
              className="mobile-lab-track"
              inert={menuOpen}
              aria-hidden={menuOpen}
              initial={false}
              animate={
                reduceMotion
                  ? { opacity: menuOpen ? 0 : 1 }
                  : {
                      opacity: menuOpen ? 0 : 1,
                      scale: menuOpen ? 0.7 : 1,
                      filter: menuOpen ? "blur(6px)" : "blur(0px)",
                    }
              }
              transition={reduceMotion ? fade : menuOpen ? tabsOut : tabsIn}
            >
              {tabs.map(({ id, label, to, icon: Icon }) => (
                <Link
                  key={id}
                  to={to}
                  activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
                  className="mobile-lab-slot"
                  data-mobile-slot={id}
                  data-selected={activeSlot === id}
                >
                  {activeSlot === id && indicator}
                  <Icon aria-hidden="true" size={22} strokeWidth={1.8} />
                  <span className="sr-only">{label}</span>
                </Link>
              ))}
              <MoreButton
                ref={moreRef}
                current={activeSlot === "more" ? destination : undefined}
                // The bar morphs into the menu, so the indicator stays on the route's slot
                // until a new destination is chosen.
                indicator={activeSlot === "more" ? indicator : null}
                open={menuOpen}
                menuId={menuId}
                onToggle={() => setMenuOpen((open) => !open)}
              />
            </motion.nav>
          </LayoutGroup>
          <motion.div
            ref={panelRef}
            id={menuId}
            className="mobile-lab-expanded"
            tabIndex={-1}
            inert={!menuOpen}
            aria-hidden={!menuOpen}
            initial={false}
            style={{ visibility: panelHidden ? "hidden" : "visible" }}
            animate={
              reduceMotion
                ? { opacity: menuOpen ? 1 : 0 }
                : {
                    opacity: menuOpen ? 1 : 0,
                    filter: menuOpen ? "blur(0px)" : "blur(8px)",
                  }
            }
            transition={reduceMotion ? fade : menuOpen ? menuIn : menuOut}
            onAnimationComplete={() => {
              if (!menuOpen) setPanelHidden(true);
            }}
            onBlur={closeWhenFocusLeaves}
          >
            <DestinationMenu
              headerRef={headerRef}
              listRef={listRef}
              onNavigate={() => setMenuOpen(false)}
              onOpenSheet={openSheet}
            />
          </motion.div>
        </motion.div>
      </div>
      <CreateMenu open={createOpen} onOpenChange={setCreateOpen} />
      <WorkspaceSheet
        open={sheet === "workspaces"}
        onOpenChange={closeSheet}
        finalFocus={moreRef}
      />
      <CustomizeSheet open={sheet === "customize"} onOpenChange={closeSheet} finalFocus={moreRef} />
    </footer>
  );
}
