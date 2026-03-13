from runner.runner import defaultrunner
import time
from TigerPython.errors import NotImplementedError


class Metronome:
    def __init__(self, tempo=None, time_signature=None):
        if tempo is not None:
            self.setTempo(tempo)
        else:
            self.setTempo(60)
        if time_signature is not None:
            self.setTimeSignature(time_signature)
        else:
            self.setTimeSignature([4, 4])        # default
        self.ticking = False
        self.show_ticks = False

    def getTempo(self):
        return self.tempo

    def setTempo(self, tempo: int):
        self.tempo = tempo
        return defaultrunner.callback("music", data=["setMetronomeBPM", tempo])

    def setTimeSignature(self, ts: list):
        self.time_signature = ts
        return defaultrunner.callback("music", data=["setTimeSignature", ts])

    def getTimeSignature(self):
        raise NotImplementedError()

    def start(self):
        self.ticking = True
        return defaultrunner.callback("music", data=["startMetronome"])

    def stop(self):
        self.ticking = False
        return defaultrunner.callback("music", data=["stopMetronome"])

    def soundOn(self, pitch: str = "C4", volume: int = 127, channel: int = 9):
        return defaultrunner.callback("music", data=["soundOnMetronome", {"pitch": pitch, "volume": volume, "channel": channel}])

    def soundOff(self):
        return defaultrunner.callback("music", data=["soundOffMetronome"])

    def show(self):
        self.show_ticks = True
        return defaultrunner.callback("music", data=["setShowTicks", True])

    def hide(self):
        self.show_ticks = False
        return defaultrunner.callback("music", data=["setShowTicks", False])

    def add(self, function_name: str, parameters: list, beatToStart: int, repeatFlag: bool):
        return defaultrunner.callback("music", data=["addScheduledFunction", function_name, parameters, beatToStart, repeatFlag])

    def remove(self, function_name: str):
        return defaultrunner.callback("music", data=["removeScheduledFunction", function_name])

    def removeAll(self):
        return defaultrunner.callback("music", data=["removeAllScheduledFunctions"])
