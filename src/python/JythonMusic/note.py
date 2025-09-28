from . import constants
import copy
from runner.runner import defaultrunner
from io import BytesIO
import math


class Note:

    def __init__(self, pitch, duration: float | str, dynamic: int | str | None = None, pan: float | str | None = None, length: float | None = None, start_time: float = 0.0, ticks: int = 480):

        # set pitch, duration (both non-optional args) depending on input type
        self.setPitch(pitch)
        self.setDuration(duration)

        # optional args
        if dynamic is None:
            dynamic_val = 63
        else:
            dynamic_val = dynamic
        self.setDynamic(dynamic_val)

        if pan is None:
            pan_val = constants.PAN_MAP["PAN_CENTER"]
        else:
            pan_val = pan
        self.setPan(pan_val)

        self.length = (
            0.9 * self.duration) if length is None else float(length)

        self.start_time = start_time
        self.ticks = ticks if ticks is not None else 480                # default value
        # random default instr (instr. 0)
        self.instrument = constants.INSTRUMENT_MAP["ELECTRIC_GRAND"]

    # helper functions for varied input types --------------------------

    def pitch_helper(self, pitch):
        # need to check if it's a rest
        if pitch == constants.REST:
            self.pitch_midi = constants.REST
            self.frequency = 0.0
            self.pitch_bend = 0.0
            self.pitch = constants.REST
            return
        if isinstance(pitch, int):
            pitch_midi = pitch
            frequency = 440.0 * (2 ** ((pitch_midi - 69) / 12))
            pitch_bend = 0.0
        elif isinstance(pitch, str):
            if pitch not in constants.PITCH_MAP:
                raise ValueError(
                    f"input pitch '{pitch}' not a valid note name")
            pitch_midi = constants.PITCH_MAP[pitch]
            frequency = 440.0 * (2 ** ((pitch_midi - 69) / 12))
            pitch_bend = 0.0
        elif isinstance(pitch, (float, complex)):
            frequency = float(pitch)
            # take closest possible midi & pitchbend
            actual_midi = 12 * math.log2(frequency / 440.0) + 69
            rounded_midi = int(round(actual_midi))
            pitch_midi = rounded_midi
            pitch_bend = actual_midi - rounded_midi

        else:
            raise ValueError(
                "pitch must be valid note name, midi int, or float frequency")

        if (pitch_midi < -1) | (pitch_midi > 127):
            raise ValueError("midi pitch not in range [0, 127]")

        self.pitch_midi = pitch_midi
        self.frequency = frequency
        self.pitch_bend = pitch_bend
        self.pitch = pitch_midi

    def duration_helper(self, duration):
        if isinstance(duration, str):
            if duration not in constants.DURATION_MAP:
                raise ValueError(
                    f"input duration '{duration}' not a valid duration")
            self.duration = constants.DURATION_MAP[duration]
        else:
            self.duration = float(duration)

    def dynamic_helper(self, dynamic):
        if isinstance(dynamic, str):
            if dynamic not in constants.DYNAMIC_MAP:
                raise ValueError(
                    f"input dynamic '{dynamic}' not a valid dynamic")
            dynamic_val = constants.DYNAMIC_MAP[dynamic]
        else:
            dynamic_val = int(dynamic)
        if (dynamic_val < 0) | (dynamic_val > 127):
            raise ValueError(
                f"input dynamic '{dynamic}' not in range [0, 127]")
        self.dynamic = dynamic_val

    def pan_helper(self, pan):
        if pan is None:
            pan_val = constants.PAN_MAP["PAN_CENTER"]
        elif isinstance(pan, str):
            if pan not in constants.PAN_MAP:
                raise ValueErrorg(f"input pan '{pan}' not a valid pan value")
            pan_val = constants.PAN_MAP[pan]
        else:
            pan_val = float(pan)
        if (pan_val < 0.0) | (pan_val > 1.0):
            raise ValueError(f"input pan '{pan}' not in range [0.0, 1.0]")
        self.pan = pan_val

    # public note functions ----------------------

    def getPitch(self):
        return self.pitch_midi

    def setPitch(self, pitch):
        self.pitch_helper(pitch)

    def getDuration(self):
        return self.duration

    def setDuration(self, duration):
        self.duration_helper(duration)

    def getDynamic(self):
        return self.dynamic

    def setDynamic(self, dynamic):
        self.dynamic_helper(dynamic)

    def getPan(self):
        return self.pan

    def setPan(self, pan):
        self.pan_helper(pan)

    def getLength(self):
        return self.length

    def setLength(self, length):
        self.length = length

    def isRest(self):
        return self.pitch_midi == constants.REST

    # adding 2nd playtone func
    def playTone(self):
        # if someone set self.instrument by name, map it
        prog = self.instrument
        if isinstance(prog, str):
            prog = constants.INSTRUMENT_MAP.get(prog, prog)

        return defaultrunner.callback(
            'music',
            data=[
                'playtone',
                [(self.pitch_midi, self.duration)],
                True,
                prog,
                self.dynamic,
                self.pan,
                self.length,
                self.start_time
            ]
        )

    def copy(self):
        # deepcopy
        return copy.deepcopy(self)

    # --------- frequency functions ----------#

    def getFrequency(self):
        # returns Hz value
        return self.frequency * (2 ** (self.pitch_bend / 12))

    def setFrequency(self, freq: float):
        # input is only in Hz, but need to update all of Hz, midi and bend
        frequency = float(freq)
        actual_midi = 12 * math.log2(freq/440.0) + 69
        pitch_midi = int(round(actual_midi))
        bend = actual_midi - pitch_midi
        if (pitch_midi < 0) | (pitch_midi > 127):
            raise ValueError("midi pitch needs to be within range [0, 127]")
        self.pitch_midi = pitch_midi
        self.pitch_bend = bend
        self.frequency = 440.0 * (2 ** ((actual_midi - 69) / 12))

    def getPitchBend(self):
        # semitones -8191 to 8192, where 0 means no bend
        return self.pitch_bend * (8191 / 2)

    def to_dict(self):
        # print(self)
        return {
            "name": self.pitch_midi,
            "midi": self.pitch,
            "start_time": self.start_time,
            "duration": self.duration,
            "velocity": self.dynamic
        }

    def __str__(self):
        return f"Pitch: {self.pitch_midi}, Duration: {self.duration}, Pan: {self.pan}, Length: {self.length}"

    def _to_phrase(self):
        from .phrase import Phrase
        phrase = Phrase()
        phrase.addNote(self)
        return phrase

    def _to_midi(self):
        return self._to_phrase()._to_midi()
