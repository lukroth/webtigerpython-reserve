from mido import *
from io import BytesIO
import six

from runner import defaultrunner

from . import constants
import copy
from . import note
from . import phrase
from . import part
from . import score
from . import midi_helper
import warnings


class MidiSequence:

    def __init__(self, *args):

        self.pitch = 69  # provided default value is A4 which corresponds to 69
        self.volume = 127  # provided default value
        self.tempo = 120
        self.default_tempo = 120
        self.is_playing = False
        self.paused_posiiton = None
        self.midi_sequence = None
        self.looping = False

        if len(args) == 1:
            self.midiConversionSelector(args)
        elif len(args) == 3:
            # args are material, pitch, volume
            self.midiConversionSelector(args[0])
            self.setPitch(args[1])
            self.setVolume(args[2])
        else:
            print("arguments for MidiSequence are invalid")
            return

    def midiConversionSelector(self, arg):

        if type(arg) in [score.Score, phrase.Phrase, part.Part, note.Note]:
            self.midi_sequence = midi_helper.scoreToMidi(arg)
        elif isinstance(arg, six.string_types):
            with open(arg, "rb") as f:
                self.midi_sequence = f.read()

        else:
            warnings.warn(
                "incorrect type or no. of args for midisequence instantiation")
            return

    def play(self):
        if not self.midi_sequence:
            warnings.warn("didn't initialize midi_sequence")
            return
        self.is_playing = True
        self.looping = False
        defaultrunner.callback(
            "music", data=["playMidiSequence", list(self.midi_sequence)])

    def loop(self):
        if not self.midi_sequence:
            warnings.warn("didn't initialize midi_sequence")
            return
        self.is_playing = True
        self.looping = True
        defaultrunner.callback(
            "music", data=["loopMidi", list(self.midi_sequence)])

    def stop(self):
        self.is_playing = False
        self.looping = False
        defaultrunner.callback("music", data=["stopMidi"])

    def pause(self):
        self.is_playing = False
        defaultrunner.callback("music", data=["pauseMidi"])

    def resume(self):
        self.is_playing = True
        defaultrunner.callback("music", data=["resumeMidi"])

    def isPlaying(self):
        return self.is_playing

    def setPitch(self, pitch):
        if not (0 <= pitch <= 127):
            raise ValueError("pitch can't be <0 or >127")
            return
        self.pitch = pitch
        defaultrunner.callback("music", data=["setPitch", pitch])

    def getPitch(self):
        return self.pitch

    def setTempo(self, tempo):
        if tempo <= 0:
            raise ValueError("tempo of midi_sequence can't be negative")
            return
        self.tempo = tempo
        defaultrunner.callback("music", data=["setTempo", tempo])

    def getTempo(self):
        return self.tempo

    def getDefaultTempo(self):
        return self.default_tempo

    def setVolume(self, volume):
        if not (0 <= volume <= 127):
            raise ValueError(
                "volume for midi_sequence needs to be >= 0 and <=127")
            return
        self.volume = volume
        defaultrunner.callback("music", data=["setVolume", volume])

    def getVolume(self):
        return self.volume
