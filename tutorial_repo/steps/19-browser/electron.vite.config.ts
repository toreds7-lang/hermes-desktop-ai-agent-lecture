// electron.vite.config.ts: how to build the parts of the app.
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import path from "node:path";

export default defineConfig({
  main: {},
  preload: {
    build: {
      // A sandboxed preload script must be a CommonJS file.
      rollupOptions: {
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    root: path.join(import.meta.dirname, "src/renderer"),
    plugins: [react()],
  },
});
