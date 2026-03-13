import { serviceWorkerFetchListener } from "sync-message";
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import { precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { StaleWhileRevalidate } from "workbox-strategies";

declare let self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();

// self.__WB_MANIFEST is default injection point
precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  ({ url }) => {
    const urlString = url.toString();
    return (
      urlString.startsWith("https://cdn.jsdelivr.net/") || // Pyodide
      urlString.includes("ethz") ||
      url.hostname.includes("localhost") ||
      url.hostname.includes("127.0.0.1")
    );
  },
  new StaleWhileRevalidate({
    cacheName: "everything",
    plugins: [
      new ExpirationPlugin({ maxEntries: 30 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);

const eventlistener = serviceWorkerFetchListener();

const eventlistenerfunc: EventListener = (e: Event) => {
  if (e instanceof FetchEvent) {
    eventlistener(e);
  }
};

addEventListener("fetch", eventlistenerfunc);
