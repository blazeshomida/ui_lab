import type { DestinationId } from "./destinations";
import type { KeyboardEvent, PointerEvent } from "react";

import { Eye, EyeOff, Menu } from "lucide-react";
import { MotionConfig, Reorder, useDragControls } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { useNavigationPreferences } from "./experiment-context";
import {
  canHide,
  defaultPreferences,
  destinationById,
  hiddenIds,
  moveVisible,
  reorderVisible,
  toggleHidden,
  visibleIds,
} from "./navigation-preferences";

const reorderSpring = { type: "spring", stiffness: 440, damping: 36 } as const;

interface RowProps {
  id: DestinationId;
  position: number;
  canHideRow: boolean;
  onToggle: (id: DestinationId) => void;
  onMove: (id: DestinationId, offset: -1 | 1) => void;
  onDragEnd: () => void;
  register: (key: string, element: HTMLButtonElement | null) => void;
}

function VisibleRow({ id, position, canHideRow, onToggle, onMove, onDragEnd, register }: RowProps) {
  const { label, icon: Icon } = destinationById(id);
  const controls = useDragControls();

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    controls.start(event);
  }

  function moveWithKeys(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    onMove(id, event.key === "ArrowUp" ? -1 : 1);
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
      whileDrag={{ scale: 1.02, zIndex: 2 }}
    >
      <Icon aria-hidden="true" />
      <span>{label}</span>
      {position < 3 && <span className="mobile-lab-row-detail">In bar</span>}
      <button
        type="button"
        ref={(element) => register(`eye-${id}`, element)}
        className="mobile-lab-row-action"
        aria-label={`Hide ${label}`}
        disabled={!canHideRow}
        onClick={() => onToggle(id)}
      >
        <Eye aria-hidden="true" />
      </button>
      <button
        type="button"
        ref={(element) => register(`grip-${id}`, element)}
        className="mobile-lab-row-action mobile-lab-grip"
        aria-label={`Reorder ${label}, position ${position + 1}. Use arrow keys.`}
        onPointerDown={startDrag}
        onKeyDown={moveWithKeys}
      >
        <Menu aria-hidden="true" />
      </button>
    </Reorder.Item>
  );
}

/**
 * The one customization list, presented as a sheet from More and as a pushed
 * page from Settings. Changes apply to the bar and More immediately.
 */
export function DestinationOrderList() {
  const [preferences, updatePreferences] = useNavigationPreferences();
  // During a pointer drag the list reorders locally; the shared order commits
  // on release so the bar does not reshuffle under the finger.
  const [draft, setDraft] = useState<readonly DestinationId[] | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const controlsRef = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const visible = draft ?? visibleIds(preferences);
  const hidden = hiddenIds(preferences);

  useEffect(() => {
    if (!pendingFocus.current) return;
    controlsRef.current.get(pendingFocus.current)?.focus({ preventScroll: true });
    pendingFocus.current = null;
  });

  function register(key: string, element: HTMLButtonElement | null) {
    if (element) controlsRef.current.set(key, element);
    else controlsRef.current.delete(key);
  }

  function toggle(id: DestinationId) {
    const nowHidden = !preferences.hidden.has(id);
    updatePreferences((current) => toggleHidden(current, id));
    pendingFocus.current = `eye-${id}`;
    setAnnouncement(`${destinationById(id).label} ${nowHidden ? "hidden" : "shown"}`);
  }

  function move(id: DestinationId, offset: -1 | 1) {
    const next = moveVisible(preferences, id, offset);
    updatePreferences(() => next);
    pendingFocus.current = `grip-${id}`;
    const position = visibleIds(next).indexOf(id) + 1;
    setAnnouncement(`${destinationById(id).label} moved to position ${position}`);
  }

  function commitDrag() {
    if (!draft) return;
    const order = draft;
    setDraft(null);
    updatePreferences((current) => reorderVisible(current, order));
  }

  return (
    <MotionConfig reducedMotion="user">
      <h2 className="mobile-lab-section-label">Visible destinations</h2>
      <Reorder.Group
        axis="y"
        values={[...visible]}
        onReorder={setDraft}
        className="mobile-lab-group"
        aria-label="Visible destinations"
      >
        {visible.map((id, position) => (
          <VisibleRow
            key={id}
            id={id}
            position={position}
            canHideRow={canHide(preferences)}
            onToggle={toggle}
            onMove={move}
            onDragEnd={commitDrag}
            register={register}
          />
        ))}
      </Reorder.Group>
      <h2 className="mobile-lab-section-label">Hidden destinations</h2>
      {hidden.length === 0 ? (
        <p className="mobile-lab-group mobile-lab-empty-group">No hidden items</p>
      ) : (
        <ul className="mobile-lab-group" aria-label="Hidden destinations">
          {hidden.map((id) => {
            const { label, icon: Icon } = destinationById(id);
            return (
              <li key={id} className="mobile-lab-row mobile-lab-row-muted" data-hidden-row={id}>
                <Icon aria-hidden="true" />
                <span>{label}</span>
                <button
                  type="button"
                  ref={(element) => register(`eye-${id}`, element)}
                  className="mobile-lab-row-action"
                  aria-label={`Show ${label}`}
                  onClick={() => toggle(id)}
                >
                  <EyeOff aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        className="mobile-lab-reset"
        onClick={() => {
          setDraft(null);
          updatePreferences(() => defaultPreferences);
          setAnnouncement("Navigation reset");
        }}
      >
        Reset navigation
      </button>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </MotionConfig>
  );
}
