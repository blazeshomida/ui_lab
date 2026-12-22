import type { ReactNode } from "react";

import { cn } from "cn";

/** The application supplies actions and title; a leading action uses the compact pushed-page header. */
export function Header({
  title,
  leading,
  trailing,
}: {
  title: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <header className="mobile-lab-header pt-4">
      <div
        className={cn(
          "mobile-lab-toolbar flex min-h-11 items-center gap-3",
          leading ? "mobile-lab-toolbar-nested" : "justify-between",
        )}
      >
        {leading}
        <h1
          className={
            leading ? "text-base font-semibold" : "min-w-0 text-3xl font-semibold tracking-tight"
          }
        >
          {title}
        </h1>
        {trailing}
      </div>
    </header>
  );
}
