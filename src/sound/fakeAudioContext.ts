/* The following file acts as an intermediary between audio sent by Pygame in the WebWorker to the AudioContext in the main thread.
 * This is necessary because the AudioContext must be created in the main thread, but our Python, and thus Pygame, runs in a WebWorker.
 * The full chain of Interaction is as follows:
 * 1. Python code calls Pygame's mixer to play a sound.
 * 2. Pygame uses SDL3 to decode the sound and send raw audio data to what usually would be a ScriptProcessorNode created from the AudioContext. In our implementation,this is a FakeAudioContext and a FakeScriptProcessorNode. These forward the audio data to the main thread using Comlink.
 * 3. The main thread receives the audio data and feeds it into a real ScriptProcessorNode connected to the real AudioContext, which plays the sound through the speakers.
 * The necessary browser functionality used by SDL can be found here: https://github.com/libsdl-org/SDL/blob/ed6a72a7fdbefb11b3e4e066b98c37d8048d61c2/src/audio/emscripten/SDL_emscriptenaudio.c
 */

// TODO: Ensure SoundSystem is properly closed/destroyed on exit/reload
// Currently, there's sometimes broken sound looping after exit.

import * as Comlink from "comlink";

class FakeAudioContext {
  static sampleRate: number;
  static fakeAudioContextInstance: FakeAudioContext | null = null;
  static createScriptProcessorInMainThread: (
    bufferSize: number,
    inputChannels: number,
    outputChannels: number,
  ) => void;
  static timestamp: string;
  sampleRate: number;
  fakeScriptProcessorNode: any;
  constructor() {
    this.sampleRate = FakeAudioContext.sampleRate;
    FakeAudioContext.fakeAudioContextInstance = this;
  }

  createScriptProcessor(
    bufferSize: number,
    inputChannels: number,
    outputChannels: number,
  ) {
    console.log(
      "Creating FakeScriptProcessorNode with buffer size",
      bufferSize,
      "input channels",
      inputChannels,
      "output channels",
      outputChannels,
    );
    this.fakeScriptProcessorNode = {
      bufferSize: bufferSize,
      inputChannels: inputChannels,
      outputChannels: outputChannels,
      connect: function (destination: any) {
        // no-op
      },
      disconnect: function () {
        console.log("FakeScriptProcessorNode disconnected");
        // no-op
      },
      onaudioprocess: function (audioProcessingEvent: any) {
        // no-op, will be set by Pygame/SDL
      },
    };
    FakeAudioContext.createScriptProcessorInMainThread(
      bufferSize,
      inputChannels,
      outputChannels,
    );
    return this.fakeScriptProcessorNode;
  }

  createBuffer(numOfChannels: number, length: number, sampleRate: number) {
    return new FakeAudioBuffer(numOfChannels, length, sampleRate);
  }

  resume() {
    // no-op
  }

  close() {
    console.log("FakeAudioContext closed");
    // no-op
  }

  get state() {
    return "running";
  }

  get destination() {
    return {};
  }
}

class FakeAudioProcessingEvent {
  inputBuffer: FakeAudioBuffer;
  outputBuffer: FakeAudioBuffer;
  playbackTime: number;
  constructor(
    inputBuffer: FakeAudioBuffer,
    outputBuffer: FakeAudioBuffer,
    playbackTime: number,
  ) {
    this.inputBuffer = inputBuffer;
    this.outputBuffer = outputBuffer;
    this.playbackTime = playbackTime;
  }

  static fromAudioProcessingEvent(audioProcessingEvent: AudioProcessingEvent) {
    let fakeInputBuffer = FakeAudioBuffer.fromAudioBuffer(
      audioProcessingEvent.inputBuffer,
    );
    let fakeOutputBuffer = FakeAudioBuffer.fromAudioBuffer(
      audioProcessingEvent.outputBuffer,
    );
    return new FakeAudioProcessingEvent(
      fakeInputBuffer,
      fakeOutputBuffer,
      audioProcessingEvent.playbackTime,
    );
  }

