import { readFileFS } from "@/file_system/fs_main";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { consoleStore } from "@/ui/Console/consoleStore";
import { Midi } from "@tonejs/midi";
import { saveAs } from "file-saver";
import { defineStore, storeToRefs } from "pinia";
import * as Tone from "tone";
import { instruments, volume } from "./soundData";

import { instrument as loadSF } from "soundfont-player";

/* ------ INSTRUMENT SAMPLE FUNCTIONALITIES ------*/

// atm just for instrument samples 0-127, but could in future expand to drum samples as well
const SOUNDFONT_HOSTS = [
  // github pages
  "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/",
  // jsdeliver cdn
  "https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@gh-pages/FluidR3_GM/",
  "https://surikov.github.io/webaudiofontdata/sound/",
  // original cloudfront (buggy)
  "https://d1pzp51pvbm36p.cloudfront.net/FluidR3_GM/",
];

// if decide to set via part instantiation
const partDefaultProg = new Map<number, number>();

// for channel -> “called Play.setInstrument(...)” to be able to override part assigned instr
const userOverrideProg = new Map<number, number>();

// channel -> last‐loaded SoundFont patch
const loadedProgForChannel = new Map<number, number>();
const channelSynths: ISynth[] = Array.from({ length: 16 }, () => {
  const poly = new Tone.PolySynth(Tone.Synth).toDestination();
  return poly as unknown as ISynth;
});

// instrument sample mapping
const GM_PATCHES = [
  "acoustic_grand_piano", // 0
  "bright_acoustic_piano", // 1
  "electric_grand_piano", // 2
  "honkytonk_piano", // 3
  "electric_piano_1", // 4
  "electric_piano_2", // 5
  "harpsichord", // 6
  "clavinet", // 7
  "celesta", // 8
  "glockenspiel", // 9
  "music_box", // 10
  "vibraphone", // 11
  "marimba", // 12
  "xylophone", // 13
  "tubular_bells", // 14
  "dulcimer", // 15
  "drawbar_organ", // 16
  "percussive_organ", // 17
  "rock_organ", // 18
  "church_organ", // 19
  "reed_organ", // 20
  "accordion", // 21
  "harmonica", // 22
  "tango_accordion", // 23
  "acoustic_guitar_nylon", // 24
  "acoustic_guitar_steel", // 25
  "electric_guitar_jazz", // 26
  "electric_guitar_clean", // 27
  "electric_guitar_muted", // 28
  "overdriven_guitar", // 29
  "distortion_guitar", // 30
  "guitar_harmonics", // 31
  "acoustic_bass", // 32
  "electric_bass_finger", // 33
  "electric_bass_pick", // 34
  "fretless_bass", // 35
  "slap_bass_1", // 36
  "slap_bass_2", // 37
  "synth_bass_1", // 38
  "synth_bass_2", // 39
  "violin", // 40
  "viola", // 41
  "cello", // 42
  "contrabass", // 43
  "tremolo_strings", // 44
  "pizzicato_strings", // 45
  "orchestral_harp", // 46
  "timpani", // 47
  "string_ensemble_1", // 48
  "string_ensemble_2", // 49
  "synth_strings_1", // 50
  "synth_strings_2", // 51
  "choir_aahs", // 52
  "voice_oohs", // 53
  "synth_choir", // 54
  "orchestra_hit", // 55
  "trumpet", // 56
  "trombone", // 57
  "tuba", // 58
  "muted_trumpet", // 59
  "french_horn", // 60
  "brass_section", // 61
  "synth_brass_1", // 62
  "synth_brass_2", // 63
  "soprano_sax", // 64
  "alto_sax", // 65
  "tenor_sax", // 66
  "baritone_sax", // 67
  "oboe", // 68
  "english_horn", // 69
  "bassoon", // 70
  "clarinet", // 71
  "piccolo", // 72
  "flute", // 73
  "recorder", // 74
  "pan_flute", // 75
  "blown_bottle", // 76
  "shakuhachi", // 77
  "whistle", // 78
  "ocarina", // 79
  "lead_1_square", // 80
  "lead_2_sawtooth", // 81
  "lead_3_calliope", // 82
  "lead_4_chiff", // 83
  "lead_5_charang", // 84
  "lead_6_voice", // 85
  "lead_7_fifths", // 86
  "lead_8_bass_lead", // 87
  "pad_1_new_age", // 88
  "pad_2_warm", // 89
  "pad_3_polysynth", // 90
  "pad_4_choir", // 91
  "pad_5_bowed", // 92
  "pad_6_metallic", // 93
  "pad_7_halo", // 94
  "pad_8_sweep", // 95
  "fx_1_rain", // 96
  "fx_2_soundtrack", // 97
  "fx_3_crystal", // 98
  "fx_4_atmosphere", // 99
  "fx_5_brightness", // 100
  "fx_6_goblins", // 101
  "fx_7_echoes", // 102
  "fx_8_sci_fi", // 103
  "sitar", // 104
  "banjo", // 105
  "shamisen", // 106
  "koto", // 107
  "kalimba", // 108
  "bag_pipe", // 109
  "fiddle", // 110
  "shanai", // 111
  "tinkle_bell", // 112
  "agogo", // 113
  "steel_drums", // 114
  "woodblock", // 115
  "taiko_drum", // 116
  "melodic_tom", // 117
  "synth_drum", // 118
  "reverse_cymbal", // 119
  "guitar_fret_noise", // 120
  "breath_noise", // 121
  "seashore", // 122
  "bird_tweet", // 123
  "telephone_ring", // 124
  "helicopter", // 125
  "applause", // 126
  "gunshot", // 127
];

// drum sample mapping; NOT YET IN USE/SUPPORTED
const GM_DRUM_PATCHES = [
  "acoustic_bass_drum", // 35
  "bass_drum_1", // 36
  "side_stick", // 37
  "acoustic_snare", // 38
  "hand_clap", // 39
  "electric_snare", // 40
  "low_floor_tom", // 41
  "closed_hi_hat", // 42
  "high_floor_tom", // 43
  "pedal_hi_hat", // 44
  "low_tom", // 45
  "open_hi_hat", // 46
  "low_mid_tom", // 47
  "hi_mid_tom", // 48
  "crash_cymbal_1", // 49
  "high_tom", // 50
  "ride_cymbal_1", // 51
  "chinese_cymbal", // 52
  "ride_bell", // 53
  "tambourine", // 54
  "splash_cymbal", // 55
  "cowbell", // 56
  "crash_cymbal_2", // 57
  "vibraslap", // 58
  "ride_cymbal_2", // 59
  "hi_bongo", // 60
  "low_bongo", // 61
  "mute_hi_conga", // 62
  "open_hi_conga", // 63
  "low_conga", // 64
  "high_timbale", // 65
  "low_timbale", // 66
  "high_agogo", // 67
  "low_agogo", // 68
  "cabasa", // 69
  "maracas", // 70
  "short_whistle", // 71
  "long_whistle", // 72
  "short_guiro", // 73
  "long_guiro", // 74
  "claves", // 75
  "hi_wood_block", // 76
  "low_wood_block", // 77
  "mute_cuica", // 78
  "open_cuica", // 79
  "mute_triangle", // 80
  "open_triangle", // 81
];

/* ---------- GM percussion (channel 9) one-shot sample playback ---------- */
// gleitz/midi-js-soundfonts has no percussion kit, so drum one-shots are
// hosted separately: https://github.com/dev-clemons/midi-js-soundfont-drums
const DRUM_SAMPLE_HOST =
  "https://dev-clemons.github.io/midi-js-soundfont-drums/samples/";
const DRUM_MIDI_BASE = 35; // GM_DRUM_PATCHES[0] corresponds to MIDI note 35

const drumBufferCache = new Map<number, Promise<Tone.ToneAudioBuffer>>();
const activeDrumPlayers = new Set<Tone.Player>();

function stopAllDrumPlayers() {
  for (const player of activeDrumPlayers) {
    player.stop();
  }
}

function loadDrumBuffer(
  note: number,
): Promise<Tone.ToneAudioBuffer> | undefined {
  const name = GM_DRUM_PATCHES[note - DRUM_MIDI_BASE];
  if (!name) return undefined;

  let buffer = drumBufferCache.get(note);
  if (!buffer) {
    buffer = Tone.ToneAudioBuffer.fromUrl(`${DRUM_SAMPLE_HOST}${name}.wav`);
    drumBufferCache.set(note, buffer);
  }
  return buffer;
}

