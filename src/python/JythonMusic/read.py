import io
import os
from mido import MidiFile
from .note import Note
from .phrase import Phrase
from .part import Part
from .score import Score
import json
from .midiprocessor import MidiProcessor

# to upload MIDI files


class Read:
    # def __init__(self):

    def midi(resulting_score, filename):
        filename += ".json"
        filepath = os.path.abspath(filename)

        if os.path.exists(filepath):
            with open(filepath, "r") as file:
                filecontent = file.read()

            midi_processor = MidiProcessor()
            midi_score = midi_processor.processMidi(filecontent)

            resulting_score.parts = midi_score.parts
