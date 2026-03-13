"""
ch.aplu.util.SoundPlayerListener ported from Java to Python.
"""

from abc import ABC, abstractmethod


class SoundPlayerListener(ABC):
    """
    The listener interface for receiving StreamingPlayer notification.
    The class that is interested in getting the notification either implements this interface
    and registers it with addPlayerListener().
    """
    
    @abstractmethod
    def notifySoundPlayerStateChange(self, reason, mixerIndex):
        """
        Invoked when the player stops playing.
        The reason may be:
        0: playing from start
        1: resume playing after pause
        2: pausing
        3: stopping
        4: end of sound resource
        
        mixerIndex is the index of the mixer (sound device). If only the default
        sound device is used, it may be ignored.
        
        :param reason: int - the reason for the state change
        :param mixerIndex: int - the index of the mixer (sound device)
        """
        pass