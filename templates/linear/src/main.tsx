import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { router } from "@/router";

import { TasksProvider } from "./TasksProvider";
import "./index.css";

const element = document.getElementById("root");

if (!element) {
  throw new Error("Missing application root");
}

// Start in the device's light or dark setting; once the app renders, Settings > Display
// can change it (nav/MobileNavigation.tsx).
document.documentElement.classList.toggle(
  "dark",
  window.matchMedia("(prefers-color-scheme: dark)").matches,
);

createRoot(element).render(
  <StrictMode>
    <TasksProvider>
      <RouterProvider router={router} />
    </TasksProvider>
  </StrictMode>,
);
