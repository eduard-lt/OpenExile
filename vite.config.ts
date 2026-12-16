import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  clearScreen: false,
  build: {
    // Five pages: the overlay, the preset list, the price check and the notes over the
    // game, and the main window.
    rollupOptions: {
      input: ["index.html", "presets.html", "price-check.html", "notes.html", "main.html"],
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
