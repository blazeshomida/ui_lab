import type { MobileDestination } from "./destinations";
import type { MenuSheet } from "./OverflowMenu";
import type { FocusEvent, MouseEvent } from "react";

import { Link, useRouter } from "@tanstack/react-router";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { useBarScrub } from "./bar-scrub";
import { CreateMenu } from "./CreateMenu";
import { useNavigationPreferences } from "./experiment-context";
import {
  contentHidden,
  contentIn,
  contentOut,
  contentShown,
  instant,
  pinchHoldShare,
  pinchShare,
  reducedFade,
  sourceHidden,
  sourceIn,
  sourceOut,
  sourceShown,
  surfaceClose,
  surfaceOpen,
} from "./menu-motion";
import { barDestinations, slotFor } from "./navigation-preferences";
import { CustomizeSheet, WorkspaceSheet } from "./NavigationSheets";
import { DestinationMenu, MoreButton } from "./OverflowMenu";

// Bar geometry follows Blaze's reference; the motion is shared with the other
// menus in menu-motion.ts (the bar's surface pinches toward its centre while the
// tabs shrink and blur away, then springs up into the menu).
const barHeight = 60;
const barRadius = 30;
const expandedRadius = 32;
const expandedPadding = 10;
/** Space kept above the expanded bar, as in the reference. */
const viewportMargin = 100;
const percent = (share: number) => `${share * 100}%`;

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
  const trackRef = useRef<HTMLElement>(null);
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
    enabled: !menuOpen && !createOpen,
    activeSlot,
    onSelect(slot) {
      if (slot === "more") {
        setMenuOpen(true);
        return;
      }
      const tab = tabs.find(({ id }) => id === slot);
      if (tab && slot !== activeSlot) void router.navigate({ to: tab.to });
    },
  });
  // While scrubbing, the indicator follows the finger instead of sitting in its slot.
  const slotIndicator = scrub.active ? null : indicator;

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
      <motion.div
        className="mobile-lab-bar-frame"
        initial={false}
        // Create's menu takes the chrome's place: the bar shrinks, blurs and fades as the More tabs do.
        animate={
          reduceMotion ? { opacity: createOpen ? 0 : 1 } : createOpen ? sourceHidden : sourceShown
        }
        transition={reduceMotion ? reducedFade : createOpen ? sourceOut : sourceIn}
      >
        <motion.div
          ref={barRef}
          className="mobile-lab-bar mobile-lab-glass"
          data-expanded={menuOpen}
          initial={false}
          animate={{
            width: reduceMotion
              ? "100%"
              : menuOpen
                ? ["100%", percent(pinchShare), percent(pinchHoldShare), "100%"]
                : ["100%", "84%", "100%"],
            height: menuOpen ? expandedHeight : barHeight,
            borderRadius: menuOpen ? expandedRadius : barRadius,
          }}
          transition={reduceMotion ? instant : menuOpen ? surfaceOpen : surfaceClose}
        >
          <LayoutGroup id={layoutGroupId}>
            <motion.nav
              ref={trackRef}
              aria-label="Mobile destinations"
              className="mobile-lab-track"
              data-scrubbing={scrub.active}
              {...scrub.handlers}
              inert={menuOpen}
              aria-hidden={menuOpen}
              initial={false}
              animate={
                reduceMotion ? { opacity: menuOpen ? 0 : 1 } : menuOpen ? sourceHidden : sourceShown
              }
              transition={reduceMotion ? reducedFade : menuOpen ? sourceOut : sourceIn}
            >
              {tabs.map(({ id, label, to, icon: Icon }) => (
                <Link
                  key={id}
                  to={to}
                  activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
                  className="mobile-lab-slot"
                  data-mobile-slot={id}
                  data-selected={activeSlot === id}
                  data-scrub-over={scrub.over === id}
                >
                  {activeSlot === id && slotIndicator}
                  <Icon aria-hidden="true" size={22} strokeWidth={1.8} />
                  <span className="sr-only">{label}</span>
                </Link>
              ))}
              <MoreButton
                ref={moreRef}
                current={activeSlot === "more" ? destination : undefined}
                // The bar morphs into the menu, so the indicator stays on the route's slot
                // until a new destination is chosen.
                indicator={activeSlot === "more" ? slotIndicator : null}
                scrubOver={scrub.over === "more"}
                open={menuOpen}
                menuId={menuId}
                onToggle={() => setMenuOpen((open) => !open)}
              />
              {scrub.active ? (
                <motion.span
                  aria-hidden="true"
                  className="mobile-lab-indicator mobile-lab-scrub-indicator"
                  data-mobile-scrub-indicator=""
                  style={{ x: scrub.left, width: scrub.width, borderRadius: 999 }}
                />
              ) : null}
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
              reduceMotion ? { opacity: menuOpen ? 1 : 0 } : menuOpen ? contentShown : contentHidden
            }
            transition={reduceMotion ? reducedFade : menuOpen ? contentIn : contentOut}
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
      </motion.div>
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
