"""
ch.aplu.util.Waveform ported from Java to Python.
"""

import math
from abc import ABC, abstractmethod


class Waveform(ABC):
    """
    Interface to define the signature of the function to play.
    """
    
    @abstractmethod
    def f(self, t: float, freq: float) -> float:
        """
        Signature of the function to play
        :param t: the time in seconds
        :param freq: the frequency in Hertz
        :return: the function return value
        """
        return 0.0


class SineWave(Waveform):
    """
    Implements a waveform (sine).
    """
    
    def f(self, t, freq):
        """
        Declares a sine wave of given frequency: f = sin(omega*t).
        :param t: the time argument
        :param freq: the frequency argument (omega = 2 * PI * freq)
        :return: the function return value
        """
        return math.sin(2 * math.pi * freq * t)
    
    def __str__(self):
        """
        Returns class information.
        :return: information
        """
        return "SineWave"


class SquareWave(Waveform):
    """
    Implements a waveform (square).
    """
    
    def f(self, t, freq):
        """
        Declares a square wave of given frequency with amplitude 1.
        :param t: the time argument
        :param freq: the frequency argument
        :return: the function return value
        """
        return self._square(2 * math.pi * freq * t)
    
    def _square(self, x):
        x = math.remainder(x, 2 * math.pi)
        return 1.0 if x > 0 else -1.0
    
    def __str__(self):
        """
        Returns class information.
        :return: information
        """
        return "SquareWave"


class SawtoothWave(Waveform):
    """
    Implements a waveform (sawtooth).
    """
    
    def f(self, t, freq):
        """
        Declares a sawtooth wave of given frequency with amplitude 1.
        :param t: the time argument
        :param freq: the frequency argument
        :return: the function return value
        """
        return self._sawtooth(2 * math.pi * freq * t)
    
    def _sawtooth(self, x):
        return 1 / math.pi * math.remainder(x, 2 * math.pi)
    
    def __str__(self):
        """
        Returns class information.
        :return: information
        """
        return "SawtoothWave"


class TriangleWave(Waveform):
    """
    Implements a waveform (triangle).
    """
    
    def f(self, t, freq):
        """
        Declares a triangle wave of given frequency with amplitude 1.
        :param t: the time argument
        :param freq: the frequency argument
        :return: the function return value
        """
        return 2 * abs(self._sawtooth(2 * math.pi * freq * t + math.pi / 2)) - 1.0
    
    def _sawtooth(self, x):
        return 1 / math.pi * math.remainder(x, 2 * math.pi)
    
    def __str__(self):
        """
        Returns class information.
        :return: information
        """
        return "TriangleWave"


class ChirpWave(Waveform):
    """
    Implements a waveform (chirp).
    """
    
    def f(self, t, freq):
        """
        Declares a chirp wave of given start frequency.
        A chirp is a sine function with ascending frequency:
        fasc = (endFreq - startFreq) / upTime
        :param t: the time argument
        :param freq: the start frequency
        :return: the function return value
        """
        upTime = 3
        endFreq = 10 * freq
        fasc = (endFreq - freq) / upTime * t + freq
        return math.sin(2 * math.pi * fasc * t)
    
    def __str__(self):
        """
        Returns class information.
        :return: information
        """
        return "ChirpWave"