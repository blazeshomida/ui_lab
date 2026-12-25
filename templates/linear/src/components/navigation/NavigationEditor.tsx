import type { NavigationDestination } from "./destination";
import type { ListEntry, NavigationPreferences } from "./navigation-preferences";
import type { KeyboardEvent, PointerEvent, RefObject } from "react";

import { cn } from "cn";
import { Eye, EyeOff, GripVertical, Info } from "lucide-react";
import { motion, MotionConfig, Reorder, useDragControls } from "motion/react";
import { Fragment, useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@/components/ui/popover";

import { destinationById } from "./destination";
import {
  barSize,
  canHide,
  fromList,
  hiddenMarker,
  moveInList,
  toggleHidden,
  toList,
} from "./navigation-preferences";
import { sectionLabelClass } from "./styles";

/** The labels between sections of the one reorder list. */
const listBreakClass = cn(
  "mobile-lab-list-break flex list-none items-center gap-1 pt-4.5 pb-1",
  sectionLabelClass,
);

const reorderSpring = { type: "spring", stiffness: 440, damping: 36 } as const;

interface RowProps<Id extends string> {
  destination: NavigationDestination<Id>;
  hidden: boolean;
  /** The row's place among visible destinations; hidden rows have none. */
  position: number;
  hideDisabled: boolean;
  onToggleHidden: (id: Id) => void;
  onMove: (id: Id, offset: -1 | 1) => void;
  onDragEnd: (id: Id) => void;
  register: (key: string, element: HTMLButtonElement | null) => void;
}

function CustomizeRow<Id extends string>({
  destination,
  hidden,
  position,
  hideDisabled,
  onToggleHidden,
  onMove,
  onDragEnd,
  register,
}: RowProps<Id>) {
  const { id, label, icon: Icon } = destination;
  const controls = useDragControls();
  const inBar = !hidden && position < barSize;
  const place = hidden
    ? "hidden"
    : `position ${position + 1}, ${inBar ? "in the tab bar" : "in More"}`;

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
    <Item
      render={
        <Reorder.Item
          value={id}
          dragListener={false}
          dragControls={controls}
          onDragEnd={() => onDragEnd(id)}
          transition={reorderSpring}
          whileDrag={{ scale: 1.02, zIndex: 2 }}
        />
      }
      size="xs"
      // Motion positions the rows; the dragged one keeps its card surface.
      className={cn(
        "mobile-lab-row bg-muted",
        hidden && "mobile-lab-row-muted text-muted-foreground",
      )}
      data-customize-row={id}
      data-section={hidden ? "hidden" : "visible"}
      data-in-bar={inBar}
    >
      <Button
        type="button"
        ref={(element) => register(`grip-${id}`, element)}
        variant="ghost"
        size="icon-lg"
        className="mobile-lab-row-action mobile-lab-grip touch-target-44 -ml-2 cursor-grab touch-none text-muted-foreground"
        // Dragging a row by its grip reorders it rather than swiping the sheet away.
        data-base-ui-swipe-ignore=""
        aria-label={`Reorder ${label}, ${place}. Use arrow keys.`}
        onPointerDown={startDrag}
        onKeyDown={moveWithKeys}
      >
        <GripVertical aria-hidden="true" />
      </Button>
      <ItemMedia variant="icon">
        <Icon aria-hidden="true" />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{label}</ItemTitle>
      </ItemContent>
      {hidden ? (
        <Button
          type="button"
          ref={(element) => register(`show-${id}`, element)}
          variant="ghost"
          size="icon-lg"
          className="mobile-lab-row-action touch-target-44 text-muted-foreground"
          aria-label={`Show ${label}`}
          onClick={() => onToggleHidden(id)}
        >
          <EyeOff aria-hidden="true" />
        </Button>
      ) : (
        <Button
          type="button"
          ref={(element) => register(`hide-${id}`, element)}
          variant="ghost"
          size="icon-lg"
          className="mobile-lab-row-action touch-target-44 text-muted-foreground"
          aria-label={`Hide ${label}`}
          disabled={hideDisabled}
          onClick={() => onToggleHidden(id)}
        >
          <Eye aria-hidden="true" />
        </Button>
      )}
    </Item>
  );
}

/**
 * The label between the pinned rows and the rest of the same list. It is not
 * a reorder item, so it stays after the third row while rows move past it.
 */
/** The sheet's accessible description; sighted users get each section's info hint instead. */
export const customizeDescription = `The top ${barSize} destinations are pinned to the tab bar and the rest are in More. Drag a row to reorder it, or into Hidden to hide it.`;

