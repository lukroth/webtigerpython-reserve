import { readMessage, uuidv4, type Channel } from "sync-message";

// Fallback for when SharedArrayBuffer/crossOriginIsolated isn't available
// (e.g. WTP embedded cross-origin without a cooperating parent - see
// FILESYSTEM.md). Stands in for Synclink's Remote<FileWorkerSyncApi> proxy
// well enough that fileWorkerFS.ts's existing call sites - all shaped like
// `(proxy.someOp(args) as any).syncify()` - work completely unchanged: any
// property access returns a callable, and calling it returns an object with
// a `.syncify()` that performs one blocking round trip.
//
// The round trip itself: post {op, args, messageId} down `requestPort`
// (plain async postMessage, not blocking) to the file worker, then block via
// sync-message's readMessage() - a synchronous XHR the browser's networking
// stack genuinely parks on, no SharedArrayBuffer/Atomics involved - waiting
// for the file worker to answer via writeMessageFromWorker() once it's
// handled the request. See syncMessageWorkerBridge.ts for the write side.
export function makeSyncMessageProxy(
  requestPort: MessagePort,
  channel: Channel,
): unknown {
  return new Proxy(
    {},
    {
      get(_target, op: string) {
        // Without this, `proxy.then` resolves (via the trap below) to a
        // function - making the Promise machinery mistake this Proxy for a
        // thenable the moment it's passed to resolveFileWorkerProxy(). It
        // then calls `proxy.then(resolve, reject)` to "unwrap" it, our fake
        // .then() ignores both callbacks, and the real promise never
        // settles - a silent, permanent hang with no error anywhere
        // (confirmed empirically: this cost real debugging time).
        if (op === "then") return undefined;
        return (...args: unknown[]) => {
          const call = {
            syncify(): unknown {
              const messageId = uuidv4();
              requestPort.postMessage({ op, args, messageId });
              const response = readMessage(channel, messageId, {
                timeout: 15000,
              }) as { result?: unknown; error?: unknown } | null;
              if (response === null) {
                throw new Error(
                  `fileWorkerSyncMessageProxy: request "${op}" timed out`,
                );
              }
              if ("error" in response) throw response.error;
              return response.result;
            },
            // Synclink's calls are awaitable; awaiting one here must yield
            // the result, not this object.
            then(
              resolve: (value: unknown) => void,
              reject: (reason: unknown) => void,
            ) {
              try {
                resolve(call.syncify());
              } catch (err) {
                reject(err);
              }
            },
          };
          return call;
        };
      },
    },
  );
}
