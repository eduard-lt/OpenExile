import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  clearScreen: false,
  build: {
    // Six pages: the overlay, the preset list, the price check, the notes and the Ritual
    // favour frames over the game, and the main window.
    rollupOptions: {
      input: ["index.html", "presets.html", "price-check.html", "notes.html", "favours.html", "main.html"],
    },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