  static fromFakeAudioProcessingEvent(fakeEvent: FakeAudioProcessingEvent) {
    let fakeInputBuffer = FakeAudioBuffer.fromFakeAudioBuffer(
      fakeEvent.inputBuffer,
    );
    let fakeOutputBuffer = FakeAudioBuffer.fromFakeAudioBuffer(
      fakeEvent.outputBuffer,
    );
    return new FakeAudioProcessingEvent(
      fakeInputBuffer,
      fakeOutputBuffer,
      fakeEvent.playbackTime,
    );
  }
}

class FakeAudioBuffer {
  numberOfChannels: number;
  length: number;
  sampleRate: number;
  channels: Float32Array<ArrayBuffer>[];
  constructor(numberOfChannels: number, length: number, sampleRate: number) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this.channels = [];
    for (let i = 0; i < numberOfChannels; i++) {
      this.channels.push(new Float32Array<ArrayBuffer>(length as any));
    }
  }

  getChannelData(channel: number) {
    return this.channels[channel];
  }

  copyToChannel(
    source: Float32Array,
    channel: number,
    startInChannel?: number,
  ) {
    let start = startInChannel || 0;
    this.channels[channel].set(
      source.subarray(start, start + this.channels[channel].length),
    );
  }

  copyFromChannel(
    destination: Float32Array,
    channel: number,
    startInChannel?: number,
  ) {
    let start = startInChannel || 0;
    destination.set(
      this.channels[channel].subarray(start, start + destination.length),
    );
  }

  get duration() {
    return this.length / this.sampleRate;
  }

  static fromAudioBuffer(audioBuffer: AudioBuffer) {
    let fakeBuffer: FakeAudioBuffer;
    try {
      fakeBuffer = new FakeAudioBuffer(
        audioBuffer.numberOfChannels,
        audioBuffer.length,
        audioBuffer.sampleRate,
      );
    } catch (e) {
      fakeBuffer = new FakeAudioBuffer(1, 128, 44100);
    }

    try {
      for (let i = 0; i < audioBuffer.numberOfChannels; i++) {
        fakeBuffer.channels[i].set(audioBuffer.getChannelData(i));
      }
    } catch (error) {}
    return fakeBuffer;
  }

  static fromFakeAudioBuffer(fakeBuffer: FakeAudioBuffer) {
    let audioBuffer = new FakeAudioBuffer(
      fakeBuffer.numberOfChannels,
      fakeBuffer.length,
      fakeBuffer.sampleRate,
    );
    for (let i = 0; i < fakeBuffer.numberOfChannels; i++) {
      audioBuffer.copyToChannel(fakeBuffer.channels[i], i);
    }
    return audioBuffer;
  }
}

// mock-version of a real document object to prevent SDL from throwing errors in the worker
let FakeDocument = {
  getElementById: function (id: string) {
    return null;
  },
  querySelector: function (selector: string) {
    return null;
  },
  addEventListener: function (type: string, listener: any) {
    // no-op
  },
  removeEventListener: function (type: string, listener: any) {
    // no-op
  },
};

// WebWorker side of the AudioContext bridge
let AudioWorkerAPI = {
  init(
    sampleRate: number,
    createScriptProcessorNodeInMainThread: (
      number: number,
      inputChannels: number,
      outputChannels: number,
    ) => void,
    timestamp: string,
  ) {
    // create a fake AudioContext and ScriptProcessorNode in the WebWorker's global scope
    FakeAudioContext.sampleRate = sampleRate;
    FakeAudioContext.createScriptProcessorInMainThread =
      createScriptProcessorNodeInMainThread;
    FakeAudioContext.timestamp = timestamp;
    (globalThis as any).AudioContext = FakeAudioContext;

    if (!globalThis.document) {
      (globalThis as any).document = FakeDocument;
    }
  },
  processAudio(
    audioProcessingEvent: FakeAudioProcessingEvent,
  ): FakeAudioBuffer {
    if (!FakeAudioContext.fakeAudioContextInstance) {
      return audioProcessingEvent.outputBuffer;
    }

    audioProcessingEvent =
      FakeAudioProcessingEvent.fromFakeAudioProcessingEvent(
        audioProcessingEvent,
      );

    let scriptNode =
      FakeAudioContext.fakeAudioContextInstance?.fakeScriptProcessorNode;

    // call the onaudioprocess function set by Pygame/SDL
    scriptNode.onaudioprocess(audioProcessingEvent);

    return audioProcessingEvent.outputBuffer;
  },
};

