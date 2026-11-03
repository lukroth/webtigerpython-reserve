import type { Channel } from "sync-message";

// sync-message's own writeMessage() awaits `navigator.serviceWorker.ready`
// before its fetch() (see node_modules/sync-message/lib/index.ts,
// writeMessageServiceWorker) - but `navigator.serviceWorker` is undefined in
// a dedicated Worker's global scope (confirmed empirically: it throws
// "Cannot read properties of undefined (reading 'ready')"). The readiness
// wait isn't actually required for the fetch to be intercepted though -
// interception depends on the client/controller relationship, which is
// already established by the time this worker exists (the page that spawned
// it registered and awaited the service worker first). This is otherwise
// the same POST-and-retry loop as writeMessageServiceWorker, minus that one
// unavailable API.
export async function writeMessageFromWorker(
  channel: Channel,
  message: unknown,
  messageId: string,
): Promise<void> {
  if (channel.type !== "serviceWorker") {
    throw new Error(
      "writeMessageFromWorker only supports serviceWorker-type channels",
    );
  }
  const url = channel.baseUrl + "/write";
  const start = Date.now();
  for (;;) {
    const response = await fetch(url, {
      method: "POST",
      body: JSON.stringify({ message, messageId }),
    });
    if (response.status === 200) return;
    if (Date.now() - start >= channel.timeout) {
      throw new Error(
        `writeMessageFromWorker: POST ${url} kept failing (last status ${response.status})`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
