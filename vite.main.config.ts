import { defineConfig } from "vite";

export default defineConfig({
  build: {
    lib: {
      entry: "electron/main.js",
      formats: ["es"],
      fileName: "main",
    },
    minify: false,
    rollupOptions: {
      external: ["electron"],
    },
  },
});
