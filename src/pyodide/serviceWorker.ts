import { serviceWorkerFetchListener } from "sync-message";
import { clientsClaim } from "workbox-core";
import { precacheAndRoute } from "workbox-precaching";

declare let self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();

// self.__WB_MANIFEST is default injection point
precacheAndRoute(self.__WB_MANIFEST);

const eventlistener = serviceWorkerFetchListener();

const eventlistenerfunc: EventListener = (e: Event) => {
  if (e instanceof FetchEvent) {
    eventlistener(e);
  }
};

addEventListener("fetch", eventlistenerfunc);
