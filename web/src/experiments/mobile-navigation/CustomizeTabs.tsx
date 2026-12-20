import type { DestinationId } from "./destinations";
import type { PreferenceSection } from "./navigation-preferences";
import type { KeyboardEvent, PointerEvent } from "react";

import { GripVertical, Pin } from "lucide-react";
import { MotionConfig, Reorder, useDragControls } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { useNavigationPreferences } from "./experiment-context";
import {
  canPin,
  canUnpin,
  defaultPreferences,
  destinationById,
  maxPinned,
  moveWithinSection,
  reorderSection,
  togglePinned,
} from "./navigation-preferences";

const reorderSpring = { type: "spring", stiffness: 440, damping: 36 } as const;

interface RowProps {
  id: DestinationId;
  section: PreferenceSection;
  position: number;
  pinDisabled: boolean;
  onTogglePin: (id: DestinationId) => void;
  onMove: (section: PreferenceSection, id: DestinationId, offset: -1 | 1) => void;
  onDragEnd: () => void;
  register: (key: string, element: HTMLButtonElement | null) => void;
}

function CustomizeRow({
  id,
  section,
  position,
  pinDisabled,
  onTogglePin,
  onMove,
  onDragEnd,
  register,
}: RowProps) {
  const { label, icon: Icon } = destinationById(id);
  const controls = useDragControls();
  const pinned = section === "pinned";

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    controls.start(event);
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    onMove(section, id, event.key === "ArrowUp" ? -1 : 1);
  }

  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      transition={reorderSpring}
      className="mobile-lab-row"
      data-customize-row={id}
      data-section={section}
      whileDrag={{ scale: 1.02, zIndex: 2 }}
    >
      <button
        type="button"
        ref={(element) => register(`grip-${id}`, element)}
        className="mobile-lab-row-action mobile-lab-grip"
        aria-label={`Reorder ${label}, ${pinned ? "pinned" : "other"} position ${position + 1}. Use arrow keys.`}
        onPointerDown={startDrag}
        onKeyDown={moveWithKeys}
      >
        <GripVertical aria-hidden="true" />
      </button>
      <Icon aria-hidden="true" />
      <span>{label}</span>
      <button
        type="button"
        ref={(element) => register(`pin-${id}`, element)}
        className="mobile-lab-row-action mobile-lab-pin"
        data-pinned={pinned}
        aria-label={pinned ? `Unpin ${label}` : `Pin ${label}`}
        disabled={pinDisabled}
        onClick={() => onTogglePin(id)}
      >
        <Pin aria-hidden="true" />
      </button>
    </Reorder.Item>
  );
}

/**
 * The one customization list, presented as a sheet from More and as a pushed
 * page from Settings. Pinned destinations (up to three) fill the bar in order;
 * the others follow them in More. Changes apply immediately.
 */
export function DestinationOrderList() {
  const [preferences, updatePreferences] = useNavigationPreferences();
  // During a pointer drag a section reorders locally; the shared order commits
  // on release so the bar does not reshuffle under the finger.
  const [draft, setDraft] = useState<{
    section: PreferenceSection;
    order: readonly DestinationId[];
  } | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const controlsRef = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const full = !canPin(preferences);

  useEffect(() => {
    if (!pendingFocus.current) return;
    controlsRef.current.get(pendingFocus.current)?.focus({ preventScroll: true });
    pendingFocus.current = null;
  });

  function register(key: string, element: HTMLButtonElement | null) {
    if (element) controlsRef.current.set(key, element);
    else controlsRef.current.delete(key);
  }

  function sectionOrder(section: PreferenceSection) {
    return draft?.section === section ? draft.order : preferences[section];
  }

  function togglePin(id: DestinationId) {
    const nowPinned = !preferences.pinned.includes(id);
    updatePreferences((current) => togglePinned(current, id));
    pendingFocus.current = `pin-${id}`;
    setAnnouncement(
      `${destinationById(id).label} ${nowPinned ? "pinned to the bar" : "moved to More"}`,
    );
  }

  function move(section: PreferenceSection, id: DestinationId, offset: -1 | 1) {
    const next = moveWithinSection(preferences, section, id, offset);
    updatePreferences(() => next);
    pendingFocus.current = `grip-${id}`;
    const position = next[section].indexOf(id) + 1;
    setAnnouncement(`${destinationById(id).label} moved to position ${position}`);
  }

  function commitDrag() {
    if (!draft) return;
    const { section, order } = draft;
    setDraft(null);
    updatePreferences((current) => reorderSection(current, section, order));
  }

  function renderSection(section: PreferenceSection) {
    const ids = sectionOrder(section);
    return (
      <Reorder.Group
        axis="y"
        values={[...ids]}
        onReorder={(order) => setDraft({ section, order })}
        className="mobile-lab-group"
        aria-label={section === "pinned" ? "Pinned tabs" : "Other destinations"}
      >
        {ids.map((id, position) => (
          <CustomizeRow
            key={id}
            id={id}
            section={section}
            position={position}
            pinDisabled={section === "pinned" ? !canUnpin(preferences) : full}
            onTogglePin={togglePin}
            onMove={move}
            onDragEnd={commitDrag}
            register={register}
          />
        ))}
      </Reorder.Group>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="mobile-lab-section-heading">
        <h2 className="mobile-lab-section-label">Pinned</h2>
        <span className="mobile-lab-section-count" data-pinned-count={preferences.pinned.length}>
          {preferences.pinned.length} of {maxPinned}
        </span>
      </div>
      {renderSection("pinned")}
      <p className="mobile-lab-section-hint">
        {full
          ? `The bar holds ${maxPinned} tabs. Unpin one to pin another.`
          : "Pinned tabs appear in the bar in this order."}
      </p>
      <h2 className="mobile-lab-section-label">Other</h2>
      {renderSection("others")}
      <button
        type="button"
        className="mobile-lab-reset"
        onClick={() => {
          setDraft(null);
          updatePreferences(() => defaultPreferences);
          setAnnouncement("Tabs reset");
        }}
      >
        Reset tabs
      </button>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </MotionConfig>
  );
}
