import { Link, useParams } from "@tanstack/react-router";
import { Activity, Newspaper, Settings, SquarePen } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore } from "react";

import { Screen } from "./Screen";
import { useScreenActive } from "./screenContext";
import { scrollActiveScreenToTop } from "./screenLifecycle";
import { Stack } from "./Stack";
import { Tabs } from "./Tabs";
import "./screens.css";

const base = "/experiments/navigation/screens";
const itemIds = Array.from(
  { length: 40 },
  (_, index) => `item-${String(index + 1).padStart(2, "0")}`,
);

/** Root stack: the tab interface and a full-screen composer are siblings. */
export function ScreenShell() {
  return (
    <Stack.Root backBehavior="history">
      <div className="screen-shell">
        <Stack.Outlet />
      </div>
    </Stack.Root>
  );
}

/** Tabs own the bar; each tab's screens own their header, scroll region and footer. */
export function ScreenTabs() {
  return (
    <Tabs.Root switchBehavior="restore" onScrollToTop={scrollActiveScreenToTop}>
      <div className="screen-tabs">
        <div className="screen-tabs-content">
          <Tabs.Outlet />
        </div>
        <Tabs.List className="screen-tab-bar" aria-label="Workspace">
          <Tabs.Trigger className="nav-tab" screen="feed" to={`${base}/app/feed`}>
            <Newspaper size={20} aria-hidden="true" />
            <span>Feed</span>
          </Tabs.Trigger>
          <Tabs.Trigger className="nav-tab" screen="activity" to={`${base}/app/activity`}>
            <Activity size={20} aria-hidden="true" />
            <span>Lifecycle</span>
          </Tabs.Trigger>
          <Tabs.Trigger className="nav-tab" screen="settings" to={`${base}/app/settings`}>
            <Settings size={20} aria-hidden="true" />
            <span>Layout</span>
          </Tabs.Trigger>
        </Tabs.List>
      </div>
    </Tabs.Root>
  );
}

/** A nested stack without navigator chrome; its screens render their own headers. */
export function ScreenStack() {
  return (
    <Stack.Root backBehavior="history">
      <Stack.Outlet />
    </Stack.Root>
  );
}

export function FeedList() {
  const titleId = useId();
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <h1 id={titleId}>Feed</h1>
        <Link className="screen-header-action" to={`${base}/compose`}>
          <SquarePen size={18} aria-hidden="true" />
          Compose
        </Link>
      </Screen.Header>
      <Screen.Content>
        <p className="screen-note">
          This list scrolls inside its screen, not the document. Scroll, open an item, then go back
          with the header button or browser Back.
        </p>
        <ul className="screen-list">
          {itemIds.map((itemId) => (
            <li key={itemId}>
              <Link to="/experiments/navigation/screens/app/feed/$itemId" params={{ itemId }}>
                <span>Post {itemId.slice(5)}</span>
                <span className="screen-list-meta">Local fixture</span>
              </Link>
            </li>
          ))}
        </ul>
      </Screen.Content>
    </Screen>
  );
}

const paragraphs = Array.from(
  { length: 14 },
  (_, index) =>
    `Paragraph ${index + 1}. Fixture copy for testing an independent screen scroll region with a pinned header and footer. The footer stays above the tab bar and the home indicator.`,
);

export function FeedItem() {
  const { itemId } = useParams({ from: "/experiments/navigation/screens/app/feed/$itemId" });
  const titleId = useId();
  const replyId = useId();
  const [read, setRead] = useState(false);
  const [reply, setReply] = useState("");
  const [replies, setReplies] = useState<readonly { id: number; text: string }[]>([]);
  const index = itemIds.indexOf(itemId);
  const nextId = itemIds[index + 1];
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <Stack.Back className="nav-back" />
        <h1 id={titleId}>Post {itemId.slice(5)}</h1>
      </Screen.Header>
      <Screen.Content>
        <label className="screen-check">
          <input
            type="checkbox"
            checked={read}
            onChange={(event) => setRead(event.currentTarget.checked)}
          />
          Mark as read (local state; resets for a different post because the route remounts on
          parameter change)
        </label>
        {paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
        {nextId && (
          <Stack.Link
            className="nav-action"
            to="/experiments/navigation/screens/app/feed/$itemId"
            params={{ itemId: nextId }}
          >
            Next post
          </Stack.Link>
        )}
        {replies.length > 0 && (
          <ul className="screen-replies" aria-label="Replies">
            {replies.map(({ id, text }) => (
              <li key={id}>{text}</li>
            ))}
          </ul>
        )}
      </Screen.Content>
      <Screen.Footer>
        <form
          className="screen-reply"
          onSubmit={(event) => {
            event.preventDefault();
            const text = reply.trim();
            if (!text) return;
            setReplies((previous) => [...previous, { id: previous.length, text }]);
            setReply("");
          }}
        >
          <label htmlFor={replyId} className="sr-only">
            Reply
          </label>
          <input
            id={replyId}
            value={reply}
            placeholder="Reply (local only)"
            onChange={(event) => setReply(event.currentTarget.value)}
          />
          <button type="submit">Send</button>
        </form>
      </Screen.Footer>
    </Screen>
  );
}