const sectionHints = {
  pinned: `Pinned destinations fill the tab bar in this order. It always shows ${barSize}.`,
  more: "More lists these after your pinned tabs. Drag one above the line to pin it.",
  hidden:
    "Hidden destinations stay out of the tab bar and More. Customize stays in the More header.",
} as const;

/** A small info button on a section label; tapping it shows the section's hint. */
type Container = RefObject<HTMLDivElement | null>;
function SectionInfo({
  section,
  label,
  container,
}: {
  section: keyof typeof sectionHints;
  label: string;
  container: Container;
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="mobile-lab-section-info touch-target-44 text-muted-foreground hover:text-foreground data-popup-open:text-foreground"
          />
        }
        aria-label={`About ${label}`}
        data-section-info={section}
      >
        <Info aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        container={container}
        side="top"
        align="start"
        sideOffset={6}
        // The hint keeps the menus' translucent glass over the solid popover, with one backdrop blur.
        className="mobile-lab-hint-popup w-auto max-w-[min(18rem,var(--available-width))] border border-border bg-popover/70 text-popover-foreground backdrop-blur-2xl backdrop-saturate-150"
      >
        <PopoverDescription className="text-popover-foreground">
          {sectionHints[section]}
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}

function MoreLabel({ container }: { container: Container }) {
  return (
    <motion.li layout="position" className={listBreakClass} data-list-break="more">
      <span>More</span>
      <SectionInfo container={container} section="more" label="More" />
    </motion.li>
  );
}

/**
 * An empty section inside the list. Rows dragged onto it cross into that
 * section, because it sits on the far side of the label they pass.
 */
function EmptySection({ section, title, hint }: { section: string; title: string; hint: string }) {
  return (
    <motion.li
      layout="position"
      className="mobile-lab-empty-item list-none"
      data-empty-section={section}
    >
      <Empty className="mobile-lab-empty-section min-h-12 gap-0.5 rounded-3xl border-[1.5px] border-foreground/18 p-4">
        <EmptyHeader className="gap-0.5">
          <EmptyTitle className="text-sm font-medium text-muted-foreground">{title}</EmptyTitle>
          <EmptyDescription className="text-sm/relaxed">{hint}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    </motion.li>
  );
}

/**
 * The Hidden label is a reorder item that cannot be picked up: rows dragged
 * past it swap sides, which hides or shows them in one gesture.
 */
function HiddenLabel({ container }: { container: Container }) {
  return (
    <Reorder.Item
      value={hiddenMarker}
      dragListener={false}
      transition={reorderSpring}
      className={listBreakClass}
      data-list-break="hidden"
    >
      <span>Hidden</span>
      <SectionInfo container={container} section="hidden" label="Hidden" />
    </Reorder.Item>
  );
}

function describeMove<Id extends string>(next: NavigationPreferences<Id>, id: Id, label: string) {
  if (next.hidden.includes(id)) return `${label} hidden`;
  const position = next.visible.indexOf(id) + 1;
  const place = position <= barSize ? "in the tab bar" : "in More";
  return `${label} moved to position ${position}, ${place}`;
}

/**
 * The one customization list, presented as a sheet from More and as a pushed
 * page from Settings. As in Linear, the bar always shows the first three
 * visible destinations: Pinned is simply the top of one ordered list, so
 * dragging a row across the More label changes the bar, and dragging it
 * across the Hidden label hides or shows it.
 */
