from . import constants
import copy
from .part import Part


class Score:
    # default values
    DEFAULT_TITLE = "untitled_score"
    DEFAULT_TEMPO = 120.0
    DEFAULT_VOLUME = 100
    DEFAULT_DENOMINATOR = 4
    DEFAULT_NUMERATOR = 4
    DEFAULT_PAN = 0.5

    DEFAULT_KEY_SIGNATURE = 0  # C Major/Minor
    DEFAULT_KEY_QUALITY = 0  # Major

    def __init__(self, *args):
        self.parts = []  # list of parts in the score
        self.title = self.DEFAULT_TITLE
        self.tempo = self.DEFAULT_TEMPO
        self.denominator = self.DEFAULT_DENOMINATOR
        self.numerator = self.DEFAULT_NUMERATOR
        self.volume = self.DEFAULT_VOLUME
        self.key_signature = self.DEFAULT_KEY_SIGNATURE
        self.key_quality = self.DEFAULT_KEY_QUALITY
        self.end_time = 0  # at start

        # handle initialization arguments
        if len(args) == 1:
            if isinstance(args[0], str):
                self.title = args[0]
            elif isinstance(args[0], (int, float)):
                self.tempo = args[0]
            elif isinstance(args[0], Part):
                self.addPart(args[0])
        elif len(args) == 2:
            if isinstance(args[0], str) and isinstance(args[1], (int, float)):
                self.title, self.tempo = args

    def addPart(self, part):
        if not isinstance(part, Part):
            raise ValueError("provided part isn't of type part")
            return
        self.parts.append(part)
        part_end_time = part.getEndTime()
        if part_end_time > self.end_time:
            self.end_time = part_end_time

    def addPartList(self, parts_list):
        if not all(isinstance(part, Part) for part in parts_list):
            raise ValueError("parts_list contains non-parts elements")
            return
        for part in parts_list:
            self.addPart(part)

    def copy(self):
        return copy.deepcopy(self)

    def empty(self):
        self.parts = []
        self.end_time = 0

    def getDenominator(self):
        return self.denominator

    def getEndTime(self):
        if not self.parts:
            return 0.0
        return self.end_time

    def getKeyQuality(self):
        return self.key_quality

    def getKeySignature(self):
        return self.key_signature

    def getNumerator(self):
        return self.numerator

    def getPartList(self):
        return list(self.parts)

    def getSize(self):
        return len(self.parts)

    def getTempo(self):
        return self.tempo

    def getTitle(self):
        return self.title

    def getVolume(self):
        return self.volume

    def setDenominator(self, denominator):
        if denominator <= 0:
            raise ValueError("denominator invalid")
            return
        self.denominator = denominator

    def setKeyQuality(self, quality):
        if not (quality == 0 or quality == 1):
            raise ValueError("key quality invalid")
            return
        self.key_quality = quality

    def setKeySignature(self, signature):
        self.key_signature = signature

    def setNumerator(self, numerator):
        if numerator <= 0:
            raise ValueError("numerator invalid")
            return
        self.numerator = numerator

    def setPan(self, pan):
        if isinstance(pan, str):
            pan_val = constants.PAN_MAP[pan]
        else:
            pan_val = pan
        if (pan_val < 0.0 or pan_val > 1.0):
            raise ValueError("provided pan is invalid")
        for part in self.parts:
            part.setPan(pan_val)

    def setTempo(self, tempo):
        if tempo <= 0:
            raise ValueError("tempo needs to be > 0")
            return
        self.tempo = tempo

    def setTimeSignature(self, numerator, denominator):
        self.setNumerator(numerator)
        self.setDenominator(denominator)

    def setTitle(self, title):
        self.title = title

    def to_dict(self):
        return {
            "title": self.title,
            "parts": [part.to_dict() for part in self.parts]
        }

    # string representation

    def __str__(self):
        return (f"score title: {self.title}, "
                f"tempo: {self.tempo}, "
                f"time signature: {self.numerator}/{self.denominator}, "
                f"volume: {self.volume}, "
                f"key: {self.key_signature} ({'major' if self.key_quality == 0 else 'minor'}), "
                f"parts: {len(self.parts)}")

    def _to_midi(self):
        from .midi_helper import scoreToMidi
        return scoreToMidi(self)