let lifecycleLog: readonly string[] = [];
const logListeners = new Set<() => void>();

function logLifecycle(entry: string) {
  const time = new Date().toLocaleTimeString([], { hour12: false });
  lifecycleLog = [`${time} ${entry}`, ...lifecycleLog].slice(0, 12);
  for (const listener of logListeners) listener();
}

function subscribeLog(listener: () => void) {
  logListeners.add(listener);
  return () => {
    logListeners.delete(listener);
  };
}

function readLog() {
  return lifecycleLog;
}

/** Records mount versus activation. Ticks only while the screen is active. */
function LifecycleProbe({ name }: { name: string }) {
  const active = useScreenActive();
  const log = useSyncExternalStore(subscribeLog, readLog, readLog);
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    logLifecycle(`${name} mounted`);
    return () => logLifecycle(`${name} unmounted`);
  }, [name]);

  useEffect(() => {
    logLifecycle(`${name} ${active ? "activated" : "deactivated"}`);
    if (!active) return () => {};
    const timer = setInterval(() => setTicks((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [active, name]);

  return (
    <div className="screen-probe">
      <p>
        <span className="screen-status" data-active={active}>
          {active ? "Active" : "Inactive, still mounted"}
        </span>{" "}
        <span>Active seconds: {ticks}</span>
      </p>
      <h2>Session log</h2>
      <ol className="screen-log">
        {log.map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ol>
    </div>
  );
}

export function LifecycleScreen() {
  const titleId = useId();
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <h1 id={titleId}>Lifecycle</h1>
      </Screen.Header>
      <Screen.Content>
        <p className="screen-note">
          Open the slow screen. While its loader runs, this screen stays mounted but becomes
          inactive and its timer pauses. It unmounts only when the destination renders.
        </p>
        <Link className="nav-action" to={`${base}/app/activity/slow`}>
          Open slow screen (1.5 s loader)
        </Link>
        <LifecycleProbe name="Lifecycle" />
      </Screen.Content>
    </Screen>
  );
}

export function SlowScreen() {
  const titleId = useId();
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <Stack.Back className="nav-back" />
        <h1 id={titleId}>Slow screen</h1>
      </Screen.Header>
      <Screen.Content>
        <p className="screen-note">
          Going back remounts the Lifecycle screen: without retention, activation and mounting
          coincide except during pending navigation.
        </p>
        <LifecycleProbe name="Slow" />
      </Screen.Content>
    </Screen>
  );
}

function subscribeViewport(listener: () => void) {
  window.addEventListener("resize", listener);
  window.visualViewport?.addEventListener("resize", listener);
  return () => {
    window.removeEventListener("resize", listener);
    window.visualViewport?.removeEventListener("resize", listener);
  };
}

function readViewport() {
  const visual = window.visualViewport;
  return `${window.innerWidth}×${window.innerHeight} layout, ${Math.round(visual?.width ?? 0)}×${Math.round(visual?.height ?? 0)} visual`;
}

export function LayoutScreen() {
  const titleId = useId();
  const viewport = useSyncExternalStore(subscribeViewport, readViewport, () => "unknown");
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <h1 id={titleId}>Layout</h1>
      </Screen.Header>
      <Screen.Content>
        <p className="screen-note">
          Short content still fills the screen: the shell is sized to the dynamic viewport height
          and only the content region scrolls.
        </p>
        <dl className="screen-facts">
          <dt>Viewport</dt>
          <dd>{viewport}</dd>
          <dt>Scroll owner</dt>
          <dd>Screen content region</dd>
          <dt>Safe areas</dt>
          <dd>Bottom-most chrome pads env(safe-area-inset-bottom)</dd>
        </dl>
      </Screen.Content>
    </Screen>
  );
}

export function ComposeScreen() {
  const titleId = useId();
  const draftId = useId();
  return (
    <Screen aria-labelledby={titleId}>
      <Screen.Header>
        <Stack.Back className="nav-back" aria-label="Close composer" />
        <h1 id={titleId}>New post</h1>
      </Screen.Header>
      <Screen.Content>
        <p className="screen-note">
          A root-stack sibling of the tab interface. The tab bar is replaced, so this footer is the
          bottom-most chrome and pads the safe area itself.
        </p>
        <label htmlFor={draftId}>Draft</label>
        <textarea id={draftId} className="screen-draft" rows={6} />
      </Screen.Content>
      <Screen.Footer>
        <Stack.Back className="nav-action">Discard</Stack.Back>
      </Screen.Footer>
    </Screen>
  );
}
