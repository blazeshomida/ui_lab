import { Link } from "@tanstack/react-router";

const linkClassName = "w-fit underline underline-offset-4";

// The templates are separate apps on the same origin, so these are plain links
// that load the page, not router links inside the lab.
const templateLinks = [
  { href: "/templates/base/", label: "Open the base todo template" },
  { href: "/templates/linear/", label: "Open the Linear todo template" },
  { href: "/templates/", label: "See all templates" },
] as const;

export function App() {
  return (
    <main className="mx-auto grid min-h-svh max-w-3xl content-center gap-4 p-8">
      <h1 className="text-3xl font-semibold tracking-tight">UI Lab</h1>
      <p className="text-muted-foreground">A workspace for UI and interaction experiments.</p>
      <Link className={linkClassName} to="/experiments/counter">
        Preview counter experiment
      </Link>
      <Link className={linkClassName} to="/experiments/navigation">
        Explore navigation experiments
      </Link>
      <Link className={linkClassName} to="/experiments/mobile-navigation">
        Explore mobile navigation
      </Link>
      <TemplateLinks />
    </main>
  );
}

export function TemplateLinks() {
  return (
    <section aria-labelledby="templates-heading" className="grid gap-4 pt-4">
      <h2 id="templates-heading" className="text-xl font-semibold tracking-tight">
        Templates
      </h2>
      <p className="text-muted-foreground">
        Working todo apps, each opened as its own app. Add one to your Home Screen to try it there.
      </p>
      {templateLinks.map(({ href, label }) => (
        <a key={href} className={linkClassName} href={href}>
          {label}
        </a>
      ))}
    </section>
  );
}
