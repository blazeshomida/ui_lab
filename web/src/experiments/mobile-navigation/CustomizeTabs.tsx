import type { DestinationId } from "./destinations";
import type { KeyboardEvent, PointerEvent } from "react";

import { Eye, EyeOff, GripVertical } from "lucide-react";
import { motion, MotionConfig, Reorder, useDragControls } from "motion/react";
import { Fragment, useEffect, useId, useRef, useState } from "react";

import { useNavigationPreferences } from "./experiment-context";
import {
  barSize,
  canHide,
  defaultPreferences,
  destinationById,
  moveVisible,
  reorderVisible,
  toggleHidden,
} from "./navigation-preferences";

const reorderSpring = { type: "spring", stiffness: 440, damping: 36 } as const;

interface RowProps {
  id: DestinationId;
  position: number;
  hideDisabled: boolean;
  onToggleHidden: (id: DestinationId) => void;
  onMove: (id: DestinationId, offset: -1 | 1) => void;
  onDragEnd: () => void;
  register: (key: string, element: HTMLButtonElement | null) => void;
}

function CustomizeRow({
  id,
  position,
  hideDisabled,
  onToggleHidden,
  onMove,
  onDragEnd,
  register,
}: RowProps) {
  const { label, icon: Icon } = destinationById(id);
  const controls = useDragControls();
  const inBar = position < barSize;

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
      data-section="visible"
      data-in-bar={inBar}
      whileDrag={{ scale: 1.02, zIndex: 2 }}
    >
      <button
        type="button"
        ref={(element) => register(`grip-${id}`, element)}
        className="mobile-lab-row-action mobile-lab-grip"
        aria-label={`Reorder ${label}, position ${position + 1}, ${inBar ? "in the tab bar" : "in More"}. Use arrow keys.`}
        onPointerDown={startDrag}
        onKeyDown={moveWithKeys}
      >
        <GripVertical aria-hidden="true" />
      </button>
      <Icon aria-hidden="true" />
      <span>{label}</span>
      <button
        type="button"
        ref={(element) => register(`hide-${id}`, element)}
        className="mobile-lab-row-action"
        aria-label={`Hide ${label}`}
        disabled={hideDisabled}
        onClick={() => onToggleHidden(id)}
      >
        <Eye aria-hidden="true" />
      </button>
    </Reorder.Item>
  );
}

/**
 * The label between the pinned rows and the rest of the same list. It is not
 * a reorder item, so it stays after the third row while rows move past it.
 */
function OtherLabel({ empty }: { empty: boolean }) {
  return (
    <motion.li layout="position" className="mobile-lab-list-break" data-list-break="other">
      <span>Other</span>
      {empty ? <span className="mobile-lab-row-detail">No other destinations</span> : null}
    </motion.li>
  );
}

/**
 * The one customization list, presented as a sheet from More and as a pushed
 * page from Settings. As in Linear, the bar always shows the first three
 * visible destinations: Pinned is simply the top of one ordered list, so
 * dragging a row across the Other label changes the bar. Hidden ones appear
 * in neither the bar nor More.
 */
export function DestinationOrderList() {
  const [preferences, updatePreferences] = useNavigationPreferences();
  // During a pointer drag the list reorders locally; the shared order commits
  // on release so the bar does not reshuffle under the finger.
  const [draft, setDraft] = useState<readonly DestinationId[] | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const controlsRef = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const hideAllowed = canHide(preferences);
  const order = draft ?? preferences.visible;
  const pinnedLabelId = useId();

  useEffect(() => {
    if (!pendingFocus.current) return;
    controlsRef.current.get(pendingFocus.current)?.focus({ preventScroll: true });
    pendingFocus.current = null;
  });

  function register(key: string, element: HTMLButtonElement | null) {
    if (element) controlsRef.current.set(key, element);
    else controlsRef.current.delete(key);
  }

  function toggleHide(id: DestinationId) {
    const nowHidden = !preferences.hidden.includes(id);
    updatePreferences((current) => toggleHidden(current, id));
    pendingFocus.current = nowHidden ? `show-${id}` : `hide-${id}`;
    setAnnouncement(`${destinationById(id).label} ${nowHidden ? "hidden" : "shown in More"}`);
  }

  function move(id: DestinationId, offset: -1 | 1) {
    const next = moveVisible(preferences, id, offset);
    updatePreferences(() => next);
    pendingFocus.current = `grip-${id}`;
    const position = next.visible.indexOf(id) + 1;
    const place = position <= barSize ? "in the tab bar" : "in More";
    setAnnouncement(`${destinationById(id).label} moved to position ${position}, ${place}`);
  }

  function commitDrag() {
    if (!draft) return;
    const next = draft;
    setDraft(null);
    updatePreferences((current) => reorderVisible(current, next));
  }

  return (
    <MotionConfig reducedMotion="user">
      <h2 className="mobile-lab-section-label" id={pinnedLabelId}>
        Pinned
      </h2>
      <Reorder.Group
        axis="y"
        values={[...order]}
        onReorder={setDraft}
        className="mobile-lab-group mobile-lab-split-group"
        aria-labelledby={pinnedLabelId}
      >
        {order.map((id, position) => (
          <Fragment key={id}>
            <CustomizeRow
              id={id}
              position={position}
              hideDisabled={!hideAllowed}
              onToggleHidden={toggleHide}
              onMove={move}
              onDragEnd={commitDrag}
              register={register}
            />
            {position === barSize - 1 ? <OtherLabel empty={order.length === barSize} /> : null}
          </Fragment>
        ))}
      </Reorder.Group>
      <p className="mobile-lab-section-hint">
        {hideAllowed
          ? `The top ${barSize} are pinned to the tab bar. Drag a row past Other to swap it out.`
          : `The tab bar always shows ${barSize}, so keep at least ${barSize} visible.`}
      </p>
      <h2 className="mobile-lab-section-label">Hidden</h2>
      {preferences.hidden.length === 0 ? (
        <p className="mobile-lab-group mobile-lab-empty-group">No hidden items</p>
      ) : (
        <ul className="mobile-lab-group" aria-label="Hidden destinations">
          {preferences.hidden.map((id) => {
            const { label, icon: Icon } = destinationById(id);
            return (
              <li
                key={id}
                className="mobile-lab-row mobile-lab-row-muted"
                data-customize-row={id}
                data-section="hidden"
              >
                <Icon aria-hidden="true" />
                <span>{label}</span>
                <button
                  type="button"
                  ref={(element) => register(`show-${id}`, element)}
                  className="mobile-lab-row-action"
                  aria-label={`Show ${label}`}
                  onClick={() => toggleHide(id)}
                >
                  <EyeOff aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mobile-lab-section-hint">
        Hidden destinations stay out of the bar and More. Customize stays in the More header.
      </p>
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
