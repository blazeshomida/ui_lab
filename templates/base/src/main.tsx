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

// Follow the device's light or dark setting with shadcn's `dark` class.
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const applyScheme = () => document.documentElement.classList.toggle("dark", darkQuery.matches);
applyScheme();
darkQuery.addEventListener("change", applyScheme);

createRoot(element).render(
  <StrictMode>
    <TasksProvider>
      <RouterProvider router={router} />
    </TasksProvider>
  </StrictMode>,
);
