import { Endpoint } from "../endpoint";

/**
 * Worker side of the audio bridge. Installs a `FakeAudioContext` onto
 * `globalThis` so pygame/SDL believes it is running in a browser. When the
 * fake context's ScriptProcessorNode fires `onaudioprocess`, the buffer is
 * streamed to the host; the real ScriptProcessorNode on main is created via
 * a matching message when the fake one is constructed.
 */

export interface FakeAudioContextState {
  instance: FakeAudioContext | null;
}

/**
 * Factory: builds a FakeAudioContext class bound to a given sample rate and
 * a callback that fires on `createScriptProcessor`. Instance tracking lives
 * on the returned `state` object so the endpoint can reach the live context
 * without static class state (which would leak across re-mounts).
 */
export function makeFakeAudioContext(
  sampleRate: number,
  onCreateScriptProcessor: (
    bufferSize: number,
    inputChannels: number,
    outputChannels: number,
  ) => void,
): { ctor: typeof FakeAudioContext; state: FakeAudioContextState } {
  const state: FakeAudioContextState = { instance: null };
  class Bound extends FakeAudioContext {
    constructor() {
      super(sampleRate, onCreateScriptProcessor);
      state.instance = this;
    }
  }
  return { ctor: Bound, state };
}

class FakeAudioContext {
  sampleRate: number;
  fakeScriptProcessorNode: any = null;
  private onCreate: (
    bufferSize: number,
    inputChannels: number,
    outputChannels: number,
  ) => void;

  constructor(
    sampleRate: number,
    onCreateScriptProcessor: (
      bufferSize: number,
      inputChannels: number,
      outputChannels: number,
    ) => void,
  ) {
    this.sampleRate = sampleRate;
    this.onCreate = onCreateScriptProcessor;
  }

  createScriptProcessor(
    bufferSize: number,
    inputChannels: number,
    outputChannels: number,
  ) {
    this.fakeScriptProcessorNode = {
      bufferSize,
      inputChannels,
      outputChannels,
      connect: () => {},
      disconnect: () => {},
      onaudioprocess: (_: unknown) => {},
    };
    this.onCreate(bufferSize, inputChannels, outputChannels);
    return this.fakeScriptProcessorNode;
  }

  // The following stubs exist because SDL/pygame probes them during audio
  // init or on focus/autoplay-unlock. None do meaningful work — the actual
  // audio path is the createScriptProcessor + onaudioprocess flow above.
  // resume() in particular is called on visibility/focus transitions in the
  // browser; keeping it as a silent no-op avoids TypeErrors from paths our
  // smoke tests don't reliably exercise.
  resume() {}
  close() {}
  get state() {
    return "running";
  }
  get destination() {
    return {};
  }
}

export type AudioProcessRequest = {
  outLength: number;
  numOutChannels: number;
  playbackTime: number;
  sampleRate: number;
};

export type AudioProcessResponse = {
  outChannels: Float32Array[];
};

function makeOutputBufferView(
  channels: Float32Array[],
  length: number,
  sampleRate: number,
) {
  return {
    numberOfChannels: channels.length,
    length,
    sampleRate,
    duration: length / sampleRate,
    getChannelData: (ch: number) => channels[ch],
    copyToChannel: (
      source: Float32Array,
      channel: number,
      startInChannel = 0,
    ) => {
      channels[channel].set(
        source.subarray(0, channels[channel].length - startInChannel),
        startInChannel,
      );
    },
  };
}

type HostMsg =
  | { kind: "getSampleRate" }
  | {
      kind: "createScriptProcessor";
      bufferSize: number;
      inputChannels: number;
      outputChannels: number;
    };

export class AudioWorkerEndpoint extends Endpoint {
  private state: FakeAudioContextState | null = null;

  receive(req: AudioProcessRequest): AudioProcessResponse {
    const outChannels: Float32Array[] = [];
    for (let i = 0; i < req.numOutChannels; i++) {
      outChannels.push(new Float32Array(req.outLength));
    }
    const instance = this.state?.instance;
    if (!instance) return { outChannels };

    const outputBuffer = makeOutputBufferView(
      outChannels,
      req.outLength,
      req.sampleRate,
    );
    instance.fakeScriptProcessorNode.onaudioprocess({
      outputBuffer,
      playbackTime: req.playbackTime,
    });
    return { outChannels };
  }

  async mount(): Promise<void> {
    const sampleRate: number = await this.channel.send({
      kind: "getSampleRate",
    } as HostMsg);
    const { ctor, state } = makeFakeAudioContext(
      sampleRate,
      (bufferSize, inputChannels, outputChannels) => {
        this.channel
          .send({
            kind: "createScriptProcessor",
            bufferSize,
            inputChannels,
            outputChannels,
          } as HostMsg)
          .catch(() => {});
      },
    );
    this.state = state;
    (globalThis as any).AudioContext = ctor;
  }

  dispose(): void {
    this.state = null;
    delete (globalThis as any).AudioContext;
  }
}
