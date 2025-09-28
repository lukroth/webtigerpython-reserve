import "@tonejs/midi";

declare module "@tonejs/midi" {
  interface Note {
    // original MIDI channel 0–15
    channel: number;
  }
}
