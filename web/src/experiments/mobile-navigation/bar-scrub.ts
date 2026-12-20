import type { MotionValue } from "motion/react";
import type { MouseEvent, PointerEvent, RefObject } from "react";

import { animate, useMotionValue, useReducedMotion, useTransform, useVelocity } from "motion/react";
import { useRef, useState } from "react";

/** Distance a press travels sideways before it becomes a scrub instead of a tap. */
const scrubThreshold = 8;
/** The indicator trails the finger on a stiff spring, so it stretches with speed. */
const followSpring = { type: "spring", stiffness: 700, damping: 45 } as const;
/** Release: the indicator settles into the chosen slot. */
const landSpring = { type: "spring", stiffness: 520, damping: 34 } as const;

interface Slot {
  id: string;
  left: number;
  width: number;
}

interface Press {
  pointerId: number;
  startX: number;
  startY: number;
  slots: Slot[];
  trackLeft: number;
  trackWidth: number;
}

export interface BarScrub {
  /** True from the moment a press turns into a scrub until the indicator lands. */
  active: boolean;
  /** The slot under the finger while scrubbing. */
  over: string | null;
  /** The indicator's left edge and width, widened with speed about its centre. */
  left: MotionValue<number>;
  width: MotionValue<number>;
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
    onClickCapture: (event: MouseEvent<HTMLElement>) => void;
  };
}

interface BarScrubOptions {
  track: RefObject<HTMLElement | null>;
  enabled: boolean;
  /** The slot that holds the indicator now, where a cancelled scrub returns. */
  activeSlot: string | undefined;
  onSelect: (slot: string) => void;
}

/**
 * Press-and-slide selection for the tab bar, like iOS: once a press moves sideways
 * the indicator leaves its slot and follows the finger, stretching with speed, and
 * releasing selects the slot under the finger. A press that doesn't move stays a tap.
 */
export function useBarScrub({ track, enabled, activeSlot, onSelect }: BarScrubOptions): BarScrub {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const x = useMotionValue(0);
  const slotWidthValue = useMotionValue(0);
  const velocity = useVelocity(x);
  // Stretch by widening, not by scaleX, so the pill's rounded ends keep their shape.
  const stretch = useTransform(velocity, (speed) => Math.min(Math.abs(speed) / 4000, 0.3));
  const width = useTransform(() => slotWidthValue.get() * (1 + stretch.get()));
  const indicatorLeft = useTransform(() => x.get() - (slotWidthValue.get() * stretch.get()) / 2);
  const press = useRef<Press | null>(null);
  const scrubbing = useRef(false);
  const suppressClick = useRef(false);

  function measure(event: PointerEvent<HTMLElement>): Press | null {
    const element = track.current;
    if (!element) return null;
    const bounds = element.getBoundingClientRect();
    const slots = Array.from(
      element.querySelectorAll<HTMLElement>("[data-mobile-slot]"),
      (slot) => {
        const rect = slot.getBoundingClientRect();
        return {
          id: slot.dataset["mobileSlot"] ?? "",
          left: rect.left - bounds.left,
          width: rect.width,
        };
      },
    );
    return {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      slots,
      trackLeft: bounds.left,
      trackWidth: bounds.width,
    };
  }

  /** The indicator's left edge, centred on the finger and kept inside the track. */
  function followLeft(current: Press, clientX: number, slotWidth: number) {
    const centre = clientX - current.trackLeft;
    return Math.min(Math.max(centre - slotWidth / 2, 0), current.trackWidth - slotWidth);
  }

  function slotUnder(current: Press, clientX: number): Slot | undefined {
    const centre = clientX - current.trackLeft;
    let nearest: Slot | undefined;
    for (const slot of current.slots) {
      if (
        !nearest ||
        Math.abs(slot.left + slot.width / 2 - centre) <
          Math.abs(nearest.left + nearest.width / 2 - centre)
      ) {
        nearest = slot;
      }
    }
    return nearest;
  }

  function moveTo(left: number, transition: typeof followSpring | typeof landSpring) {
    return animate(x, left, reduceMotion ? { duration: 0 } : transition);
  }

  function land(slot: Slot | undefined) {
    scrubbing.current = false;
    press.current = null;
    setOver(null);
    if (!slot) {
      setActive(false);
      return;
    }
    void moveTo(slot.left, landSpring).then(() => {
      if (!scrubbing.current) setActive(false);
    });
  }

  return {
    active,
    over,
    left: indicatorLeft,
    width,
    handlers: {
      onPointerDown(event) {
        if (!enabled || event.button !== 0) return;
        press.current = measure(event);
      },
      onPointerMove(event) {
        const current = press.current;
        if (!current || current.pointerId !== event.pointerId) return;
        const slotWidth = current.slots[0]?.width ?? 0;
        if (!scrubbing.current) {
          const dx = event.clientX - current.startX;
          const dy = event.clientY - current.startY;
          // A mostly vertical press is someone scrolling past the bar; let it go.
          if (Math.abs(dy) > scrubThreshold && Math.abs(dy) > Math.abs(dx)) {
            press.current = null;
            return;
          }
          if (Math.abs(dx) <= scrubThreshold) return;
          scrubbing.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          const from = current.slots.find((slot) => slot.id === activeSlot);
          x.jump(from?.left ?? followLeft(current, event.clientX, slotWidth));
          slotWidthValue.set(slotWidth);
          setActive(true);
        }
        void moveTo(followLeft(current, event.clientX, slotWidth), followSpring);
        const slot = slotUnder(current, event.clientX);
        setOver(slot?.id ?? null);
      },
      onPointerUp(event) {
        const current = press.current;
        if (!current || current.pointerId !== event.pointerId) return;
        if (!scrubbing.current) {
          press.current = null;
          return;
        }
        // The release would also click whatever is under it; the scrub has already chosen.
        suppressClick.current = true;
        setTimeout(() => {
          suppressClick.current = false;
        }, 0);
        const slot = slotUnder(current, event.clientX);
        land(slot);
        if (slot) onSelect(slot.id);
      },
      onPointerCancel(event) {
        const current = press.current;
        if (!current || current.pointerId !== event.pointerId) return;
        if (scrubbing.current) land(current.slots.find((slot) => slot.id === activeSlot));
        press.current = null;
      },
      onClickCapture(event) {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
