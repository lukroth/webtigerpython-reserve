import vue from "@vitejs/plugin-vue";
import fs from "fs";
import { resolve } from "path";
import { defineConfig, loadEnv } from "vite";
import crossOriginIsolation from "vite-plugin-cross-origin-isolation";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const serverConfig = {
    host: "0.0.0.0",
    port: 8000,
  };

  if (env.VITE_USE_HTTPS_DEV_SERVER === "true") {
    serverConfig["https"] = {
      key: fs.readFileSync(
        resolve(__dirname, "webtigerpython.dev.local-key.pem"),
      ),
      cert: fs.readFileSync(resolve(__dirname, "webtigerpython.dev.local.pem")),
    };
  }

  return {
    server: serverConfig,
    watch: {
      ignored: ["**/node_modules/**", "**/TigerPython-Parser/**"],
      interval: 1000,
    },
    resolve: {
      alias: {
        "node-fetch": "node-fetch/lib/index.js",
        stream: "stream-browserify",
        process: "process/browser",
        zlib: "browserify-zlib",
        util: "util",
        https: "https-browserify",
        http: "stream-http",
        "@": "/src",
      },
    },
    esbuild: {
      target: "esnext",
    },
    plugins: [
      VitePWA({
        registerType: "autoUpdate",
        strategies: "injectManifest",
        includeAssets: [
          "favicon.ico",
          "apple-touch-icon.png",
          "masked-icon.svg",
          "**/*.js",
        ],
        srcDir: "src/pyodide",
        filename: "serviceWorker.ts",
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,gz}"],
        },
        manifest: {
          name: "WebTigerPython",
          short_name: "WTP",
          id: "WebTigerPython",
          description: "A Web Based Python IDE",
          theme_color: "#ffffff",
          background_color: "#ffffff",
          scope: "/",
          icons: [
            {
              src: "pwa/tigerjython-icon-192.png",
              sizes: "192x192",
              type: "image/png",
            },
            {
              src: "pwa/tigerjython-icon-512.png",
              sizes: "512x512",
              type: "image/png",
            },
          ],
          launch_handler: {
            client_mode: "auto",
          },
          orientation: "any",
          screenshots: [
            {
              src: "pwa/screenshot1.png",
              sizes: "1279x696",
              type: "image/png",
              label: "Screenshot 1",
              platform: "web",
            },
            {
              src: "pwa/screenshot2.png",
              sizes: "1279x696",
              type: "image/png",
              label: "Screenshot 2",
              platform: "web",
            },
          ],
          categories: [
            "productivity",
            "education",
            "development",
            "tools",
            "python",
            "ide",
          ],
          dir: "ltr",
          display_override: ["standalone", "minimal-ui"],
          file_handlers: [
            {
              action: "/handle_file",
              accept: {
                "text/plain": [".py"],
                "text/x-python": [".py"],
              },
            },
          ],
        },
      }),
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => ["md-linedivider"].includes(tag),
          },
        },
      }),
      crossOriginIsolation(),
    ],
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, "index.html"),
        },
        output: {
          manualChunks(id) {
            if (id.includes("node_modules")) {
              return id
                .toString()
                .split("node_modules/")[1]
                .split("/")[0]
                .toString();
            }
          },
        },
      },
    },
    worker: {
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
    optimizeDeps: {
      exclude: ["tone.js", "pyodide"],
    },
  };
});
