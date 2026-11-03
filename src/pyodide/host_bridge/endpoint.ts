/**
 * Handed to an `Endpoint` by its bridgehead at attach time. Pre-scoped: the
 * bridgehead already knows which endpoint is speaking and routes to the peer
 * of the same scope. The payload is fully opaque — if the endpoint's protocol
 * has multiple message shapes, it embeds its own discriminator inside `data`.
 */
export interface Channel {
  send(data?: any): Promise<any>;
}

/**
 * One side of a bridged resource. Symmetric — host and worker endpoints
 * extend this same base. The bridgehead calls `attach(channel)` immediately
 * before `mount()`. From then on, endpoints use `this.channel.send(data)` to
 * talk to their peer and implement `receive(data)` to handle incoming
 * messages.
 */
export abstract class Endpoint {
  protected channel!: Channel;

  attach(channel: Channel): void {
    this.channel = channel;
  }

  abstract receive(data: any): any | Promise<any>;
  abstract mount(): Promise<void> | void;
  abstract dispose(): Promise<void> | void;
}
