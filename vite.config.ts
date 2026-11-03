/// <reference path="./vite-plugin-cross-origin-isolation.d.ts" />

import vue from "@vitejs/plugin-vue";
import fs from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import {
  defineConfig,
  loadEnv,
  normalizePath,
  type ProxyOptions,
  type ServerOptions,
} from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { viteStaticCopy } from "vite-plugin-static-copy";

const __dirname = dirname(fileURLToPath(import.meta.url));

const PYODIDE_EXCLUDE = ["!**/*.{md,html}", "!**/*.d.ts", "!**/node_modules"];

export function viteStaticCopyPyodide() {
  const pyodideDir = dirname(fileURLToPath(import.meta.resolve("pyodide")));
  return viteStaticCopy({
    targets: [
      {
        src: [join(pyodideDir, "*")].concat(PYODIDE_EXCLUDE).map(normalizePath),
        dest: "pyodide",
      },
    ],
  });
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const serverConfig: ServerOptions = {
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

  // Same-origin reverse proxy for the microbit/Calliope hardware simulators.
  // These are cross-origin iframes that send no COOP/COEP/CORP headers of
  // their own, so they can never become cross-origin isolated themselves -
  // which used to make them hang indefinitely once our own page's COEP
  // header was actually enforced (crossOriginIsolated === true, both here
  // and in nginx.conf for real deployments). Proxying them under our own
  // origin sidesteps the problem entirely, since COEP doesn't restrict
  // same-origin iframes at all. Mirrored in nginx.conf for production.
  //
  // Cookie/Set-Cookie are stripped in both directions - the browser treats
  // these paths as same-origin, so it would otherwise attach our own session
  // cookies to every request sent to this third party, and relay any
  // Set-Cookie it sends back as if it came from us.
  const stripCookies: NonNullable<ProxyOptions["configure"]> = (proxy) => {
    proxy.on("proxyReq", (proxyReq) => {
      proxyReq.removeHeader("cookie");
    });
    proxy.on("proxyRes", (proxyRes) => {
      delete proxyRes.headers["set-cookie"];
    });
  };
  const sameOriginProxy = {
    "/microbit-sim": {
      target: "https://python-simulator.usermbit.org",
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/microbit-sim/, ""),
      configure: stripCookies,
    },
    "/calliope-sim": {
      target: "https://simulator.python.calliope.cc",
      changeOrigin: true,
      rewrite: (path: string) => path.replace(/^\/calliope-sim/, ""),
      configure: stripCookies,
    },
  };
  serverConfig["proxy"] = sameOriginProxy;

  return {
    base: "./",
    server: serverConfig,
    preview: {
      proxy: sameOriginProxy,
    },
    watch: {
      ignored: ["**/node_modules/**", "**/TigerPython-Parser/**"],
      interval: 1000,
    },
    resolve: {
      alias: {
        "node-fetch": "node-fetch/lib/index.js",
        stream: "stream-browserify",
        process: "process",
        zlib: "browserify-zlib",
        util: "util",
        https: "https-browserify",
        http: "stream-http",
        // pyodide.js and sql-wasm.js reference these only in Node-only code paths that
        // never run in the browser; shim to an empty module to silence Vite's
        // "externalized for browser compatibility" warning instead of bundling a polyfill.
        fs: resolve(__dirname, "src/emptyNodeShim.js"),
        path: resolve(__dirname, "src/emptyNodeShim.js"),
        crypto: resolve(__dirname, "src/emptyNodeShim.js"),
        url: resolve(__dirname, "src/emptyNodeShim.js"),
        vm: resolve(__dirname, "src/emptyNodeShim.js"),
        child_process: resolve(__dirname, "src/emptyNodeShim.js"),
        "@": resolve(__dirname, "src"),
      },
    },
    esbuild: {
      target: "esnext",
    },
    plugins: [
      viteStaticCopyPyodide(),
      VitePWA({
        registerType: "autoUpdate",
        strategies: "injectManifest",
        includeAssets: [
          "favicon.ico",
          "pwa/tigerjython-icon-180.png",
          "pwa/masked-icon.svg",
          "**/*.js",
        ],
        srcDir: "src/pyodide",
        filename: "serviceWorker.ts",
        // Without a SW in dev, the sync-message fallback used when the page
        // isn't crossOriginIsolated (i.e. embedded cross-origin) can never open
        // its channel, and every run is silently dropped.
        devOptions: {
          enabled: true,
          type: "module",
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,gz}"],
        },
        injectManifest: {
          maximumFileSizeToCacheInBytes: 1024 * 1024 * 1024,
        },
        manifest: {
          name: "WebTigerPython",
          short_name: "WTP",
          id: "WebTigerPython",
          description: "A Web Based Python IDE",
          theme_color: "#ff5200",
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
      {
        // Needed for SharedArrayBuffer (Synclink's Atomics.wait-based sync
        // FS bridge) - both dev and preview need this, since the previous
        // vite-plugin-cross-origin-isolation package only wired
        // configureServer (vite dev), silently leaving `vite preview` (what
        // playwrightprod/CI actually runs) without the headers at all. Real
        // deployments are unaffected since nginx.conf sets its own headers.
        //
        // The app also embeds cross-origin iframes (the microbit/Calliope
        // hardware simulators, see MicrobitAndRoboticsSimulator.vue) that
        // send no COEP/CORP header of their own - "credentialless" was
        // tried here as a way to relax require-corp for exactly that case,
        // but it made the simulator iframe hang/time out entirely
        // (confirmed in Docker: both attempts hit the full 10-minute test
        // timeout). require-corp stays; the simulator iframes are now
        // proxied under our own origin instead (see sameOriginProxy above),
        // which sidesteps the conflict since COEP doesn't restrict
        // same-origin iframes at all.
        name: "cross-origin-isolation",
        configureServer(server) {
          server.middlewares.use((_req, res, next) => {
            res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
            res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((_req, res, next) => {
            res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
            res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
            next();
          });
        },
      },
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
