import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";

export function createPlugins() {
  return [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss()];
}
