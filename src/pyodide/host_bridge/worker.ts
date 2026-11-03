import * as Comlink from "comlink";
import { PyodideInterface } from "pyodide";
import { AudioWorkerEndpoint } from "./audio/worker";
import { DomWorkerEndpoint } from "./dom/worker";
import { Channel, Endpoint } from "./endpoint";
import { collectProvisioning, pickDomModule, Scope } from "./resources";

import type { HostBridgehead } from "./host";

/**
 * Worker-side bridgehead — module-level singleton exposed to main via
 * `Comlink.expose({ bridgehead })`. Init happens after Pyodide loads; before
 * that only `dispatch` is safe to call (returns undefined for unknown keys).
 */
export class WorkerBridgehead {
  private pyodide: PyodideInterface | null = null;
  private host: Comlink.Remote<HostBridgehead> | null = null;
  private endpoints = new Map<Scope, Endpoint>();

  init(pyodide: PyodideInterface, host: Comlink.Remote<HostBridgehead>): void {
    this.pyodide = pyodide;
    this.host = host;
  }

  async dispatch(scope: string, data: any): Promise<any> {
    const ep = this.endpoints.get(scope as Scope);
    return ep ? await ep.receive(data) : undefined;
  }

  /**
   * Called from Python at run start (via the `host_bridge` JS module).
   *   1. Tear down both sides (worker first, then host via reset).
   *   2. Install any required micropip packages.
   *   3. For each scope: host mounts its endpoint, then we mount ours.
   *      Host goes first so its handlers are ready when our endpoint
   *      initiates its handshake during mount.
   */
  async provision(imports: string[]): Promise<void> {
    if (!this.pyodide || !this.host) {
      throw new Error("WorkerBridgehead.init(...) has not been called");
    }
    await this.disposeAll();
    await this.host.reset();

    const spec = collectProvisioning(imports);
    const micropip = this.pyodide.pyimport("micropip") as any;
    for (const pkg of spec.micropip) await micropip.install(pkg);

    for (const scope of spec.scopes) {
      await this.host.provision(scope);
      const ep = this.factoryFor(scope, imports)();
      ep.attach(this.channelFor(scope));
      await ep.mount();
      this.endpoints.set(scope, ep);
    }
  }

  registerAsPyModule(): void {
    this.pyodide!.registerJsModule("host_bridge", {
      provision: (imports: any) => {
        const list: string[] =
          typeof imports?.toJs === "function" ? imports.toJs() : imports;
        return this.provision(list);
      },
    });
  }

  private factoryFor(scope: Scope, imports: string[]): () => Endpoint {
    switch (scope) {
      case "dom":
        return () =>
          new DomWorkerEndpoint(this.pyodide!, pickDomModule(imports));
      case "audio":
        return () => new AudioWorkerEndpoint();
    }
  }

  private async disposeAll(): Promise<void> {
    for (const ep of this.endpoints.values()) await ep.dispose();
    this.endpoints.clear();
  }

  private channelFor(scope: Scope): Channel {
    return {
      send: (data) => {
        if (!this.host) throw new Error("WorkerBridgehead: host not set");
        return this.host.dispatch(scope, data);
      },
    };
  }
}