// plays one drum hit as an independent one-shot voice, so multiple drum
// sounds (e.g. kick + hihat) can overlap freely, unlike the single-slot
// per-channel synths used for melodic instruments
async function triggerDrumNote(
  note: number,
  velocity: number = 100,
  when: number = Tone.now(),
  pan: number = 64,
) {
  const bufferPromise = loadDrumBuffer(note);
  if (!bufferPromise) {
    console.warn(`no GM drum patch defined for MIDI note ${note}`);
    return;
  }

  let buffer: Tone.ToneAudioBuffer;
  try {
    buffer = await bufferPromise;
  } catch (error) {
    console.error(`failed to load drum sample for note ${note}:`, error);
    return;
  }

  const panNode = Tone.getContext().createStereoPanner();
  panNode.pan.value = (pan / 127) * 2 - 1;
  const volNode = new Tone.Volume((velocity / 127) * 60 - 60);
  const player = new Tone.Player(buffer);
  player.chain(volNode, panNode, Tone.getDestination());
  activeDrumPlayers.add(player);

  player.onstop = () => {
    activeDrumPlayers.delete(player);
    player.dispose();
    volNode.dispose();
    panNode.disconnect();
  };
  player.start(when);
}

/* -------- end of GM percussion sample playback -------- */

/* ---------- for instument samples -------- */

interface ISynth {
  disconnect(): void;
  connect(dest: AudioNode): AudioNode;
  triggerAttack(note: string, when?: number, velocity?: number): void;
  triggerRelease(note: string, when?: number): void;
  triggerAttackRelease(
    note: string,
    duration: number | string,
    when?: number,
    velocity?: number,
  ): void;
  releaseAll(): void;
  set(props: any, value?: any, rampTime?: number): void;
  instr?: any;
}

class SoundFontAdapter implements ISynth {
  instr: any;

  constructor(instr: any) {
    this.instr = instr;
  }

  disconnect() {
    // soundfont-player nodes do not need explicit disconnect -> don't rly use
  }

  connect(dest: AudioNode) {
    this.instr.connect(dest);
    return dest;
  }

  triggerAttack(note: string, when?: number, velocity: number = 127) {
    const playWhen =
      typeof when === "number" && !isNaN(when) ? when : Tone.now();
    this.instr.play(note, playWhen, { gain: velocity / 127 });
  }

  triggerRelease(note: string, when?: number) {
    this.instr.stop(note, when);
  }

  triggerAttackRelease(
    note: string,
    duration: number | string,
    when: number = 0,
    velocity: number = 127,
  ) {
    const durSeconds =
      typeof duration === "string" ? Tone.Time(duration).toSeconds() : duration;
    this.instr.play(note, when, {
      gain: velocity / 127,
      duration: durSeconds,
    });
  }

  releaseAll() {
    console.log(this.instr);
    this.instr.stop();
  }

  set(_props: any, _value?: any, _rampTime?: number) {}
}

async function tryLoadInstrument(
  name: string,
  audioContext: any,
): Promise<any> {
  const errors: Error[] = [];

  for (const host of SOUNDFONT_HOSTS) {
    try {
      // trying to load name from host

      let inst;
      if (host.includes("surikov")) {
        // surikov uses diff format and structure
        inst = await loadSF(audioContext, name, {
          format: "mp3",
          nameToUrl: (name: string, soundfont: string, format: string) => {
            return `${host}/FluidR3_GM/${name}-${format}.js`;
          },
        } as any);
      } else {
        // for remaining hosts
        const baseUrl = host.endsWith("/") ? host.slice(0, -1) : host;
        inst = await loadSF(audioContext, name, {
          format: "mp3",
          path: `${baseUrl}/${name}-mp3.js`,
        });
      }

      // loaded name from host
      return inst;
    } catch (error) {
      console.warn(`couldn't load ${name} from ${host}:`, error);
      errors.push(error as Error);
      continue;
    }
  }

  // if all hosts failed
  throw new Error(`failed to load ${name} from all hosts.`);
}

async function loadSFInstrument(program: number, channel: number) {
  if (channel === 9) {
    // GM percussion: there's no single "instrument" to select here -- each
    // note picks its own one-shot sample via loadDrumBuffer/triggerDrumNote.
    return;
  }

  // if already loaded:
  if (loadedProgForChannel.get(channel) === program && channelSynths[channel]) {
    return;
  }

  let name: string | undefined;
  if (program >= 0 && program < GM_PATCHES.length) {
    name = GM_PATCHES[program];
  }

  if (!name) throw new Error(`no GM patch defined for ${program}`);

  try {
    // try to load the instrument from host
    const inst = await tryLoadInstrument(
      name,
      Tone.getContext().rawContext as any,
    );

    channelSynths[channel] = new SoundFontAdapter(inst);
    loadedProgForChannel.set(channel, program);
  } catch (error) {
    console.error(`couldn't load ${name} (GM ${program}):`, error);

    throw error;
  }
}

// needed to ensures all (channel, program) pairs needed in midi file are pre-loaded
async function prepareInstrumentsForMidi(midiData: any) {
  // get the program (=instrument) and channel fro each channel
  const needed = new Set<string>();
  const drumNotes = new Set<number>();
  for (const track of midiData.tracks) {
    const ch = track.channel ?? 0;
    if (ch === 9) {
      // percussion: preload the individual drum samples this track uses
      track.notes.forEach((n: any) => drumNotes.add(n.midi));
      continue;
    }
    const prog = track.instrument?.number ?? 0; // 0 as default for instr and channel
    needed.add(`${ch},${prog}`);
  }

  // load all needed soundfont instruments
  for (const pair of needed) {
    const [ch, prog] = pair.split(",").map(Number);
    await loadSFInstrument(prog, ch);
  }

  await Promise.all(
    Array.from(drumNotes)
      .map((note) => loadDrumBuffer(note))
      .filter((p): p is Promise<Tone.ToneAudioBuffer> => !!p),
  );
}

async function triggerAttackWhenReady(
  ch: number,
  noteName: string,
  vel: number,
  prog?: number,
) {
  let tries = 0;
  while (tries < 20) {
    const synth = channelSynths[ch];
    if (synth && synth.instr) {
      // krüppel implementation of "keep trying"
      try {
        synth.triggerAttack(noteName, Tone.now(), vel);
        return;
      } catch (err) {
        // try again if weird error
        console.warn("triggerAttack error:", err);
      }
    } else if (prog !== undefined) {
      await loadSFInstrument(prog, ch);
    }
    await new Promise((r) => setTimeout(r, 50));
    tries += 1;
  }
  console.warn("could not trigger note, synth still not loaded after 20 tries");
}

/* -------end of instrument playback functionalities -------*/

/* ------ for play.midi( )--------*/

const channelVolumeNodes: Tone.Volume[] = Array.from(
  { length: 16 },
  () => new Tone.Volume(0),
);
const channelPanNodes: Tone.Panner[] = Array.from(
  { length: 16 },
  () => new Tone.Panner(0),
);

const channelBends = new Array<number>(16).fill(0);
const channelInstruments = new Array<number>(16).fill(0);
const channelVolumes = new Array<number>(16).fill(127);
const channelPannings = new Array<number>(16).fill(64);

for (let ch = 0; ch < 16; ch++) {
  // link synth -> volume’s output
  //channelSynths[ch].connect( channelVolumeNodes[ch].output );

  const volOut = (channelVolumeNodes[ch] as any).output as AudioNode;
  channelSynths[ch].connect(volOut);

  // volume’s output -> panner’s output
  channelVolumeNodes[ch].output.connect(channelPanNodes[ch].output);

  // panner’s output ->  audiocontext destination
  channelPanNodes[ch].output.connect(Tone.getContext().rawContext.destination);
}

/* ---------- metronome functs ------------*/

function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
interface Metr_Scheduled_Functions {
  func: (...args: any[]) => void;
  parameters: any[];
  beat_to_start: number; // 0: next beat; otherwise measure-relative
  repeat: boolean;
  added_at?: number;
}
type ToneBuffer = any;

let Metr_Scheduled_Functions: Metr_Scheduled_Functions[] = [];
let globalAbsoluteBeat = 1;

