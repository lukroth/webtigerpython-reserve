import { defineConfig } from "vite";

export default defineConfig({
  build: {
    lib: {
      entry: "electron/preload.ts",
      formats: ["cjs"],
      fileName: "preload",
    },
    minify: false,
    rollupOptions: {
      external: ["electron"],
    },
  },
});
