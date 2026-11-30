import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  clearScreen: false,
  build: {
    // Three pages: the overlay and the preset list over the game, and the main window.
    rollupOptions: { input: ["index.html", "presets.html", "main.html"] },
  },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
