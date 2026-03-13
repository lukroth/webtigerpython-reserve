from runner.runner import defaultrunner
import copy
from .note import Note
from .phrase import Phrase
from .part import Part
from .score import Score
from .envelope import Envelope
from .midi_helper import *
from .registry import _channel_parts_registry, _channel_instrument_overrides
from .constants import *
from TigerPython.errors import NotImplementedError


class Play:

    # ------ Play.audio and Play.midi; Play.code is not implemented --------

    def audio(material, audioSamples, loopFlags=None, envelopes=None):
        n_channels = len(audioSamples)

        # could be multiple loopflags
        if loopFlags is None:
            loopFlags = [False] * n_channels
        elif isinstance(loopFlags, bool):
            loopFlags = [loopFlags] * n_channels
        elif not isinstance(loopFlags, list):
            loopFlags = [bool(loopFlags)] * n_channels

        if envelopes is None:
            envelopes = [None] * n_channels

        # create envelopes for samples that have them
        for i, (envelope, sample) in enumerate(zip(envelopes, audioSamples)):
            if envelope is not None:
                # use sample_id if available, otherwise fall back to audioUrl
                sample_key = getattr(sample, "sample_id",
                                     getattr(sample, "audioUrl", None))
                defaultrunner.callback("music", data=["createEnvelope",
                                                      envelope.attackTimes,
                                                      envelope.attackVolumes,
                                                      envelope.delayTime,
                                                      envelope.sustainVolume,
                                                      envelope.releaseTime,
                                                      sample_key
                                                      ])

        for s in audioSamples:
            s._ensure_loaded()

        # extract note info
        score_dict = Play._material_to_dict(material)

        # print("score dict to send:", score_dict)
        # print("sample IDs:", [getattr(s, "sample_id", getattr(s, "audioUrl", None)) for s in audioSamples])

        notes = []

        # if is single note
        if isinstance(score_dict, dict) and 'midi' in score_dict and 'duration' in score_dict:
            notes = [score_dict]
        # if standard score structure
        elif isinstance(score_dict, dict) and 'parts' in score_dict:
            for part in score_dict['parts']:
                if 'phrases' in part:
                    for phrase in part['phrases']:
                        if 'notes' in phrase:
                            notes.extend(phrase['notes'])
        # if notes array
        elif isinstance(score_dict, dict) and 'notes' in score_dict:
            notes = score_dict['notes']

        # print("extracted notes:", notes)

        # if no notes found
        if not notes:
            try:
                note = score_dict["parts"][0]["phrases"][0]["notes"][0]
                notes = [note]
            except (KeyError, IndexError, TypeError) as e:
                return

        # play each note using the appropriate method based on loop flag
        for note in notes:
            voice_idx = note.get("voice", 0)
            if voice_idx >= len(audioSamples):
                voice_idx = 0  # fallback to 1st sample

            sample = audioSamples[voice_idx]
            sample_key = getattr(sample, "sample_id",
                                 getattr(sample, "audioUrl", None))

            # convert to ms
            start_ms = int(note.get("start_time", 0) * 1000)
            dur_ms = int(note.get("duration", 1.0) * 1000)
            voice = note.get("voice", 0)

            should_loop = loopFlags[voice_idx] if voice_idx < len(
                loopFlags) else False

            # set the loop flag for specific sample before playing
            defaultrunner.callback(
                "music", data=['setLoopFlags', [should_loop]])

            defaultrunner.callback(
                "music", data=["playAudioSample", sample_key, start_ms, dur_ms, voice])

    @staticmethod
    def audioNote(pitch, start, duration, audioSample, velocity=127, panning=-1, loopFlag=False, envelope: Envelope = None):
        audioSample._ensure_loaded()
        sample_key = getattr(audioSample, "sample_id",
                             getattr(audioSample, "audioUrl", None))

        # need to convert pitch (string, int, float) to MIDI int
        if isinstance(pitch, str):
            pitch_upper = pitch.upper()
            if pitch_upper in constants.PITCH_MAP:
                pitch_value = constants.PITCH_MAP[pitch_upper]
            elif pitch_upper == "REST":
                pitch_value = constants.PITCH_MAP["REST"]
            else:
                raise ValueError(f"invalid note name '{pitch}'.")
        elif isinstance(pitch, int):
            # direct MIDI
            pitch_value = pitch
        elif isinstance(pitch, float):
            # treat as Hz; convert to nearest MIDI
            pitch_value = int(round(12 * (math.log2(pitch / 440.0)) + 69))
        else:
            raise ValueError(f"Unsupported pitch type: {pitch}")

        defaultrunner.callback("music", data=["setLoopFlags", [loopFlag]])

        if envelope:
            defaultrunner.callback(
                "music", data=["createEnvelope",
                               envelope.attackTimes,
                               envelope.attackVolumes,
                               envelope.delayTime,
                               envelope.sustainVolume,
                               envelope.releaseTime,
                               sample_key,
                               ]
            )

        # REST means do nothing (optional, up to you)
        if pitch_value == constants.PITCH_MAP["REST"]:
            return None

        # Actually play
        return defaultrunner.callback("music", data=["playAudioSample", sample_key, int(start), int(duration), voice]
                                      )

    @staticmethod
    def audioOn(pitch, audioSample, velocity=127, panning=-1, loopFlag=False, envelope: Envelope = None):
        sid = audioSample.sample_id
        defaultrunner.callback("music", data=["setLoopFlags", [loopFlag]])
        if envelope:
            defaultrunner.callback("music", data=["createEnvelope",
                                                  envelope.attackTimes,
                                                  envelope.attackVolumes,
                                                  envelope.delayTime,
                                                  envelope.sustainVolume,
                                                  envelope.releaseTime,
                                                  sid,
                                                  ])
        return defaultrunner.callback("music", data=["audioOn", pitch, sid, velocity, panning])

    @staticmethod
    def audioOff(pitch, audioSample, envelope: Envelope = None):
        sid = audioSample.sample_id
        return defaultrunner.callback("music", data=["audioOff", pitch, sid])

    @staticmethod
    def allAudioNotesOff():
        return defaultrunner.callback("music", data=["allAudioNotesOff"])

    # ----Play.midi ---------

    @staticmethod
    def midi(material):
        if type(material) in [Score, Phrase, Part, Note]:
            midi_bytes = material._to_midi()
        else:
            raise ValueError("Play.midi() accepts Note, Phrase, Part or Score")
        defaultrunner.callback(
            "music",
            data=["playMidiNoSave", list(midi_bytes)],
        )

    @staticmethod
    def noteOn(pitch, volume=100, channel=0, panning=64):
        return defaultrunner.callback("music", data=["noteOn", pitch, volume, channel, panning],)

    @staticmethod
    def noteOff(pitch, channel=0):
        return defaultrunner.callback("music", data=["noteOff", pitch, channel],)

    @staticmethod
    def note(pitch, start, duration, volume=100, channel=0, panning=64):
        return defaultrunner.callback("music", data=["note", pitch, start, duration, volume, channel, panning],)

    @staticmethod
    def allNotesOff():
        return defaultrunner.callback("music", data=["allNotesOff"])

    @staticmethod
    def frequencyOn(frequency, volume=100, channel=0, panning=64):
        return defaultrunner.callback("music", data=["frequencyOn", frequency, volume, channel, panning],)

    @staticmethod
    def frequencyOff(frequency, channel=0):
        return defaultrunner.callback("music", data=["frequencyOff", frequency, channel],)

    @staticmethod
    def frequency(frequency, start, duration, volume=100, channel=0, panning=64):
        return defaultrunner.callback("music", data=["frequency", frequency, start, duration, volume, channel, panning],)

    @staticmethod
    def allFrequenciesOff():
        return defaultrunner.callback("music", data=["allFrequenciesOff"])

    @staticmethod
    def setInstrument(instrument, channel=0):
        # accept either int or named constant
        if isinstance(instrument, str):
            try:
                if instrument in constants.DRUM_MAP:
                    raise NotImplementedError()
                program = constants.INSTRUMENT_MAP[instrument]
            except KeyError:
                raise ValueError(f"unknown instrument name: {instrument!r}")
        else:
            program = int(instrument)

        # print(f"python: setinstr -> prog={program} ch={channel}")
        defaultrunner.callback(
            "music", data=['setInstrument', program, channel],)
        _channel_instrument_overrides.add(channel)

    @staticmethod
    def getInstrument(channel=0):
        return defaultrunner.callback("music", data=["getInstrument", channel])

    @staticmethod
    def setVolume(volume, channel=0):
        return defaultrunner.callback("music", data=["setVolume", volume, channel],)

    @staticmethod
    def getVolume(channel=0):
        return defaultrunner.callback("music", data=["getVolume", channel])

    @staticmethod
    def setPanning(panning, channel=0):
        return defaultrunner.callback("music", data=["setPanning", panning, channel],)

    @staticmethod
    def getPanning(channel=0):
        return defaultrunner.callback("music", data=["getPanning", channel])

    @staticmethod
    def setPitchBend(bend, channel=0):
        return defaultrunner.callback("music", data=["setPitchBend", bend, channel],)

    @staticmethod
    def getPitchBend(channel=0):
        return defaultrunner.callback("music", data=["getPitchBend", channel])

    def _material_to_dict(material):
        return material.to_dict()

    def code(self):
        raise NotImplementedError()
