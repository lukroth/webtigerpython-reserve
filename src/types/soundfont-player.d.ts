// for soundfont (= instrument sample playback) functionality

declare module "soundfont-player" {
  import { AudioContext } from "standardized-audio-context";
  import type {
    AudioContext as StdAudioCtx,
    IAudioContext,
  } from "standardized-audio-context";

  export interface PlayerOptions {
    gain?: number;
    duration?: number;
  }

  export interface Instrument {
    play(
      note: string,
      when?: number,
      opts?: PlayerOptions,
    ): AudioBufferSourceNode;
    stop(note: string, when?: number): void;
    connect(destination: AudioNode): void;
  }

  export function instrument(
    ctx: AudioContext | StdAudioCtx | IAudioContext,
    name: string,
    opts?: { path?: string | string[]; format?: string | string[] },
  ): Promise<Instrument>;

  //const load: typeof instrument;
  export default instrument;

  export const GM: string[];
}
