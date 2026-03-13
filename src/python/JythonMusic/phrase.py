from . import constants
import copy
from .note import Note
from runner.runner import defaultrunner
from TigerPython.errors import NotImplementedError


class Phrase:

    def __init__(self, startTime=None):
        self.notes = []
        self.instrument = 0  # default
        self.tempo = 60  # temp default bpm
        # need to keep track of this for implementation of Part's addPhrase()
        if (startTime is None):
            self.has_start_time = False
            self.start_time = 0.0
        else:
            self.has_start_time = True
            self.start_time = startTime
        self.end_time = self.start_time
        self.pan = 0.5

    def addNote(self, *args):
        # if only pitch
        current_start_time = self.getEndTime()
        if len(args) == 1 and isinstance(args[0], Note):
            n = args[0]
            # propagate current start_time if needed
            n.start_time = current_start_time
        elif len(args) >= 2:
            pitch = args[0]
            duration = args[1]

            dynamic = args[2] if len(args) > 2 else None
            pan = args[3] if len(args) > 3 else self.pan
            length = args[4] if len(args) > 4 else None

            n = Note(pitch, duration, dynamic, pan,
                     length, start_time=current_start_time)

        else:
            raise ValueError("addNote args are incorrect")

        self.notes.append(n)
        self.end_time += n.getDuration()

    def addNoteList(self, pitch_list, duration_list, dynamic_list=None, pan_list=None, length_list=None):
        for i, pitch in enumerate(pitch_list):
            duration = duration_list[i]
            dynamic = dynamic_list[i] if dynamic_list and i < len(
                dynamic_list) else None
            pan = pan_list[i] if pan_list and i < len(pan_list) else None
            length = length_list[i] if length_list and i < len(
                length_list) else None
            if isinstance(pitch, list):
                self.addChord(
                    pitch, duration, dynamic, pan)
            else:
                self.addNote(pitch, duration, dynamic, pan, length)
        return self     # so that can chain different phrases and lists

    def addChord(self, pitch_list, duration, dynamic=None, panning=None):
        # all notes of same chord have same start time
        chord_start_time = self.getEndTime()
        actual_duration = None

        for i, pitch in enumerate(pitch_list):
            # if lists are provided for dynamic, pan, or length, allow them to be per-note
            this_dynamic = dynamic[i] if isinstance(
                dynamic, list) and i < len(dynamic) else dynamic
            this_pan = panning[i] if isinstance(
                panning, list) and i < len(panning) else panning

            n = Note(pitch, duration, this_dynamic, this_pan,
                     None, start_time=chord_start_time)
            self.notes.append(n)

            # Get the actual duration from the first note (all notes in chord have same duration)
            if actual_duration is None:
                actual_duration = n.getDuration()

        # end time only advances by the duration (not number of notes in chord)
        if actual_duration is not None:
            self.end_time += actual_duration

    def setInstrument(self, instrument):
        # phrase-level program change (no channel info here)
        if isinstance(instrument, str):
            try:
                if instrument in constants.DRUM_MAP:
                    raise NotImplementedError()
                program = constants.INSTRUMENT_MAP[instrument]
            except KeyError:
                raise ValueError(f"unknown instrument name: {instrument}")
        else:
            program = int(instrument)

        self.instrument = program
        # defaultrunner.callback("music", data=['setInstrument', program])

    def getInstrument(self):
        return self.instrument

    def setTempo(self, tempo):
        self.tempo = tempo

    def getTempo(self):
        return self.tempo

    def copy(self):
        return copy.deepcopy(self)

    def empty(self):
        self.notes.clear()
        self.end_time = self.start_time

    def setStartTime(self, start_time):
        self.start_time = start_time
        self.end_time = start_time + \
            sum(note.getDuration() for note in self.notes)

    def getStartTime(self):
        return self.start_time

    def getEndTime(self):
        if not getattr(self, "notes", None):            # empty phrase
            return getattr(self, "start_time", 0.0)

        # each note’s local end time = note.start_time + note.duration
        # then shift by the phrase’s own start time (if any)
        local_ends = [
            (getattr(n, "start_time", 0.0) + getattr(n, "duration", 0.0))
            for n in self.notes
        ]
        return max(local_ends) + getattr(self, "start_time", 0.0)

    def getSize(self):
        return len(self.notes)

    def setDynamic(self, dynamic):
        for note in self.notes:
            note.setDynamic(dynamic)

    def getNoteList(self):
        return self.notes

    def getNote(self, index):
        if 0 <= index < len(self.notes):
            return self.notes[index]
        else:
            raise IndexError("given index not in range")

    def getNoteStartTime(self, index):
        if 0 <= index < len(self.notes):
            start_time = self.start_time
            for i in range(index):
                start_time += self.notes[i].duration
            return start_time
        else:
            raise IndexError("given index not in range")

    def getHighestPitch(self):
        if self.notes:
            return max(note.getPitch() for note in self.notes)

    def getLowestPitch(self):
        if self.notes:
            return min(note.getPitch() for note in self.notes)

    def getLongestDuration(self):
        return max(note.getDuration() for note in self.notes)

    def getShortestDuration(self):
        return min(note.getDuration() for note in self.notes)

    def __update_pan__(self, pan):
        for note in self.notes:
            note.setPan(pan)

    def __str__(self):
        return f"Phrase: {len(self.notes)} notes, Instrument: {self.instrument}, Tempo: {self.tempo}, Start: {self.start_time}, End: {self.end_time}"

    def to_dict(self):
        return {"notes": [note.to_dict() for note in self.notes]}

    def _to_part(self):
        """
        Convert this Phrase to a Part object.
        """
        from .part import Part
        part = Part(self)
        part.setTempo(self.tempo)
        part.setInstrument(self.instrument)
        return part

    def _to_midi(self):
        return self._to_part()._to_midi()
