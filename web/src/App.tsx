import { Link } from "@tanstack/react-router";

export function App() {
  return (
    <main className="mx-auto grid min-h-svh max-w-3xl content-center gap-4 p-8">
      <h1 className="text-3xl font-semibold tracking-tight">UI Lab</h1>
      <p className="text-muted-foreground">A workspace for UI and interaction experiments.</p>
      <Link className="w-fit underline underline-offset-4" to="/experiments/counter">
        Preview counter experiment
      </Link>
      <Link className="w-fit underline underline-offset-4" to="/experiments/navigation">
        Explore navigation experiments
      </Link>
      <Link className="w-fit underline underline-offset-4" to="/experiments/mobile-navigation">
        Explore mobile navigation
      </Link>
    </main>
  );
}