function addMetrScheduledFunction(
  funcName: string,
  parameters: any[],
  beat_to_start: number,
  repeat: boolean,
) {
  const funcMapping: { [key: string]: (...args: any[]) => void } = {
    beat_2_highlight: (msg: string) => console.log("highlighted tick:", msg),
  };
  const func = funcMapping[funcName];
  if (!func) {
    console.warn("can't find scheduled funct", funcName);
    return;
  }
  const scheduledAt = globalAbsoluteBeat;
  Metr_Scheduled_Functions.push({
    func,
    parameters,
    beat_to_start,
    repeat,
    added_at: scheduledAt,
  });
}

function removeScheduledFunction(funcName: string) {
  const funcMapping: { [key: string]: (...args: any[]) => void } = {
    beat_2_highlight: (msg: string) => console.log("curr scheduled tick:", msg),
  };
  const func = funcMapping[funcName];
  if (!func) return;
  const index = Metr_Scheduled_Functions.findIndex(
    (item) => item.func === func,
  );
  if (index !== -1) {
    Metr_Scheduled_Functions.splice(index, 1);
  }
}

function removeAllScheduledFunctions() {
  Metr_Scheduled_Functions = [];
}

/* ---------- end metronome functs ----------------- */

/* --------- AudioSample functionality -------------*/

class AudioSampleFuncts {
  players: Tone.Player[];
  volumeNodes: Tone.Volume[];
  pannerNodes: StereoPannerNode[];
  playingState: boolean[];
  //track secs passed during pause
  pausedTime: number[];
  // for each voice:
  startTime: number[];
  voices: number;

  audioUrl: string;
  audioPitch: number;
  volume: number;
  blob?: Blob;
  loadedBuffer?: any;

  // save underlying native AudioBuffer (once decoded)
  private _cachedAudioBuffer?: AudioBuffer;

  constructor(
    filenameOrUrl: string,
    actualPitch: number = 68,
    volume: number = 127,
    voices: number = 16,
    blob?: Blob,
  ) {
    this.audioUrl = filenameOrUrl;
    this.blob = blob;
    //console.log("audioSampleFuncts using URL:", this.audioUrl);
    this.audioPitch = actualPitch;
    this.volume = volume;
    this.voices = voices;

    this.players = [];
    this.volumeNodes = [];
    this.pannerNodes = [];
    this.playingState = [];
    this.pausedTime = [];
    this.startTime = [];
    this.envelopeParameters = undefined;
    this.envelopeReleaseTime = 0;

    for (let i = 0; i < voices; i++) {
      this.startTime[i] = 0;
      this.pausedTime[i] = 0;
      // initial player
      const player = new Tone.Player({
        url: this.audioUrl,
        autostart: false,
      }).toDestination();
      const volNode = new Tone.Volume(this.convertVolume(this.volume));
      //const panNode = new Tone.Panner(0);
      const panNode = Tone.getContext().createStereoPanner();
      panNode.pan.value = 0;
      // volume nodes need to come BEFORE panners in chain
      player.chain(volNode, panNode, Tone.getDestination());
      this.players.push(player);
      this.volumeNodes.push(volNode);
      this.pannerNodes.push(panNode);
      this.playingState.push(false);
    }
  }

  private convertVolume(vol: number): number {
    // convert: 0 => -60 dB; 127 => 0 dB.
    return (vol / 127) * 60 - 60;
  }

  //if audio file not yet loaded, loads into a Tone.Buffer and saves in _cachedAudioBuffer

  async initBuffer(): Promise<AudioBuffer> {
    if (
      this._cachedAudioBuffer !== null &&
      this._cachedAudioBuffer !== undefined
    ) {
      // if already decoded the buffer
      return this._cachedAudioBuffer;
    }
    try {
      let urlToUse = this.audioUrl;
      if (this.blob) {
        urlToUse = await blobToDataURL(this.blob);
      }
      // decode  audio file into Tone.Buffer
      //this.loadedBuffer = await Tone.ToneAudioBuffer.fromUrl(this.audioUrl);
      this.loadedBuffer = await Tone.ToneAudioBuffer.fromUrl(urlToUse);
      // extract & save AudioBuffer
      const nativeBuffer = this.loadedBuffer.get();
      if (!nativeBuffer) {
        throw new Error("audiobuffer decoding failed");
      }
      this._cachedAudioBuffer = nativeBuffer;
      console.log("audiobuffer loaded & cached successfully");
      return nativeBuffer;
    } catch (err) {
      console.error("error decoding audio file:", err);
      throw err;
    }
  }

  // uses saved audiobuffer
  async createPlayer(voice: number = 0): Promise<Tone.Player> {
    const buffer = await this.initBuffer();
    if (!buffer) {
      throw new Error("audio buffer not loaded");
    }
    const player = new Tone.Player(buffer, () => {}).toDestination();
    player.chain(
      this.volumeNodes[voice],
      this.pannerNodes[voice],
      Tone.getDestination(),
    );
    return player;
  }

  async play(start = 0, size = -1, voice = 0): Promise<void> {
    // convert to secs
    const bufferOffset = start / 1000; // offset into audio file
    const noteLength = size > 0 ? size / 1000 : 0;
    const env = this.envelopeParameters!;

    // use wehn to sync envelope & playback
    const now = Tone.now();
    const when = now + 0.1;

    // if no envelope, just set static volume and play
    if (!env) {
      const volNode = this.volumeNodes[voice];
      const player = await this.createPlayer(voice);
      this.players[voice] = player;
      this.playingState[voice] = true;

      // set volume directly (no ramp)
      volNode.volume.cancelScheduledValues(now);
      volNode.volume.setValueAtTime(this.convertVolume(this.volume), now);

      player.start(when, bufferOffset);
      if (noteLength > 0) {
        const stopAt = when + noteLength + 0.01;
        player.stop(stopAt);
      }
      return;
    }

    const releaseTimeSec = this.envelopeReleaseTime || 0;

    {
      const vol = this.volumeNodes[voice].volume;
      // clear prev stuff if there
      vol.cancelScheduledValues(when - 0.01);
      vol.setValueAtTime(-60, when - 0.01);

      let t = when;
      for (let i = 0; i < env.attackTimes.length; i++) {
        t += env.attackTimes[i] / 1000;
        const db = env.attackVolumes[i] * 60 - 60;
        vol.linearRampToValueAtTime(db, t);
      }
      t += env.delayTime / 1000;
      const sustainDb = env.sustainVolume * 60 - 60;
      vol.linearRampToValueAtTime(sustainDb, t);
    }

    const player = await this.createPlayer(voice);
    this.players[voice] = player;
    this.playingState[voice] = true;
    if (releaseTimeSec > 0) player.fadeOut = releaseTimeSec;

    player.start(when, bufferOffset);
    if (noteLength > 0) {
      const stopAt = when + noteLength + releaseTimeSec + 0.01;
      player.stop(stopAt);
    }
  }

  async loop(
    times: number = -1,
    start: number = 0,
    size: number = -1,
    voice: number = 0,
  ): Promise<void> {
    const offsetSec = start / 1000; // divide by 1000 to convert into secs
    const sizeSec = size > 0 ? size / 1000 : undefined; // same here
    try {
      const player = await this.createPlayer(voice);
      this.players[voice] = player;
      player.loop = true;

      const buffer = await this.initBuffer();
      const durationSec = buffer.duration;
      const safeStart = Math.max(0, Math.min(offsetSec, durationSec - 0.01));
      let safeEnd = safeStart;
      if (sizeSec !== undefined) {
        safeEnd = Math.min(safeStart + sizeSec, durationSec);
      }
      player.loopStart = safeStart;
      player.loopEnd = safeEnd;
      player.start();
      console.log("loop playback started");
      this.playingState[voice] = true;
      if (times > 0 && sizeSec != undefined) {
        const singleloopDuration = sizeSec * 1000;
        setTimeout(() => {
          this.stop(voice);
          player.loop = false;
        }, times * singleloopDuration);
      }
    } catch (err) {
      console.error("err during loop playback:", err);
    }
  }

  /*
  stop(voice: number = 0): void {
    this.players[voice].stop();
    this.playingState[voice] = false;
  }
  */

  stop(voice: number = 0): void {
    const player = this.players[voice];
    const now = Tone.now();
    // immediately cut the volume
    this.volumeNodes[voice].volume.cancelScheduledValues(now);
    this.volumeNodes[voice].volume.setValueAtTime(-60, now);
    player.stop(now + 0.01); // stop with a tiny delay to ensure Tone catches it
    this.playingState[voice] = false;
  }