interface NavigationEditorProps<Id extends string> {
  destinations: readonly NavigationDestination<Id>[];
  preferences: NavigationPreferences<Id>;
  onChange: (preferences: NavigationPreferences<Id>) => void;
  onReset: () => void;
  container: Container;
}
export function NavigationEditor<Id extends string>({
  destinations,
  preferences,
  onChange,
  onReset,
  container,
}: NavigationEditorProps<Id>) {
  // During a pointer drag the list reorders locally; the shared order commits
  // on release so the bar does not reshuffle under the finger.
  const [draft, setDraft] = useState<readonly ListEntry<Id>[] | null>(null);
  const [announcement, setAnnouncement] = useState("");
  // Set when a move would leave fewer than three visible, until the next change.
  const [floorBlocked, setFloorBlocked] = useState(false);
  const controlsRef = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const hideAllowed = canHide(preferences);
  const list = draft ?? toList(preferences);
  const markerAt = list.indexOf(hiddenMarker);
  // Empty sections follow the committed lists, so they stay put (and stay a
  // drop target) while a drag reorders the draft.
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

  function refuseFloor() {
    setFloorBlocked(true);
    setAnnouncement(`The tab bar always shows ${barSize}, so keep at least ${barSize} visible`);
  }

  function apply(next: NavigationPreferences<Id>) {
    setFloorBlocked(false);
    onChange(next);
  }

  function toggleHide(id: Id) {
    const nowHidden = !preferences.hidden.includes(id);
    apply(toggleHidden(preferences, id));
    pendingFocus.current = nowHidden ? `show-${id}` : `hide-${id}`;
    setAnnouncement(
      `${destinationById(destinations, id).label} ${nowHidden ? "hidden" : "shown in More"}`,
    );
  }

  function move(id: Id, offset: -1 | 1) {
    const next = moveInList(preferences, id, offset);
    pendingFocus.current = `grip-${id}`;
    if (next === preferences) {
      // Only crossing into Hidden at the floor is refused; the list ends are no-ops.
      if (offset === 1 && preferences.visible.at(-1) === id) refuseFloor();
      return;
    }
    apply(next);
    setAnnouncement(describeMove(next, id, destinationById(destinations, id).label));
  }

  function commitDrag(id: Id) {
    if (!draft) return;
    const next = fromList(preferences, draft);
    setDraft(null);
    if (draft.indexOf(hiddenMarker) < barSize) {
      refuseFloor();
      return;
    }
    if (next === preferences) return;
    apply(next);
    setAnnouncement(describeMove(next, id, destinationById(destinations, id).label));
  }

  return (
    <MotionConfig reducedMotion="user">
      {floorBlocked || !hideAllowed ? (
        <p className="mobile-lab-list-note mx-3 mt-2 text-sm" data-floor-blocked={floorBlocked}>
          The tab bar always shows {barSize}, so keep at least {barSize} visible.
        </p>
      ) : null}
      <div className="mobile-lab-section-heading mx-3 mt-4.5 mb-1 flex items-center gap-1">
        <h2
          className={cn("mobile-lab-section-label", sectionLabelClass, "px-0")}
          id={pinnedLabelId}
        >
          Pinned
        </h2>
        <SectionInfo container={container} section="pinned" label="Pinned" />
      </div>
      <ItemGroup
        render={<Reorder.Group axis="y" values={[...list]} onReorder={setDraft} />}
        // Pinned and Other are one reorder list split into two cards: the rows carry the
        // card background and corners, and "Other" sits between them as a section label.
        className={cn(
          "mobile-lab-group mobile-lab-split-group gap-0 bg-transparent p-0 [--separator-inset:12px]",
          "[&>.mobile-lab-list-break+.mobile-lab-row]:rounded-t-3xl [&>.mobile-lab-row]:rounded-none [&>.mobile-lab-row:first-child]:rounded-t-3xl",
          "[&>.mobile-lab-row:has(+.mobile-lab-list-break)]:rounded-b-3xl [&>.mobile-lab-row:last-child]:rounded-b-3xl",
        )}
        aria-labelledby={pinnedLabelId}
      >
        {list.map((entry, index) => {
          if (entry === hiddenMarker) {
            return (
              <Fragment key={entry}>
                {preferences.visible.length === barSize ? (
                  <EmptySection
                    section="more"
                    title="Nothing in More"
                    hint="Drag a hidden row here to show it in More."
                  />
                ) : null}
                <HiddenLabel container={container} />
                {preferences.hidden.length === 0 ? (
                  <EmptySection
                    section="hidden"
                    title="No hidden items"
                    hint="Drag a row here to hide it."
                  />
                ) : null}
              </Fragment>
            );
          }
          const hidden = index > markerAt;
          return (
            <Fragment key={entry}>
              <CustomizeRow
                destination={destinationById(destinations, entry)}
                hidden={hidden}
                position={index}
                hideDisabled={!hideAllowed}
                onToggleHidden={toggleHide}
                onMove={move}
                onDragEnd={commitDrag}
                register={register}
              />
              {index === barSize - 1 && !hidden ? <MoreLabel container={container} /> : null}
            </Fragment>
          );
        })}
      </ItemGroup>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        className="mobile-lab-reset mt-4 w-full"
        onClick={() => {
          setDraft(null);
          setFloorBlocked(false);
          onReset();
          setAnnouncement("Tabs reset");
        }}
      >
        Reset tabs
      </Button>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </MotionConfig>
  );
}
