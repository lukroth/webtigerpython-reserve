import { Endpoint } from "../endpoint";
import type { AudioProcessRequest, AudioProcessResponse } from "./worker";

type HostMsg =
  | { kind: "getSampleRate" }
  | {
      kind: "createScriptProcessor";
      bufferSize: number;
      inputChannels: number;
      outputChannels: number;
    };

/**
 * Host side of the audio bridge. Owns the real `AudioContext` and — when the
 * worker's FakeAudioContext creates a ScriptProcessorNode — drives a real
 * `ScriptProcessorNode` whose `onaudioprocess` handler streams buffers back
 * from the worker via `processAudio`.
 *
 * Passive: registers handlers and waits. The worker initiates.
 */
export class AudioHostEndpoint extends Endpoint {
  private audioContext: AudioContext | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private onaudioprocess: ((ev: AudioProcessingEvent) => void) | null = null;

  receive(msg: HostMsg): any {
    switch (msg.kind) {
      case "getSampleRate":
        return this.audioContext!.sampleRate;
      case "createScriptProcessor":
        return this.createScriptProcessor(msg);
    }
  }

  mount(): void {
    this.audioContext = new (window.AudioContext ||
      (window as any).webkitAudioContext)();
    const audioContext = this.audioContext;

    // Small jitter buffer: each real onaudioprocess request from the browser
    // pulls one buffer from the worker asynchronously. We wait for `initQueueSize`
    // buffers to arrive before starting playback (avoids underrun on first call),
    // and cap at `maxQueueSize` to bound latency if the worker outruns playback.
    let bufferQueue: Float32Array[][] = [];
    let queueInitialized = false;
    const maxQueueSize = 3;
    const initQueueSize = 2;

    const requestNextBuffer = async (ev: AudioProcessingEvent) => {
      const req: AudioProcessRequest = {
        outLength: ev.outputBuffer.length,
        numOutChannels: ev.outputBuffer.numberOfChannels,
        playbackTime: ev.playbackTime,
        sampleRate: ev.outputBuffer.sampleRate,
      };
      const res: AudioProcessResponse = await this.channel.send(req);
      bufferQueue.push(res.outChannels);
      if (bufferQueue.length >= initQueueSize) queueInitialized = true;
    };

    this.onaudioprocess = (ev: AudioProcessingEvent) => {
      requestNextBuffer(ev);
      if (!queueInitialized) return;
      if (bufferQueue.length < 1) return;
      while (bufferQueue.length > maxQueueSize) bufferQueue.shift();
      const outChannels = bufferQueue.shift();
      if (!outChannels) return;
      for (let ch = 0; ch < ev.outputBuffer.numberOfChannels; ch++) {
        ev.outputBuffer.copyToChannel(outChannels[ch], ch);
      }
    };

    audioContext.resume();
  }

  dispose(): void {
    if (this.scriptNode) {
      this.scriptNode.disconnect();
      this.scriptNode = null;
    }
    this.onaudioprocess = null;
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
  }

  private createScriptProcessor(
    data: Extract<HostMsg, { kind: "createScriptProcessor" }>,
  ): void {
    const audioContext = this.audioContext!;
    if (this.scriptNode) {
      this.scriptNode.disconnect();
    }
    this.scriptNode = audioContext.createScriptProcessor(
      data.bufferSize,
      data.inputChannels,
      data.outputChannels,
    );
    this.scriptNode.connect(audioContext.destination);
    this.scriptNode.onaudioprocess = this.onaudioprocess;
  }
}
