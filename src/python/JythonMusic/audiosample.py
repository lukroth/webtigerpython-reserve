from runner.runner import defaultrunner
import os


class AudioSample:
    def __init__(self, filename, actual_pitch=68, volume=127, voices=16):

        basename = os.path.basename(filename)
        key = defaultrunner.callback(
            'music', data=['createAudioSample', basename, actual_pitch, volume, voices])

        self.sample_id = key
        self.audioUrl = key

    def play(self, start=0, size=-1, voice=0):
        return defaultrunner.callback('music', data=['playAudioSample', self.sample_id, start, size, voice])

    def loop(self, times=-1, start=0, size=-1, voice=0):
        return defaultrunner.callback('music', data=['loopAudioSample', self.sample_id, times, start, size, voice])

    def stop(self, voice=0):
        return defaultrunner.callback('music', data=['stopAudioSample', self.sample_id, voice])

    def pause(self, voice=0):
        return defaultrunner.callback('music', data=['pauseAudioSample', self.sample_id, voice])

    def resume(self, voice=0):
        return defaultrunner.callback('music', data=['resumeAudioSample', self.sample_id, voice])

    def isPlaying(self, voice=0):
        return defaultrunner.callback('music', data=['isPlayingAudioSample', self.sample_id, voice])

    def setPitch(self, pitch, voice=0):
        return defaultrunner.callback('music', data=['setPitchAudioSample', self.sample_id, pitch, voice])

    def getPitch(self, voice=0):
        return defaultrunner.callback('music', data=['getPitchAudioSample', self.sample_id, voice])

    def setFrequency(self, freq, voice=0):
        return defaultrunner.callback('music', data=['setFrequencyAudioSample', self.sample_id, freq, voice])

    def getFrequency(self, voice=0):
        return defaultrunner.callback('music', data=['getFrequencyAudioSample', self.sample_id, voice])

    def setVolume(self, volume, delay=2, voice=0):
        # return defaultrunner.callback('music', data=['setVolume', self.sample_id, volume, delay, voice])
        return defaultrunner.callback('music', data=['setVolumeAudioSample', volume, self.sample_id])

    def getVolume(self, voice=0):
        return defaultrunner.callback('music', data=['getVolumeAudioSample', self.sample_id])

    def setPanning(self, panning, voice=0):
        return defaultrunner.callback('music', data=['setPanningAudioSample', self.sample_id, panning, voice])

    def getPanning(self, voice=0):
        return defaultrunner.callback('music', data=['getPanningAudioSample', self.sample_id, voice])

    def getFrameRate(self):
        return defaultrunner.callback('music', data=['getFrameRateAudioSample', self.sample_id])

    def _ensure_loaded(self):
        pass
