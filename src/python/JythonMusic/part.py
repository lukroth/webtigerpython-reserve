from runner.runner import defaultrunner
from . import constants
import copy
from .note import Note
from .phrase import Phrase
from .registry import _channel_parts_registry
from TigerPython.errors import NotImplementedError


class Part:

    # MIDI channel 9 exclusively used for percussion
    # default values
    DEFAULT_TITLE = "untitled_part"
    DEFAULT_INSTRUMENT = 0
    DEFAULT_CHANNEL = 0
    DEFAULT_TEMPO = 60  # bpm
    DEFAULT_VOLUME = 63
    DEFAULT_PAN = 0.5
    DEFAULT_DYNAMIC = 63
    DEFAULT_START_TIME = 0.0

    def __init__(self, *args):

        self.phrases = []  # store phrases as tuples of phrases & their respective start_times
        self.title = self.DEFAULT_TITLE
        self.instrument = self.DEFAULT_INSTRUMENT
        self.channel = self.DEFAULT_CHANNEL
        self.tempo = self.DEFAULT_TEMPO
        self.volume = self.DEFAULT_VOLUME
        self.pan = self.DEFAULT_PAN
        self.dynamic = self.DEFAULT_DYNAMIC
        self.start_time = self.DEFAULT_START_TIME
        self.end_time = self.DEFAULT_START_TIME  # is same at start

        _channel_parts_registry.setdefault(self.channel, []).append(self)

        """
        need to distinguish based on no. of args. possibilities:
        Part()
        Part(instrument)
        Part(phrase)
        Part(instrument, channel)
        Part(title, instrument, channel)
        """

        # checking no. and type of args
        # helper to resolve an instrument (int or named constant)
        def _resolve_prog(x):
            if isinstance(x, str):
                try:
                    return constants.INSTRUMENT_MAP[x]
                except KeyError:
                    raise ValueError(f"unknown instrument name {x}")
            return int(x)

        # dispatch based on arg-count:
        if len(args) == 1:
            a = args[0]
            if isinstance(a, Phrase):
                self.addPhrase(a)
            else:
                # assume instrument only
                self.instrument = _resolve_prog(a)

        elif len(args) == 2:
            a0, a1 = args
            # title + instrument
            if isinstance(a0, str) and not isinstance(a1, (Phrase,)):
                self.title = a0
                self.instrument = _resolve_prog(a1)
            # instrument + channel
            elif not isinstance(a0, str) and not isinstance(a0, Phrase) and isinstance(a1, (int, float)):
                self.instrument = _resolve_prog(a0)
                self.channel = int(a1)
            else:
                raise ValueError(f"bad two‐arg to Part(): {args}")

        elif len(args) == 3:
            a0, a1, a2 = args
            if isinstance(a0, str) and not isinstance(a1, (Phrase,)) and isinstance(a2, (int, float)):
                self.title = a0
                self.instrument = _resolve_prog(a1)
                self.channel = int(a2)
            else:
                raise ValueError(f"bad three‐arg to Part(): {args}")

        elif len(args) > 3:
            raise ValueError(f"too many args for Part(): {args}")

        # sanity checks
        if not (0 <= self.instrument <= 127):
            raise ValueError(f"instrument out of range: {self.instrument}")
        if not (0 <= self.channel <= 15):
            raise ValueError(f"channel out of range: {self.channel}")

    # -- part functions ------------------

    def addPhrase(self, phrase):
        # if phrase has no instrument/tempo, inherit from part (per spec)
        if getattr(phrase, 'instrument', None) is None:
            phrase.setInstrument(self.instrument)
        if getattr(phrase, 'tempo', None) is None:
            phrase.setTempo(self.tempo)

        curr_end_time = self.getEndTime()

        # if phrase has no start time, chain it consecutively
        if not phrase.has_start_time:
            phrase.setStartTime(curr_end_time)

        phrase_start_time = phrase.getStartTime()
        if isinstance(phrase_start_time, list):
            phrase_start_time = min(
                note.getStartTime() if hasattr(note, 'getStartTime') else note.start_time
                for note in phrase_start_time
            )
        elif isinstance(phrase_start_time, Note):
            phrase_start_time = phrase_start_time.getStartTime() if hasattr(
                phrase_start_time, 'getStartTime') else phrase_start_time.start_time

        phrase_end_time = phrase.getEndTime()
        if isinstance(phrase_end_time, list):
            phrase_end_time = max(
                note.getEndTime() if hasattr(note, 'getEndTime') else note.start_time + note.duration
                for note in phrase_end_time
            )

        self.phrases.append((phrase_start_time, phrase))

        if phrase_end_time > self.end_time:
            self.end_time = phrase_end_time

        self.phrases.sort(key=lambda x: x[0])

    def addPhraseList(self, input_phrase_list):
        for phrase in input_phrase_list:
            self.addPhrase(phrase)

    def copy(self):
        return copy.deepcopy(self)

    def empty(self):
        self.phrases = []

    def getChannel(self):
        return self.channel

    def getEndTime(self):
        return self.end_time

    def getInstrument(self):
        return self.instrument

    def getPhraseList(self):
        # phrase list is tuple of phrases and their start_times
        return [phr for _, phr in self.phrases]

    def getSize(self):
        return len(self.phrases)

    def getTempo(self):
        return self.tempo

    def getTitle(self):
        return self.title

    def getVolume(self):
        return self.volume

    def setChannel(self, channel):
        if channel < 0 or channel > 15:
            raise ValueError("provided channel is invalid")
        self.channel = channel

    def setInstrument(self, instrument):
        # convert named instrument to its GM number
        if isinstance(instrument, str):
            try:
                if instrument in constants.DRUM_MAP:
                    raise NotImplementedError()

                program = constants.INSTRUMENT_MAP[instrument]
            except KeyError:
                raise ValueError(f"unknown instrument name: {instrument}")
        else:
            program = int(instrument)

        if not (0 <= program <= 127):
            raise ValueError(f"instrument out of range: {program}")

        self.instrument = program
        # defaultrunner.callback("music", data=['setInstrument', program, self.channel])

    def setPan(self, pan):
        if isinstance(pan, str):
            pan_val = constants.PAN_MAP[pan]
        else:
            pan_val = pan
        if (pan_val < 0.0 or pan_val > 1.0):
            raise ValueError("provided pan is invalid")
        self.pan = pan_val
        for _, phrase in self.phrases:
            # set it via note's setter
            for note in phrase.notes:
                note.setPan(pan_val)

    def setTempo(self, tempo):
        if (tempo < 0):
            raise ValueError("provided tempo is invalid")
        self.tempo = tempo

    def setTitle(self, title):
        self.title = title

    def setDynamic(self, dynamic):
        if isinstance(dynamic, str):
            dynamic_val = constants.DYNAMIC_MAP[dynamic]
        else:
            dynamic_val = dynamic
        if (dynamic_val < 0 or dynamic_val > 127):
            raise ValueError("provided dynamic is invalid")
        self.dynamic = dynamic_val
        for _, phrase in self.phrases:
            phrase.setDynamic(dynamic_val)

    def to_dict(self):
        out_phrases = []
        for pair in self.phrases:
            ph = pair[1]
            out_phrases.append(ph.to_dict())
        return {
            "instrument": self.instrument,
            "name": self.title,
            "phrases": out_phrases
        }

    # output

    def __str__(self):
        # return f"Pitch list: {self.pitch_list}, Duration list: {self.duration_list}, Start time: {self.start_time}, Dynamic list : {self.dynamic_list}, Pan list: {self.pan_list}, Length list: {self.length_list}, Instrument: {self.instrument}"

        return (f"Phrase list: {self.phrases}, "
                f"Title: {self.title}, "
                f"Channel: {self.channel}, "
                f"Tempo: {self.tempo}, "
                f"Start time: {self.start_time}, "
                f"End time: {self.end_time}, "
                f"Dynamic: {self.dynamic}, "
                f"Volume: {self.volume}, "
                f"Pan: {self.pan}, "
                f"Instrument: {self.instrument}")

    def _to_score(self):
        from .score import Score
        score = Score(self)
        score.setTempo(self.tempo)
        score.setTitle(self.title)
        return score

    def _to_midi(self):
        return self._to_score()._to_midi()
