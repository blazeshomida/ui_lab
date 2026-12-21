import { Link, Outlet } from "@tanstack/react-router";

import { lists } from "./tasks";

/** The app frame: a title, one tab per list and the current list below. */
export function Layout() {
  return (
    // Clears the notch, the home indicator and the rounded corners when opened from the Home Screen.
    <div className="mx-auto min-h-dvh max-w-xl pt-[max(16px,env(safe-area-inset-top))] pr-[max(16px,env(safe-area-inset-right))] pb-[max(24px,env(safe-area-inset-bottom))] pl-[max(16px,env(safe-area-inset-left))]">
      <header className="grid gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Todo</h1>
        <nav aria-label="Lists" className="flex gap-1">
          {lists.map((list) => (
            <Link
              key={list.id}
              to={list.to}
              activeOptions={{ exact: true }}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
            >
              {list.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mt-6">
        <Outlet />
      </main>
    </div>
  );
}