  pause(voice: number = 0): void {
    const player = this.players[voice];
    if (player.state === "started") {
      const offset = Tone.now() - this.startTime[voice];
      this.pausedTime[voice] = offset;
      player.stop();
      this.playingState[voice] = false;
      console.log("Paused at offset", offset);
    }
  }

  async resume(voice: number = 0): Promise<void> {
    const offset = this.pausedTime[voice] || 0;
    try {
      const player = await this.createPlayer(voice);
      this.players[voice] = player;
      player.start(undefined, offset);
      console.log("resumed playback at offset", offset);
      this.playingState[voice] = true;
      this.startTime[voice] = Tone.now() - offset;
    } catch (err) {
      console.error("err during resume:", err);
    }
  }

  isPlaying(voice: number = 0): boolean {
    return this.playingState[voice];
  }

  setPitch(pitch: number, voice: number = 0): void {
    const player = this.players[voice];
    const semitoneDiff = pitch - this.audioPitch;
    player.playbackRate = Math.pow(2, semitoneDiff / 12);
  }

  getPitch(voice: number = 0): number {
    const rate = this.players[voice].playbackRate;
    return this.audioPitch + 12 * Math.log2(rate);
  }

  setFrequency(freq: number, voice: number = 0): void {
    const baseFreq = 440 * Math.pow(2, (this.audioPitch - 69) / 12);
    const rate = freq / baseFreq;
    this.players[voice].playbackRate = rate;
  }

  getFrequency(voice: number = 0): number {
    const baseFreq = 440 * Math.pow(2, (this.audioPitch - 69) / 12);
    const rate = this.players[voice].playbackRate;
    return baseFreq * rate;
  }

  setVolume(volume: number, delay: number = 2, voice: number = 0): void {
    this.volume = volume;
    const volNode = this.volumeNodes[voice];
    const convertedDb = this.convertVolume(volume);
    volNode.volume.rampTo(convertedDb, delay / 1000);
  }

  getVolume(voice: number = 0): number {
    return this.volume;
  }

  setPanning(panning: number, voice: number = 0): void {
    const panValue = (panning / 127) * 2 - 1;
    console.log("setting pan to: ", panValue);
    //this.pannerNodes[voice].pan.value = panValue;
    // since panning needs to change after playback started
    this.pannerNodes[voice].pan.setTargetAtTime(panValue, Tone.now(), 0.1);
  }

  getPanning(voice: number = 0): number {
    const panValue = this.pannerNodes[voice].pan.value;
    return ((panValue + 1) / 2) * 127;
  }

  getFrameRate(): number {
    if (this.players[0].buffer) {
      return this.players[0].buffer.sampleRate;
    }
    return 44100;
  }

  // envelope properties
  public envelopeParameters?: {
    attackTimes: number[];
    attackVolumes: number[];
    delayTime: number;
    sustainVolume: number;
    releaseTime: number;
  };
  public envelopeReleaseTime?: number;

  applyEnvelope(
    attackTimes: number[],
    attackVolumes: number[],
    delayTime: number,
    sustainVolume: number,
    releaseTime: number,
    voice: number = 0,
  ): void {
    const now = Tone.now();
    this.volumeNodes[voice].volume.cancelScheduledValues(now);
    // start at silence (-60 dB)
    this.volumeNodes[voice].volume.setValueAtTime(-60, now);
    let t = now;
    //  attack phases
    for (let i = 0; i < attackTimes.length; i++) {
      t += attackTimes[i] / 1000;
      const targetDb = attackVolumes[i] * 60 - 60;
      this.volumeNodes[voice].volume.linearRampToValueAtTime(targetDb, t);
    }
    // delay phase: ramp to sustain volume over delayTime
    t += delayTime / 1000;
    const sustainDb = sustainVolume * 60 - 60;
    this.volumeNodes[voice].volume.linearRampToValueAtTime(sustainDb, t);
    this.envelopeParameters = {
      attackTimes,
      attackVolumes,
      delayTime,
      sustainVolume,
      releaseTime,
    };
    this.envelopeReleaseTime = releaseTime / 1000; // in secs
  }
}

// store original Blob and sample instance
let audioSampleRegistry: {
  [id: string]: { blob: Blob; sample: AudioSampleFuncts; loopFlag: boolean };
} = {};
let audioSampleCtr = 0;

// todo: remove this funct
function generateAudioSampleId(): string {
  return "audiosample_" + ++audioSampleCtr;
}

/* ---------- end of AudioSample functionality ----------- */

/* ------MidiSequence's functionality ----------*/

let currentMidiObj: Midi | null = null;
let currentMidiPlayers: Tone.PolySynth[] = [];
let midiStartTime: number | null = null;
let midiPausedAt: number | null = null;
let midiLoop: boolean = false;
let midiLoopBytes: ArrayLike<number> | null = null;
let midiLoopTimer: any = null;
let midiPart: Tone.Part | null = null;

// Stop all current MIDI playback
function stopCurrentMidiPlayback() {
  if (midiPart) {
    midiPart.dispose();
    midiPart = null;
  }
  Tone.getTransport().stop();
  Tone.getTransport().cancel();
}

async function playMidiInternal(bytes: ArrayLike<number>, loop = false) {
  stopCurrentMidiPlayback();

  const midi = new Midi(bytes);
  await prepareInstrumentsForMidi(midi);

  // collect all note events [ time, { ch, note } ]
  const events: [number, { ch: number; note: any }][] = [];
  midi.tracks.forEach((track) => {
    const ch = track.channel ?? 0;
    track.notes.forEach((n) => {
      events.push([n.time, { ch, note: n }]);
    });
  });

  // schedule them on the Transport
  midiPart = new Tone.Part((time, { ch, note }) => {
    if (ch === 9) {
      triggerDrumNote(note.midi, note.velocity * 127, time);
      return;
    }
    const synth = channelSynths[ch] || channelSynths[0];
    synth.triggerAttackRelease(
      note.name,
      note.duration,
      time,
      note.velocity * 127,
    );
  }, events).start(0);

  // mirror the file’s tempo & loop settings
  Tone.getTransport().bpm.value = midi.header.tempos[0]?.bpm ?? 120;
  Tone.getTransport().loop = loop;
  Tone.getTransport().loopEnd = midi.duration;

  // if you’re *not* looping, auto-stop at the end
  if (!loop) {
    Tone.getTransport().scheduleOnce(
      () => stopCurrentMidiPlayback(),
      midi.duration,
    );
  }

  // give samples a moment to load before firing
  Tone.getTransport().start("+0.05");
}

/* ------------- end of MidiSequence's functionality -----*/

