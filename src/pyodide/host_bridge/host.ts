import * as Comlink from "comlink";
import { AudioHostEndpoint } from "./audio/host";
import { DomHostEndpoint } from "./dom/host";
import { Channel, Endpoint } from "./endpoint";
import { Scope } from "./resources";
import type { WorkerBridgehead } from "./worker";

/**
 * Main-thread bridgehead — one foothold per Pyodide worker. Owns the Comlink
 * proxy to the worker bridgehead and the currently mounted host endpoints.
 * Each run tears everything down and re-provisions from scratch.
 */
export class HostBridgehead {
  private worker: Comlink.Remote<WorkerBridgehead> | null = null;
  private endpoints = new Map<Scope, Endpoint>();

  connect(worker: Comlink.Remote<WorkerBridgehead>): void {
    this.worker = worker;
  }

  /**
   * Called by the worker over Comlink whenever an endpoint on the worker
   * side invokes `this.channel.send(data)`. Forwards the opaque payload to
   * the endpoint mounted for that scope.
   */
  async dispatch(scope: string, data: any): Promise<any> {
    const ep = this.endpoints.get(scope as Scope);
    return ep ? await ep.receive(data) : undefined;
  }

  /**
   * Called by the worker at the start of every run, before any per-scope
   * `provision` calls. Disposes any endpoints left over from the previous
   * run, including scopes that will not be re-provisioned this time.
   */
  async reset(): Promise<void> {
    for (const ep of this.endpoints.values()) await ep.dispose();
    this.endpoints.clear();
  }

  /**
   * Mount a single host endpoint for the given scope. Called by the worker
   * once per scope before the worker mounts its matching endpoint, so the
   * host handlers are already registered when the worker initiates its
   * handshake.
   */
  async provision(scope: Scope): Promise<void> {
    const ep = this.factoryFor(scope)();
    ep.attach(this.channelFor(scope));
    await ep.mount();
    this.endpoints.set(scope, ep);
  }

  private factoryFor(scope: Scope): () => Endpoint {
    switch (scope) {
      case "dom":
        return () => new DomHostEndpoint();
      case "audio":
        return () => new AudioHostEndpoint();
    }
  }

  private channelFor(scope: Scope): Channel {
    return {
      send: (data) => {
        if (!this.worker) {
          throw new Error("HostBridgehead: worker not connected");
        }
        return this.worker.dispatch(scope, data);
      },
    };
  }
}
