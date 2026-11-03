# host_bridge

Synchronization layer between the main-thread UI and the Pyodide web worker.

Python libraries running in the worker expect a browser-shaped environment
(real DOM, real AudioContext). The main thread has that environment; the
worker doesn't. `host_bridge` sets up matched pairs of objects on either side
that mimic the browser API on the worker and forward real events / audio from
the host.

## Shape

```
                ┌──────────────────────┐
main thread     │   HostBridgehead     │
                │  ┌────────────────┐  │
                │  │ DomHostEndpoint│  │  real canvas + event listeners
                │  ├────────────────┤  │
                │  │ AudioHostEndpt.│  │  real AudioContext
                │  ├────────────────┤  │
                │  │      ...       │  |  future interfaces
                │  └────────────────┘  │
                └──────────┬───────────┘
                           │ Comlink
                ┌──────────┴───────────┐
web worker      │  WorkerBridgehead    │
                │  ┌────────────────┐  │
                │  │DomWorkerEndpt. │  │  fake window/document/canvas
                │  ├────────────────┤  │
                │  │AudioWorkerEndpt│  │  FakeAudioContext
                │  ├────────────────┤  │
                │  │      ...       │  |  future interfaces
                │  └────────────────┘  │
                └──────────────────────┘
```

## Roles

- **Bridgehead** - one per side (host, worker). Owns the Comlink handle to its counterpart
  and routes messages to the right endpoint by _scope_.
- **Endpoint** — one per resource scope (DOM, audio, ...), per side (host, worker). Owns the browser-shaped facade and drives it. Endpoints are self-contained (handshake, listener install, cleanup) and communicate with their peer via a channel provided by the bridgehead.

The wire is deliberately dumb: bridgeheads route by scope only. Message-type
routing lives inside each endpoint.

## Lifecycle

Every `runCode` call re-provisions from scratch. The worker drives:

1. `worker.disposeAll()` — tear down local endpoints
2. `host.reset()` — tear down host endpoints
3. `micropip.install(...)` — install Python packages
4. `host.provision(scope)` - setup host-side endpoint for each scope
5. `this.factoryFor(scope, imports)()` - setup worker-side endpoint for each scope

## Limitations

The host bridge only works with asyncified python code. I.E. Programs conatining pygame / gamegrid / gpanel / soundsystem
