import os
from runner import defaultrunner
from .note import Note
from .phrase import Phrase
from .part import Part
from .score import Score
from .midi_helper import scoreToMidi

# write to MIDI file. use midihelper's -ToMidi methods depending on input type


class Write:
    @staticmethod
    def midi(material, filename):
        if not filename.lower().endswith(".mid"):
            filename += ".mid"

        if type(material) in [Score, Phrase, Part, Note]:
            midi_bytes = material._to_midi()
        else:
            raise ValueError(f"Write.midi() got {type(material)}")

        # don't need playback
        defaultrunner.callback(
            "music", data=["playMidi", list(midi_bytes), filename])

        return filename
