import type { ListId } from "../tasks";
import type { Appearance, NewTaskRequest } from "./app-context";

import { Link, Outlet, useMatches, useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { Header } from "@/components/navigation/Header";
import { Layout } from "@/components/navigation/Layout";
import { headerBackClass } from "@/components/navigation/styles";
import { TabBar } from "@/components/navigation/TabBar";

import { AppContext } from "./app-context";
import { CreateTaskMenu } from "./CreateTaskMenu";
import { CustomizeSheet } from "./CustomizeNavigation";
import { destinationForRoute, nestedPageForRoute } from "./destinations";
import { defaultPreferences, menuDestinations } from "./navigation-preferences";
import { PageActions } from "./PageActions";

const darkQuery = "(prefers-color-scheme: dark)";

/** shadcn's neutral background in each theme, for the browser and Home Screen chrome (index.html). */
const themeColors = { light: "#ffffff", dark: "#0a0a0a" } as const;

function subscribeToColorScheme(onChange: () => void) {
  const query = window.matchMedia(darkQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersDark() {
  return useSyncExternalStore(
    subscribeToColorScheme,
    () => window.matchMedia(darkQuery).matches,
    () => false,
  );
}

/**
 * The page behind the app follows the chosen appearance too: the root element
 * carries shadcn's `dark` class, so overscroll and the area around the app
 * match, and the theme-color meta tags tint the browser's and the status bar's
 * chrome on devices that use them.
 */
function useDocumentAppearance(dark: boolean) {
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
      meta.content = dark ? themeColors.dark : themeColors.light;
    }
  }, [dark]);
}

export function TodoNavigation() {
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId });
  const destination = destinationForRoute(routeId);
  const nestedPage = nestedPageForRoute(routeId);
  // Session-only appearance; it follows the system by default.
  const [appearance, setAppearance] = useState<Appearance>("system");
  const prefersDark = usePrefersDark();
  const dark = appearance === "dark" || (appearance === "system" && prefersDark);
  const portalContainer = useRef<HTMLDivElement>(null);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [newTaskRequest, setNewTaskRequest] = useState<NewTaskRequest | null>(null);
  const takenRequest = useRef(0);
  useDocumentAppearance(dark);
  const context = useMemo(
    () => ({
      appearance,
      setAppearance,
      portalContainer,
      preferences,
      updatePreferences: setPreferences,
      hideCompleted,
      setHideCompleted,
      requestNewTask: (list: ListId) =>
        setNewTaskRequest((current) => ({ list, id: (current?.id ?? 0) + 1 })),
      takeNewTaskRequest: (list: ListId) => {
        if (newTaskRequest?.list !== list || takenRequest.current === newTaskRequest.id) {
          return false;
        }
        takenRequest.current = newTaskRequest.id;
        return true;
      },
    }),
    [appearance, preferences, hideCompleted, newTaskRequest],
  );

  const router = useRouter();
  const subscribeToNavigation = useCallback(
    (onNavigate: () => void) => router.subscribe("onResolved", onNavigate),
    [router],
  );
  return (
    <AppContext value={context}>
      <Layout
        dark={dark}
        portalContainer={portalContainer}
        header={
          nestedPage ? (
            <Header
              title={nestedPage.title}
              leading={
                <Link to="/settings" className={headerBackClass} aria-label="Back to Settings">
                  <ChevronLeft aria-hidden="true" />
                </Link>
              }
            />
          ) : (
            <Header
              title={destination?.label}
              trailing={
                destination ? (
                  <PageActions key={destination.id} id={destination.id} label={destination.label} />
                ) : null
              }
            />
          )
        }
        footer={
          <TabBar
            destination={destination}
            destinations={menuDestinations(preferences)}
            appName="Todo"
            renderLink={(item, props) => (
              <Link
                {...props}
                to={item.to}
                activeOptions={{ exact: true, includeSearch: false, includeHash: false }}
              />
            )}
            onSelect={(item) => {
              void router.navigate({ to: item.to });
            }}
            subscribeToNavigation={subscribeToNavigation}
            renderAction={(control) => <CreateTaskMenu {...control} />}
            Editor={CustomizeSheet}
            portalContainer={portalContainer}
          />
        }
      >
        <Outlet />
      </Layout>
    </AppContext>
  );
}