let audioContext: AudioContext | null = null;
let scriptNode: ScriptProcessorNode | null = null;

async function injectWorker(
  comlinkWrapper: Comlink.Remote<any>,
  timestamp: string,
) {
  // if the AudioContext is already created, don't create a new one
  if (!audioContext) {
    audioContext = new (window.AudioContext ||
      (window as any).webkitAudioContext)();
  }

  let bufferQueue: FakeAudioBuffer[] = [];
  let queueInitialized = false;
  let maxQueueSize = 3; //maximum number of buffers to keep in the queue
  let initQueueSize = 2; //number of buffers to pre-fill the queue
  let getNextBufferFromWorker = async function (
    audioProcessingEvent: AudioProcessingEvent,
  ) {
    // create a serializable version of the audioProcessingEvent
    let fakeAudioProcessingEvent =
      FakeAudioProcessingEvent.fromAudioProcessingEvent(audioProcessingEvent);

    // ask the worker for the next audio buffer
    let res: FakeAudioBuffer = await workerAPI.processAudio(
      fakeAudioProcessingEvent,
    );

    // wrap the result in a FakeAudioBuffer, so that all expected instance methods are available
    res = FakeAudioBuffer.fromFakeAudioBuffer(res);

    // add the received buffer to the queue to be used on one of the next audio process events
    bufferQueue.push(res);
    if (bufferQueue.length >= initQueueSize) {
      queueInitialized = true;
    }
  };

  let onaudioprocessMainThread = function (
    audioProcessingEvent: AudioProcessingEvent,
  ) {
    //request the next buffer from the worker
    getNextBufferFromWorker(audioProcessingEvent);
    if (!queueInitialized) return;
    if (bufferQueue.length < 1) return;

    //drop old buffers if we are over the max queue size to avoid latency buildup
    while (bufferQueue.length > maxQueueSize) {
      bufferQueue.shift();
    }

    // get the next buffer from the queue
    let currentBuffer = bufferQueue.shift();
    if (!currentBuffer) return;

    //copy the data from the current buffer into the output buffer
    for (
      let channel = 0;
      channel < audioProcessingEvent.outputBuffer.numberOfChannels;
      channel++
    ) {
      audioProcessingEvent.outputBuffer.copyToChannel(
        currentBuffer.getChannelData(channel),
        channel,
      );
    }
  };

  // function to create the ScriptProcessorNode in the main thread
  // this is called from the worker when Pygame/SDL creates the FakeScriptProcessorNode
  function createScriptProcessorNodeInMainThread(
    bufferSize: number,
    inputChannels: number,
    outputChannels: number,
  ) {
    if (scriptNode) {
      //if a previous scriptNode exists, destroy it
      scriptNode.removeEventListener("audioprocess", onaudioprocessMainThread);
      scriptNode.disconnect();
    }

    //create a new ScriptProcessorNode with the values requested by the worker
    scriptNode = audioContext!.createScriptProcessor(
      bufferSize,
      inputChannels,
      outputChannels,
    );
    scriptNode.connect(audioContext!.destination);
    scriptNode.onaudioprocess = onaudioprocessMainThread;
  }

  // Initialize the worker with sample rate
  let workerAPI = comlinkWrapper.AudioWorkerAPI;
  await workerAPI.init(
    audioContext.sampleRate,
    Comlink.proxy(createScriptProcessorNodeInMainThread),
    timestamp,
  );

  audioContext.resume().then(() => {
    //console.log("AudioContext resumed", audioContext?.state);
  });
}

export { AudioWorkerAPI, injectWorker };
