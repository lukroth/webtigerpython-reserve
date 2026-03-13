# class for external MIDI device recording

from mido import *
from io import BytesIO
from TigerPython.errors import NotImplementedError


from runner import defaultrunner

import copy


class MidiIn:

    def __init__(self, device=None):
        defaultrunner.callback('music', data=['initMidi', []])
        return

    def startMIDIrecording(self):
        return defaultrunner.callback('music', data=['startMidi', []])

    def endMIDIrecording(self):
        return defaultrunner.callback('music', data=['endmidi', []])

    def onNoteOn(self):
        raise NotImplementedError()

    def onNoteOff(self):
        raise NotImplementedError()

    def onSetInstrument(self):
        raise NotImplementedError()

    def onInput(self):
        raise NotImplementedError()

    def showMessages(self):
        raise NotImplementedError()

    def hideMessages(self):
        raise NotImplementedError()
