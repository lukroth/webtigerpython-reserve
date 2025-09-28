import copy
from runner.runner import defaultrunner


class Envelope:
    # JythonMusic has exact details on what envelope is and its concrete params. but summarized:
    # attackTimes: list of attack durations (in ms) relative to prev
    # attackVolumes: list of target volumess for each attack phase [0.0,1.0]
    # delayTime: time (in ms) after final attack phase until sustain level reached
    # sustainVolume: amplitude level during sustain [0.0,1.0]
    # releaseTime: time (in ms) for sound to decay till silence

    def __init__(self, attackTimes, attackVolumes, delayTime, sustainVolume, releaseTime):
        self.attackTimes = attackTimes
        self.attackVolumes = attackVolumes
        self.delayTime = delayTime
        self.sustainVolume = sustainVolume
        self.releaseTime = releaseTime

    def to_dict(self):
        return {
            "attackTimes":   self.attackTimes,
            "attackVolumes": self.attackVolumes,
            "delayTime":     self.delayTime,
            "sustainVolume": self.sustainVolume,
            "releaseTime":   self.releaseTime,
        }

    def getAttackTimesAndVolumes(self):
        return self.attackTimes, self.attackVolumes

    def setAttackTimesAndVolumes(self, attackTimes, attackVolumes):
        self.attackTimes = attackTimes
        self.attackVolumes = attackVolumes
        return defaultrunner.callback('music', data=['setEnvelopeAttackTimesAndVolumes', attackTimes, attackVolumes])

    def getDelayTime(self):
        return self.delayTime

    def setDelayTime(self, time):
        self.delayTime = time
        return defaultrunner.callback('music', data=['setEnvelopeDelayTime', time])

    def getSustainVolume(self):
        return self.sustainVolume

    def setSustainVolume(self, volume):
        self.sustainVolume = volume
        return defaultrunner.callback('music', data=['setEnvelopeSustainVolume', volume])

    def getReleaseTime(self):
        return self.releaseTime

    def setReleaseTime(self, time):
        self.releaseTime = time
        return defaultrunner.callback('music', data=['setEnvelopeReleaseTime', time])

    def copy(self):
        return copy.deepcopy(self)

    def __str__(self):
        return (f"Envelope(attackTimes={self.attackTimes}, attackVolumes={self.attackVolumes}, "
                f"delayTime={self.delayTime}, sustainVolume={self.sustainVolume}, releaseTime={self.releaseTime})")