export const musicStore = defineStore("musicStore", () => {
  let currentInstrument: Tone.PolySynth | Tone.Sampler;
  let time = 0;
  let recording = false;
  let currentPan: Tone.Panner;
  let currentVolume: Tone.Volume;
  let currentDurationOverride: number | undefined;

  let metronomeBPM = 120;
  let metronomeSound: Tone.Synth;
  let metronomeStarted = false;
  let timeSignature = [4, 4];
  let showTicks = false;
  let beatCount = 0;
  let soundOn = false;
  let metronomeSoundParams = {
    pitch: "G6",
    volume: 1.0,
    channel: 9,
  };

  function reset() {
    currentInstrument = instruments.synth.instrument;
    volume.volume.value = 1;
  }

  function stopTone() {
    if (currentInstrument instanceof Tone.PolySynth) {
      currentInstrument.releaseAll();
    }
    for (let c = 0; c < 16; c++) {
      channelSynths[c].releaseAll();
    }
    stopAllDrumPlayers();
  }

  async function ensureInstrumentLoaded(
    instrument: Tone.Sampler | Tone.PolySynth,
  ) {
    if (instrument instanceof Tone.Sampler) {
      if (instrument.loaded) return;
      await new Promise((resolve) => {
        const intervalId = setInterval(() => {
          if (instrument.loaded) {
            clearInterval(intervalId);
            resolve(true);
          }
        }, 100);
      });
    }
  }

  async function playToneWait(
    frequency: string,
    duration: number,
    length: number,
    start_time: number,
  ) {
    return new Promise((resolve) => {
      const delay = Math.max(start_time - Tone.now(), 0);
      currentInstrument.triggerAttackRelease(frequency, length * duration);
      const durationMs = Tone.Time(duration).toMilliseconds();
      setTimeout(resolve, durationMs);
    });
  }

  function setInstrument(instrumentName: string) {
    if (instruments[instrumentName]) {
      currentInstrument = instruments[instrumentName].instrument;
    } else {
      currentInstrument = new Tone.PolySynth().toDestination();
    }
    if (!currentVolume) {
      currentVolume = new Tone.Volume(0);
    }
    if (!currentPan) {
      currentPan = new Tone.Panner(0);
      currentVolume.connect(currentPan);
      currentPan.toDestination();
    } else {
      currentVolume.disconnect();
      currentVolume.connect(currentPan);
    }
    currentInstrument.disconnect();
    currentInstrument.connect(currentVolume);
  }

  function addMidiNote(
    frequency: string,
    duration: number,
    start_time: number,
  ) {
    if (recording) {
      const currentTrack = Object.values(instruments).find(
        (item) => item.instrument === currentInstrument,
      )?.track;
      currentTrack?.push([
        frequency,
        (Date.now() - time) / 1000 + start_time,
        duration,
      ]);
    }
  }

  // for instr sample playback
  function parseMidi(bytes: ArrayLike<number>) {
    return new Midi(bytes);
  }

  // also for instr sample playback
  // plays a Midi object (already parsed) using channelSynths and correct instruments
  async function playMidiData(midi: Midi) {
    await prepareInstrumentsForMidi(midi);

    // schedule notes per channel (0-15) w/ correct synths
    const now = Tone.now() + 0.5;
    midi.tracks.forEach((track) => {
      const ch = track.channel ?? 0;
      const synth = channelSynths[ch] || channelSynths[0];
      track.notes.forEach((note) => {
        synth.triggerAttackRelease(
          note.name,
          note.duration,
          note.time + now,
          note.velocity,
        );
      });
    });
  }

  async function playTone(
    tones: [[string, number]],
    blocking: boolean,
    instrument: string,
    volumeLevel: number,
    start_time: number,
    length?: number,
    pan?: Tone.Panner,
  ) {
    if (instrument) {
      setInstrument(instrument);
    }
    if (volumeLevel) {
      volume.volume.value = volumeLevel;
    }
    const chordStartTime = start_time;
    for (let tone of tones) {
      const resultingDuration =
        currentDurationOverride !== undefined
          ? currentDurationOverride
          : tone[1];
      addMidiNote(tone[0], resultingDuration, chordStartTime);
      await ensureInstrumentLoaded(currentInstrument as Tone.Sampler);
      if (!blocking) {
        currentInstrument.triggerAttackRelease(
          tone[0],
          resultingDuration,
          chordStartTime,
        );
      } else {
        if (!length) {
          length = resultingDuration;
        }
        await playToneWait(tone[0], resultingDuration, length, start_time);
      }
    }
  }

  function setPan(panValue: number) {
    console.log("setPan with value", panValue);
    if (panValue < 0 || panValue > 1) {
      console.warn("chosen pan is invalid (must be between 0.0 and 1.0)");
      return;
    }
    const convertedPanValue = -1 + 2 * panValue;
    if (!currentPan) {
      currentPan = new Tone.Panner(convertedPanValue).toDestination();
      if (currentInstrument) {
        currentInstrument.disconnect();
        currentInstrument.connect(currentPan);
      }
    } else {
      currentPan.pan.value = convertedPanValue;
    }
    console.log("new pan is:", panValue);
  }

  function getPan(): number | null {
    if (!currentPan) {
      console.log("currentPan is not defined properly");
      return null;
    }
    const panValue = currentPan.pan.value;
    console.log("current pan is:", panValue);
    return panValue;
  }

  function setDynamic(dynamic: number) {
    console.log("setDynamic with value", dynamic);
    if (dynamic < 0 || dynamic > 127) {
      console.log("chosen dynamic is invalid; must be between 0 and 127");
      return;
    }
    const dBconversion = (dynamic / 127) * 50;
    if (!currentVolume) {
      currentVolume = new Tone.Volume(dBconversion);
      if (currentInstrument) {
        currentInstrument.disconnect();
        currentInstrument.connect(currentVolume);
      }
      if (currentPan) {
        currentVolume.connect(currentPan);
        currentPan.toDestination();
      }
    } else {
      currentVolume.volume.value = dBconversion;
    }
    console.log("new dynamic is:", currentVolume.volume.value);
  }

  function setDuration(duration: number) {
    console.log("setDuration with value", duration);
    if (duration <= 0) {
      console.log("chosen duration must be > 0");
      return;
    }
    currentDurationOverride = duration;
    console.log("new duration override is:", currentDurationOverride);
  }

  // new clean-up helper funct to play whole MIDI buffer
  function playMidiBytes(bytes: ArrayLike<number>) {
    const midi = new Midi(bytes);
    const now = Tone.now() + 0.5;

    // for each MIDI track -> use the corresponding channelSynths[ch]
    midi.tracks.forEach((track, ch) => {
      const synth = channelSynths[ch] || channelSynths[0];
      track.notes.forEach((note) => {
        // skip any RESTs
        if (note.midi < 0) return;
        synth.triggerAttackRelease(
          note.name,
          note.duration,
          note.time + now,
          note.velocity,
        );
      });
    });
  }

  function saveMidi(midi: ArrayBuffer | ArrayLike<number> | undefined): void {
    if (!midi) {
      console.log("no MIDI data provided");
      return;
    }

    const bytes = new Uint8Array(midi);

    // download
    const blob = new Blob([bytes], { type: "audio/midi" });
    saveAs(blob, "output.mid");

    // and play it back
    playMidi(bytes);
  }

  function playMidi(midiInput: ArrayBuffer | ArrayLike<number> | undefined) {
    console.log("made it to actual playmidi mond");
    let currentMidi: Midi | null;
    if (midiInput) {
      currentMidi = new Midi(midiInput);
    } else {
      console.log("couldn't process midi input");
      return;
    }
    const now = Tone.now() + 0.5;
    currentMidi.tracks.forEach((track) => {
      const synth = new Tone.PolySynth(Tone.Synth, {
        envelope: {
          attack: 0.02,
          decay: 0.1,
          sustain: 0.3,
          release: 1,
        },
      }).toDestination();
      track.notes.forEach((note) => {
        synth.triggerAttackRelease(
          note.name,
          note.duration,
          note.time + now,
          note.velocity,
        );
        console.log("midi note triggered");
      });
    });
  }

  async function initialiseMIDI() {
    if (!navigator.requestMIDIAccess) {
      console.log("Web MIDI API may have issues with this browser");
      return;
    }
    try {
      const midiAccess = await navigator.requestMIDIAccess();
      console.log("MIDI access ok");
      midiAccess.inputs.forEach((input) => {
        console.log(`MIDI input: ${input.name}`);
      });
      const inputs = midiAccess.inputs;
      let midiInput: MIDIInput | undefined;
      inputs.forEach((input) => {
        if (!midiInput) {
          midiInput = input;
        }
      });
      if (midiInput) {
        console.log(`using MIDI Input: ${midiInput.name}`);
        midiInput.onmidimessage = handleMIDIMessage;
      } else {
        console.log("no MIDI inputs available");
      }
    } catch (err) {
      console.error("couldn't access MIDI devices", err);
    }
  }

  interface NoteData {
    startTime: number;
    velocity: number;
  }
  let midiRecording: Array<{
    note: string;
    velocity: number;
    time: number;
    duration: number;
  }> = [];
  let recordingStartTime: number | null = null;
  const activeNotes: { [note: number]: NoteData } = {};

  function handleMIDIMessage(message: MIDIMessageEvent) {
    if (message.data === null) {
      console.error("MIDI message data is null");
      return;
    }
    const [status, note, velocity] = message.data;
    const now = Tone.now();
    if (recordingStartTime === null) {
      recordingStartTime = now;
    }
    const recordingDuration = now - recordingStartTime;
    if (status === 144 && velocity > 0) {
      if (note in activeNotes) return;
      console.log(`note on: ${note}, velocity: ${velocity}`);
      activeNotes[note] = { startTime: recordingDuration, velocity };
      const noteName = Tone.Frequency(note, "midi").toNote();
      currentInstrument.triggerAttack(noteName, now, velocity / 127);
    } else if (status === 128 || (status === 144 && velocity === 0)) {
      if (note in activeNotes) {
        const noteData = activeNotes[note];
        const duration = recordingDuration - noteData.startTime;
        console.log(`note off: ${note}, duration: ${duration}`);
        const noteName = Tone.Frequency(note, "midi").toNote();
        currentInstrument.triggerRelease(noteName, now);
        midiRecording.push({
          note: noteName,
          velocity: noteData.velocity,
          time: noteData.startTime,
          duration,
        });
        delete activeNotes[note];
      }
    }
  }

  function startMIDIrecording() {
    midiRecording = [];
    recordingStartTime = null;
    console.log("MIDI recording ongoing");
  }

  function endMIDIrecording() {
    if (midiRecording.length === 0) {
      console.log("no midi event recorded");
      return;
    }
    Object.keys(activeNotes).forEach((note) => {
      const noteData = activeNotes[Number(note)];
      const now = Tone.now();
      if (recordingStartTime == null) {
        console.log("recording hasn't started yet");
        return;
      }
      const duration = now - recordingStartTime - noteData.startTime;
      midiRecording.push({
        note: Tone.Frequency(Number(note), "midi").toNote(),
        velocity: noteData.velocity,
        time: noteData.startTime,
        duration,
      });
      currentInstrument.triggerRelease(
        Tone.Frequency(Number(note), "midi").toNote(),
        now,
      );
      delete activeNotes[Number(note)];
    });
    const midi = new Midi();
    const track = midi.addTrack();
    midiRecording.forEach((event) => {
      track.addNote({
        name: event.note,
        time: event.time,
        duration: event.duration,
        velocity: event.velocity / 127,
      });
    });
    const midiData = midi.toArray();
    const midiBlob = new Blob([new Uint8Array(midiData)], {
      type: "audio/midi",
    });
    saveAs(midiBlob, "MIDIrecording.mid");
    console.log("MIDI recording saved.");
    recordingStartTime = null;
    midiRecording = [];
  }

  async function processMidi(midi_data: any) {
    const { taskClientRef } = storeToRefs(pyodideStore());
    const taskClient = taskClientRef.value;
    if (!taskClient) {
      console.error("can't connect to backend tskclient");
      return;
    }
    try {
      const score = await taskClient.call("processMidi", [midi_data]);
      console.log("midi processed; score received:", score);
      return score;
    } catch (e) {
      console.log("couldn't process midi data", e);
      throw e;
    }
  }

  // Metronome functionalities
  function startMetronome() {
    if (metronomeStarted) return;
    const transport = Tone.getTransport();
    transport.cancel();
    beatCount = 0;
    globalAbsoluteBeat = 1;
    transport.scheduleRepeat((time) => {
      const ts = timeSignature[0];
      const measureNumber = Math.ceil(globalAbsoluteBeat / ts);
      const beatInMeasure = ((globalAbsoluteBeat - 1) % ts) + 1;
      for (let i = Metr_Scheduled_Functions.length - 1; i >= 0; i--) {
        const item = Metr_Scheduled_Functions[i];
        let trigger = false;
        if (item.beat_to_start === 0) {
          if (
            item.added_at !== undefined &&
            globalAbsoluteBeat === item.added_at + 1
          ) {
            trigger = true;
          }
        } else if (item.beat_to_start > 0 && item.beat_to_start <= ts) {
          trigger = beatInMeasure === item.beat_to_start;
        } else if (item.beat_to_start > ts) {
          const desiredMeasure = Math.floor((item.beat_to_start - 1) / ts) + 1;
          const desiredBeat = ((item.beat_to_start - 1) % ts) + 1;
          if (item.repeat) {
            trigger =
              beatInMeasure === desiredBeat &&
              measureNumber >= desiredMeasure &&
              (measureNumber - desiredMeasure) % desiredMeasure === 0;
          } else {
            trigger =
              beatInMeasure === desiredBeat && measureNumber === desiredMeasure;
          }
        }
        if (trigger) {
          item.func(...item.parameters);
          if (!item.repeat) {
            Metr_Scheduled_Functions.splice(i, 1);
          }
        }
      }
      if (showTicks) {
        console.log(
          `Metronome tick: beat ${beatCount + 1} (absolute beat ${globalAbsoluteBeat})`,
        );
        //consoleStore().appendOutput("test consolestore");
        consoleStore().appendOutput(
          "Metronome tick: beat " +
            beatCount +
            ", absolute beat " +
            globalAbsoluteBeat +
            "\n",
        );
      }
      if (soundOn && metronomeSound) {
        let pitchToUse: string;
        let volumeFactor: number;
        if (beatCount % timeSignature[0] === 0) {
          pitchToUse = "C5";
          volumeFactor = 1.0;
        } else {
          pitchToUse = metronomeSoundParams.pitch;
          volumeFactor = 0.7;
        }
        metronomeSound.volume.value = Tone.gainToDb(
          metronomeSoundParams.volume * volumeFactor,
        );
        metronomeSound.triggerAttackRelease(pitchToUse, "8n", time);
      }
      beatCount = (beatCount + 1) % ts;
      globalAbsoluteBeat++;
    }, "4n");
    transport.bpm.value = metronomeBPM;
    transport.start();
    metronomeStarted = true;
  }

  function stopMetronome() {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel();
    metronomeStarted = false;

    beatCount = 0;
    globalAbsoluteBeat = 1;
  }

  function setMetronomeBPM(bpm: number) {
    metronomeBPM = bpm;
    const transport = Tone.getTransport();
    transport.bpm.value = bpm;
    console.log("setMetronomeBPM called, new value: ", bpm);
  }

  function getMetronomeBPM(): number {
    return metronomeBPM;
  }

  function setTimeSignature(ts: number[]) {
    if (ts.length === 2 && ts.every((n) => Number.isInteger(n))) {
      timeSignature = ts;
    }
  }

  function getTimeSignature(): number[] {
    return timeSignature;
  }

  function soundOnMetronome(
    params: { pitch?: number | string; volume?: number; channel?: number } = {},
  ) {
    soundOn = true;
    const lowTickPitch =
      params.pitch !== undefined
        ? typeof params.pitch === "number"
          ? Tone.Frequency(params.pitch, "midi").toNote()
          : params.pitch
        : "C4";
    metronomeSoundParams.pitch = lowTickPitch;
    metronomeSoundParams.volume = (params.volume ?? 127) / 127;
    metronomeSoundParams.channel = params.channel ?? 9;
    if (metronomeSound) {
      metronomeSound.dispose();
    }
    metronomeSound = new Tone.Synth().toDestination();
    console.log(
      "Metronome sound on; low tick pitch set to:",
      metronomeSoundParams.pitch,
    );
  }

  function soundOffMetronome() {
    soundOn = false;
  }

  function setShowTicks(show: boolean) {
    showTicks = show;
  }

  function setLowTickPitch(newPitch: string) {
    metronomeSoundParams.pitch = newPitch;
    console.log("updated low tick pitch to:", metronomeSoundParams.pitch);
    if (metronomeSound) {
      metronomeSound.dispose();
      metronomeSound = new Tone.Synth().toDestination();
    }
  }

  function addScheduledFunctionHelper(
    funcName: string,
    parameters: any[],
    beat_to_start: number,
    repeat: boolean,
  ) {
    addMetrScheduledFunction(funcName, parameters, beat_to_start, repeat);
  }

  function removeScheduledFunctionHelper(funcName: string) {
    removeScheduledFunction(funcName);
  }

  function removeAllScheduledFunctionsHelper() {
    removeAllScheduledFunctions();
  }

  function extractNotes(scoreDict: any): any[] {
    let notes: any[] = [];
    if (scoreDict.notes) return scoreDict.notes;
    if (scoreDict.parts && Array.isArray(scoreDict.parts)) {
      scoreDict.parts.forEach((part: any) => {
        if (part.phrases && Array.isArray(part.phrases)) {
          part.phrases.forEach((phrase: any) => {
            if (phrase.notes && Array.isArray(phrase.notes)) {
              notes = notes.concat(phrase.notes);
            }
          });
        }
      });
    }
    return notes;
  }

  async function handleSound(params: any) {
    switch (params[0]) {
      /*------- basic getter & setter cases for hierarchy structure ------ */
      case "playTone": {
        let tones = params[1];
        let blocking = params[2];
        let instrument = params[3];
        let volumeLevel = params[4];
        let length = params[5];
        let pan = params[6];
        let start_time = params[7];
        await playTone(
          tones,
          blocking,
          instrument,
          volumeLevel,
          start_time,
          length,
          pan,
        );
        break;
      }
      case "setVolume": {
        volume.volume.value = params[1];
        break;
      }
      case "setInstrument": {
        const [_, prog, ch = 0] = params as [string, number, number];

        // since we want to override instrument/channel set upon instantiation (as that's how it is in JythonMusic)
        userOverrideProg.set(ch, prog);
        await loadSFInstrument(prog, ch);
        break;
      }
      case "reset":
        reset();
        break;

      case "setPan":
        setPan(params[1]);
        break;
      case "getPan":
        return getPan();
      case "setDynamic":
        setDynamic(params[1]);
        break;
      case "setDuration":
        setDuration(params[1]);
        break;
      /* ------ MIDI recording cases ------ */
      case "initMidi":
        await initialiseMIDI();
        break;
      case "startMidi":
        startMIDIrecording();
        break;
      case "endMidi":
        endMIDIrecording();
        break;
      // "lazily" reuse playmidi case, but don't save/export MIDI file

      case "playMidi": {
        const bytes = params[1] as ArrayLike<number>;
        const filename =
          params.length >= 3 && typeof params[2] === "string"
            ? params[2]
            : "output.mid";

        // download .mid file
        saveAs(
          new Blob([new Uint8Array(bytes)], { type: "audio/midi" }),
          filename,
        );

        const midi = new Midi(bytes);
        await prepareInstrumentsForMidi(midi);

        // respect notes' channels
        const now = Tone.now() + 0.5;
        midi.tracks.forEach((track) => {
          const ch = track.channel ?? 0;
          if (ch === 9) {
            track.notes.forEach((note) => {
              triggerDrumNote(note.midi, note.velocity * 127, note.time + now);
            });
            return;
          }
          const synth = channelSynths[ch];
          track.notes.forEach((note) => {
            synth?.triggerAttackRelease(
              note.name,
              note.duration,
              note.time + now,
              note.velocity * 127,
            );
          });
        });

        break;
      }

      case "processMidi":
        console.log("entered processMidi handler");
        return await processMidi(params[1]);
      case "saveMidiNoPlayback": {
        const bytes = params[1] as ArrayLike<number>;
        const filename =
          params.length >= 3 && typeof params[2] === "string"
            ? params[2]
            : "output.mid";

        // download .mid file
        saveAs(
          new Blob([new Uint8Array(bytes)], { type: "audio/midi" }),
          filename,
        );

        break;
      }

      case "playMidiNoSave": {
        const bytes = params[1] as ArrayLike<number>;
        const midi = new Midi(bytes);
        await prepareInstrumentsForMidi(midi);

        // respect notes' channels
        const now = Tone.now() + 0.5;
        midi.tracks.forEach((track) => {
          const ch = track.channel ?? 0;
          if (ch === 9) {
            track.notes.forEach((note) => {
              triggerDrumNote(note.midi, note.velocity * 127, note.time + now);
            });
            return;
          }
          const synth = channelSynths[ch];
          track.notes.forEach((note) => {
            synth!.triggerAttackRelease(
              note.name,
              note.duration,
              note.time + now,
              note.velocity * 127,
            );
          });
        });

        break;
      }

      /* ----------- Metronome cases -------- */
      case "startMetronome":
        setLowTickPitch("C4");
        startMetronome();
        break;
      case "stopMetronome":
        stopMetronome();
        break;
      case "setMetronomeBPM":
        setMetronomeBPM(params[1]);
        break;
      case "setTimeSignature":
        setTimeSignature(params[1]);
        break;
      case "soundOnMetronome":
        soundOnMetronome(params[1]);
        break;
      case "soundOffMetronome":
        soundOffMetronome();
        break;
      case "setShowTicks":
        setShowTicks(params[1]);
        break;

      /* ----- AudioSample cases ----- */
      case "createAudioSample": {
        // file name used as key
        const fileKey = params[1];

        // if sample with this key already exists, reuse it
        if (audioSampleRegistry[fileKey]) {
          return fileKey;
        }

        // Look up just this one file, rather than fetching and decoding the
        // whole workspace to find it - readFileFS("bytes") also returns a
        // real Blob for binary content, unlike the old getAllFilesFS()-based
        // lookup this replaced (which force-decoded every file as UTF-8
        // text, so the Blob branch below could never actually match).
        let blob: Blob | null = null;
        try {
          blob = (await readFileFS(fileKey, "bytes")).blob;
        } catch {
          // Not a workspace file - params[1] is used directly as a URL below.
        }

        if (blob) {
          const dataUrl = await blobToDataURL(blob);
          const sample = new AudioSampleFuncts(
            dataUrl,
            params[2],
            params[3],
            params[4],
            blob,
          );
          // save sample in registry using fileKey instead of counter !!
          audioSampleRegistry[fileKey] = { blob, sample, loopFlag: false };
          //console.log("createAudioSample:", fileKey, "using data url");
          return fileKey;
        } else {
          const sample = new AudioSampleFuncts(
            params[1],
            params[2],
            params[3],
            params[4],
          );
          audioSampleRegistry[fileKey] = {
            blob: new Blob(),
            sample,
            loopFlag: false,
          };
          return fileKey;
        }
      }

      case "playAudioSample": {
        const [_, sampleId, start, size, voice] = params;
        const entry = audioSampleRegistry[sampleId];
        if (!entry) break;
        if (entry.loopFlag) {
          // if flagged, use loop() instead of play()
          await entry.sample.loop(1, start, size, voice);
        } else {
          await entry.sample.play(start, size, voice);
        }
        return true;
      }
      case "loopAudioSample": {
        // ['loopAudioSample', sampleId, times, start, size, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          await entry.sample.loop(params[2], params[3], params[4], params[5]);
        }
        return true;
      }
      case "setLoopFlags": {
        const flags: boolean[] = params[1];
        // flags.length matches order in which samples were created
        Object.keys(audioSampleRegistry).forEach((id, idx) => {
          if (idx < flags.length) {
            audioSampleRegistry[id].loopFlag = flags[idx];
          }
        });
        return true;
      }
      case "stopAudioSample": {
        // ['stopAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          entry.sample.stop(params[2]);
        }
        return true;
      }
      case "pauseAudioSample": {
        // ['pauseAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          entry.sample.pause(params[2]);
        }
        return true;
      }
      case "resumeAudioSample": {
        // ['resumeAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          await entry.sample.resume(params[2]);
        }
        return true;
      }
      case "isPlayingAudioSample": {
        // ['isPlayingAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          return entry.sample.isPlaying(params[2]);
        }
        return false;
      }
      case "setPitchAudioSample": {
        // ['setPitchAudioSample', sampleId, pitch, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          entry.sample.setPitch(params[2], params[3]);
        }
        return true;
      }
      case "getPitchAudioSample": {
        // ['getPitchAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          return entry.sample.getPitch(params[2]);
        }
        return null;
      }
      case "setFrequencyAudioSample": {
        // ['setFrequencyAudioSample', sampleId, freq, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          entry.sample.setFrequency(params[2], params[3]);
        }
        return true;
      }
      case "getFrequencyAudioSample": {
        // ['getFrequencyAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          return entry.sample.getFrequency(params[2]);
        }
        return null;
      }
      case "setVolumeAudioSample": {
        // ['setVolumeAudioSample', sampleId, volume, delay, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          entry.sample.setVolume(params[2], params[3], params[4]);
        }
        return true;
      }
      case "getVolumeAudioSample": {
        // ['getVolumeAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          return entry.sample.getVolume(params[2]);
        }
        return null;
      }
      case "setPanningAudioSample": {
        // ['setPanningAudioSample', sampleId, panning, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          entry.sample.setPanning(params[2], params[3]);
        }
        return true;
      }
      case "getPanningAudioSample": {
        // ['getPanningAudioSample', sampleId, voice]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          return entry.sample.getPanning(params[2]);
        }
        return null;
      }
      case "getFrameRateAudioSample": {
        // ['getFrameRateAudioSample', sampleId]
        const entry = audioSampleRegistry[params[1]];
        if (entry) {
          return entry.sample.getFrameRate();
        }
        return 44100;
      }
      /* -------- envelope cases ------ */
      case "createEnvelope": {
        // ['createEnvelope', attackTimes, attackVolumes, delayTime, sustainVolume, releaseTime, sampleId]
        const sampleId = params[6];
        const entry = audioSampleRegistry[sampleId];
        if (!entry) {
          console.warn("envelope: sample not found for id:", sampleId);
          return false;
        }
        entry.sample.applyEnvelope(
          params[1],
          params[2],
          params[3],
          params[4],
          params[5],
        );
        return true;
      }

      case "getEnvelopeParameters": {
        // ['getEnvelopeParameters', sampleId]
        const entry = audioSampleRegistry[params[1]];
        if (!entry) return null;
        return entry.sample.envelopeParameters;
      }
      /* ------- MidiSequence cases -------*/
      case "playMidiSequence": {
        // ['playMidi', midi_bytes]
        const bytes = params[1] as ArrayLike<number>;
        await playMidiInternal(bytes, false);
        break;
      }

      case "loopMidi": {
        // ['loopMidi', midi_bytes]
        const bytes = params[1] as ArrayLike<number>;
        await playMidiInternal(bytes, true);
        break;
      }
      case "stopMidi": {
        stopCurrentMidiPlayback();
        break;
      }
      case "pauseMidi": {
        Tone.getTransport().pause();
        break;
      }
      case "resumeMidi": {
        Tone.getTransport().start();
        break;
      }

      /*------ end of MidiSequence ----*/
      /* ------ Play class cases ----- */

      case "playScore": {
        // ['playScore', scoreDict, sampleKeys]
        const scoreDict = params[1];
        const sampleKeys: string[] = params[2];
        const notes = extractNotes(scoreDict);
        for (let note of notes) {
          const sid = sampleKeys[note.voice || 0];
          const entry = audioSampleRegistry[sid];
          if (!entry) continue;
          if (entry.loopFlag) {
            await entry.sample.loop(
              1,
              note.start_time * 1000,
              note.duration * 1000,
              note.voice,
            );
          } else {
            await entry.sample.play(
              note.start_time * 1000,
              note.duration * 1000,
              note.voice,
            );
          }
        }
        return true;
      }
      case "audioNote": {
        // ['audioNote', pitch, start, duration, sampleId, vel, pan]
        const [_, pitch, start, dur, sid, vel, pan] = params;
        const entry = audioSampleRegistry[sid];
        if (!entry) break;
        if (entry.loopFlag) {
          await entry.sample.loop(1, start, dur, 0);
        } else {
          await entry.sample.play(start, dur, 0);
        }
        return true;
      }
      case "audioOn": {
        // ['audioOn', pitch, sampleId, vel, pan]
        const [_, pitch, sid, vel, pan] = params;
        const entry = audioSampleRegistry[sid];
        if (!entry) break;
        if (entry.loopFlag) {
          await entry.sample.loop(-1, 0, -1, 0); // loop forever
        } else {
          const forever = 24 * 60 * 60 * 1000;
          await entry.sample.play(0, forever, 0);
        }
        return true;
      }
      case "audioOff": {
        // ['audioOff', pitch, sampleId]
        const [_, pitch, sid] = params;
        const entry = audioSampleRegistry[sid];
        if (!entry) break;
        entry.sample.stop(0);
        return true;
      }
      case "allAudioNotesOff": {
        Object.values(audioSampleRegistry).forEach((e) => {
          for (let v = 0; v < e.sample.voices; v++) {
            e.sample.stop(v);
          }
        });
        // also stop all Tone.js polysynth/soundfont channels
        for (let c = 0; c < 16; c++) channelSynths[c].releaseAll();
        return true;
      }

      // -------- play class' play.midi cases -------- //
      case "noteOn": {
        // ['noteOn', midi, vel?, ch?, pan?]
        const [, noteOrMidi, vel = 100, ch = 0, pan = 64] = params;
        if (ch === 9) {
          await triggerDrumNote(noteOrMidi, vel, Tone.now(), pan);
          break;
        }
        const noteName =
          typeof noteOrMidi === "number"
            ? Tone.Frequency(noteOrMidi, "midi").toNote()
            : noteOrMidi;
        channelPanNodes[ch].pan.value = (pan / 127) * 2 - 1;
        channelVolumeNodes[ch].volume.value = (vel / 127) * 60 - 60;
        // use correct prog number for this channel
        const prog = loadedProgForChannel.get(ch) ?? 0;
        await loadSFInstrument(prog, ch);
        await triggerAttackWhenReady(ch, noteName, vel, prog);
        break;
      }

      case "noteOff": {
        // ['noteOff', midi, ch?]
        const [, midi, ch = 0] = params;
        if (ch === 9) {
          // percussion one-shots play their natural length; nothing to release
          break;
        }
        const noteName = Tone.Frequency(midi, "midi").toNote();

        channelSynths[ch].triggerRelease(noteName);
        break;
      }

      case "note": {
        // ['note', midi, startMs, durMs, vel?, ch?, pan?]
        const [, midi, start, dur, vel = 100, ch = 0, pan = 64] = params;
        const when = Tone.now() + start / 1000;
        if (ch === 9) {
          await triggerDrumNote(midi, vel, when, pan);
          break;
        }
        const name = Tone.Frequency(midi, "midi").toNote();

        const prog = userOverrideProg.get(ch) ?? 0;
        await loadSFInstrument(prog, ch);

        channelPanNodes[ch].pan.value = (pan / 127) * 2 - 1;
        channelVolumeNodes[ch].volume.value = (vel / 127) * 60 - 60;
        channelSynths[ch].triggerAttackRelease(name, dur / 1000, when);
        break;
      }
      case "allNotesOff": {
        for (let c = 0; c < 16; c++) channelSynths[c].releaseAll();
        stopAllDrumPlayers();
        break;
      }
      /* ─── FREQUENCY VARIANTS cases ─────────────*/
      case "frequencyOn": {
        const [, freq, vel = 100, ch = 0, pan = 64] = params;

        const prog = userOverrideProg.get(ch) ?? 0;
        await loadSFInstrument(prog, ch);

        channelPanNodes[ch].pan.value = (pan / 127) * 2 - 1;
        channelVolumeNodes[ch].volume.value = (vel / 127) * 60 - 60;
        channelSynths[ch].triggerAttack(freq);
        break;
      }
      case "frequencyOff": {
        const [, freq, ch = 0] = params;

        const prog = userOverrideProg.get(ch) ?? 0;
        await loadSFInstrument(prog, ch);

        channelSynths[ch].triggerRelease(freq);
        break;
      }
      case "frequency": {
        const [, freq, start, dur, vel = 100, ch = 0, pan = 64] = params;
        const prog = userOverrideProg.get(ch) ?? 0;
        await loadSFInstrument(prog, ch);

        const when = Tone.now() + start / 1000;

        channelPanNodes[ch].pan.value = (pan / 127) * 2 - 1;
        channelVolumeNodes[ch].volume.value = (vel / 127) * 60 - 60;
        channelSynths[ch].triggerAttackRelease(freq, dur / 1000, when);
        break;
      }
      case "allFrequenciesOff": {
        for (let c = 0; c < 16; c++) channelSynths[c].releaseAll();
        break;
      }
      /*  ─── global controls for channels ---- */

      case "getInstrument": {
        const [, ch = 0] = params;
        return channelInstruments[ch];
      }
      // case "setVolume": {
      //   // ['setVolume', vol0–127, ch?]
      //   const [, vol, ch = 0] = params;
      //   channelVolumes[ch] = vol;
      //   channelVolumeNodes[ch].volume.value = (vol / 127) * 60 - 60;
      //   break;
      // }
      case "getVolume": {
        const [, ch = 0] = params;
        return channelVolumes[ch];
      }
      case "setPanning": {
        // ['setPanning', pan0–127, ch?]
        const [, pan, ch = 0] = params;
        channelPannings[ch] = pan;
        channelPanNodes[ch].pan.value = (pan / 127) * 2 - 1;
        break;
      }
      case "getPanning": {
        const [, ch = 0] = params;
        return channelPannings[ch];
      }
      case "setPitchBend": {
        // ['setPitchBend', bend(-8192..8191), ch?]
        const [, bend, ch = 0] = params;
        channelBends[ch] = bend;
        const semis = (bend / 8192) * 2; // cuz could be + or -2 semitones
        channelSynths[ch].set({ detune: semis * 100 });
        break;
      }
      case "getPitchBend": {
        const [, ch = 0] = params;
        return channelBends[ch];
      }
      /*--─── to play full midi score ---- */
      case "midi": {
        // ['midi', Uint8Array]
        playMidiBytes(params[1]);
        break;
      }

      default:
        break;
    }
    return true;
  }

  return {
    reset,
    handleSound,
    stopTone,
    startMetronome,
    stopMetronome,
    setMetronomeBPM,
    getMetronomeBPM,
    setTimeSignature,
    getTimeSignature,
    soundOnMetronome,
    soundOffMetronome,
    setShowTicks,
  };
});
