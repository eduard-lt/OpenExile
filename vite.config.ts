import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  clearScreen: false,
  build: {
    // Four pages: the overlay, the preset list and the notes over the game, and the main
    // window.
    rollupOptions: { input: ["index.html", "presets.html", "notes.html", "main.html"] },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
