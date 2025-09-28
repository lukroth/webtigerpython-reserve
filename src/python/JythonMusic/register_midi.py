import sys
from .midiprocessor import MidiProcessor
import json

# helper class

_processor = MidiProcessor()


def processMidi(data):
    score = _processor.processMidi(data)
    score_dict = score.to_dict()
    result = json.dumps(score_dict)
    return result
