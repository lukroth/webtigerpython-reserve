from mido import MidiFile
from .note import Note
from .phrase import Phrase
from .part import Part
from .score import Score
import json
from . import constants
import warnings

# helper class for conversion of uploaded MIDI files into python side scores/part/phrase/note - structure


class MidiProcessor:
    def processMidi(self, midiData):
        # turn JSON string (Tone.js' midi.toJSON()) into score. keep track of seconds for duration & start time

        if isinstance(midiData, str):
            try:
                midiData = json.loads(midiData)
            except json.JSONDecodeError:
                raise ValueError("invalid MIDI JSON format")

        # extract ppq (=pulses per quarter, i.e. smallest resolution of Tone.js' Transport) and bpm from header
        if isinstance(midiData, dict) and "header" in midiData:
            hdr = midiData["header"]
            ppq = hdr.get("PPQ") or hdr.get(
                "ticksPerBeat") or hdr.get("ticks_per_beat") or 480
            bpm = hdr.get("bpm") or hdr.get("tempo") or Score.DEFAULT_TEMPO
            tracks = midiData.get("tracks", [])
        else:
            ppq = 480
            bpm = Score.DEFAULT_TEMPO
            tracks = midiData if isinstance(midiData, list) else []

        score = Score("imported midi score")
        score.setTempo(bpm)

        for track in tracks:
            title = track.get("name", track.get("title", "untitled"))
            inst = track.get(
                "instrument", constants.INSTRUMENT_MAP["ACOUSTIC_GRAND"])
            if isinstance(inst, str):
                inst = constants.INSTRUMENT_MAP.get(inst, inst)
            channel = int(track.get("channel", 0))

            part = Part(title, inst, channel)
            phrase = Phrase()
            phrase.setTempo(bpm)

            notes = sorted(
                track.get("notes", []),
                key=lambda n: n.get("ticks", n.get("time", 0))
            )
            max_end = 0.0

            for notedata in notes:
                if "midi" in notedata:
                    pitch = notedata["midi"]
                elif "midi_pitch" in notedata:
                    pitch = notedata["midi_pitch"]
                elif "name" in notedata:
                    pitch = notedata["name"]
                elif "pitch_name" in notedata:
                    pitch = notedata["pitch_name"]
                else:
                    warnings.warn(f"skipping note without pitch: {notedata}")
                    continue

                if "time" in notedata:
                    start_secs = float(notedata["time"])
                elif "ticks" in notedata:
                    start_secs = (notedata["ticks"] / ppq) * (60.0 / bpm)
                else:
                    start_secs = 0.0

                if "duration" in notedata:
                    dur_secs = float(notedata["duration"])
                elif "durationTicks" in notedata:
                    dur_secs = (notedata["durationTicks"] / ppq) * (60.0 / bpm)
                else:
                    dur_secs = 0.0

                # dynamic,velocity [0,1] or [0,127]
                vel = notedata.get("velocity", notedata.get("dynamic", None))
                if vel is None:
                    dynamic = None
                else:
                    vf = float(vel)
                    dynamic = int(
                        round(vf * 127)) if 0.0 <= vf <= 1.0 else int(vf)

                pan = notedata.get("pan", None)
                ticks = notedata.get("ticks", None)

                n = Note(
                    pitch=pitch,
                    duration=dur_secs,
                    dynamic=dynamic,
                    pan=pan,
                    length=None,      # defaults to 0.9 * duration
                    start_time=start_secs,
                    ticks=ticks
                )

                phrase.notes.append(n)
                end = start_secs + dur_secs
                if end > max_end:
                    max_end = end

            phrase.end_time = max_end
            part.addPhrase(phrase)
            score.addPart(part)

        return score

    def processUploadedMidi(self, filePath):
        # use Mido to read MIDI file, match note_on & note_off. using start time & duration (in seconds)
        # recreate score object from it

        midi = MidiFile(filePath)
        ppq = midi.ticks_per_beat or 480
        bpm = Score.DEFAULT_TEMPO

        score = Score(f"imported MIDI Score from {filePath}")
        score.setTempo(bpm)

        for track in midi.tracks:
            part = Part(track.name or "untitled", 0, 0)
            phrase = Phrase()
            phrase.setTempo(bpm)

            active = {}    # midi note number -> note
            time_ctr = 0

            for msg in track:
                time_ctr += msg.time
                # ON
                if msg.type == "note_on" and msg.velocity > 0:
                    start_secs = (time_ctr / ppq) * (60.0 / bpm)
                    n = Note(
                        pitch=msg.note,
                        duration=0.0,
                        dynamic=msg.velocity,
                        pan=None,
                        length=None,
                        start_time=start_secs,
                        ticks=int(time_ctr)
                    )
                    active[msg.note] = n
                    phrase.notes.append(n)

                # OFF
                elif msg.type == "note_off" or (msg.type == "note_on" and msg.velocity == 0):
                    if msg.note in active:
                        n = active.pop(msg.note)
                        now_secs = (time_ctr / ppq) * (60.0 / bpm)
                        dur_secs = now_secs - n.start_time
                        n.setDuration(dur_secs)
                        n.duration = dur_secs

            if phrase.notes:
                phrase.end_time = max(
                    n.start_time + n.duration for n in phrase.notes)

            part.addPhrase(phrase)
            score.addPart(part)

        return score
