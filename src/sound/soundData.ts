import * as Tone from "tone";
import FluteMp3 from "tonejs-instrument-flute-mp3";
import GuitarAcousticMp3 from "tonejs-instrument-guitar-acoustic-mp3";
import HarpMp3 from "tonejs-instrument-harp-mp3";
import OrganMp3 from "tonejs-instrument-organ-mp3";
import TrumpetMp3 from "tonejs-instrument-trumpet-mp3";
import ViolinMp3 from "tonejs-instrument-violin-mp3";
import XylophoneMp3 from "tonejs-instrument-xylophone-mp3";

export let volume: Tone.Volume = new Tone.Volume(0).toDestination();

export const instruments: {
  [key: string]: {
    instrument: Tone.Sampler | Tone.PolySynth;
    track: [string, number, number][];
    instrumentNumber: number;
  };
} = {
  synth: {
    instrument: new Tone.PolySynth().toDestination().connect(volume),
    track: [],
    instrumentNumber: 90,
  },
  piano: {
    instrument: new Tone.Sampler({
      urls: {
        C4: "C4.mp3",
        "D#4": "Ds4.mp3",
        "F#4": "Fs4.mp3",
        A4: "A4.mp3",
      },
      release: 1,
      baseUrl: "https://tonejs.github.io/audio/salamander/",
    })
      .toDestination()
      .connect(volume),
    track: [],
    instrumentNumber: 0,
  },
  guitar: {
    instrument: new GuitarAcousticMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 25,
  },
  flute: {
    instrument: new FluteMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 73,
  },
  harp: {
    instrument: new HarpMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 46,
  },
  trumpet: {
    instrument: new TrumpetMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 56,
  },
  organ: {
    instrument: new OrganMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 19,
  },
  violin: {
    instrument: new ViolinMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 40,
  },
  xylophone: {
    instrument: new XylophoneMp3().toDestination().connect(volume),
    track: [],
    instrumentNumber: 13,
  },
};
