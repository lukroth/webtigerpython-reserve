import math
import os
from inspect import isfunction

from .audioformats import AudioFormat, AudioFormats
from .soundplayer import SoundPlayer
from .soundplayerlistener import SoundPlayerListener
from .waveform import (ChirpWave, SawtoothWave, SineWave, SquareWave,
                       TriangleWave)
from TigerPython.errors import NotImplementedError

player = None

def isPlayerValid():
   if player == None:
     raise Exception("Use \"openSoundPlayer()\" before calling SoundPlayer methods.")

def isRecorderValid():
    raise NotImplementedError()

def do(fun, args):
   y = None
   if len(args) == 0:
      y = fun()
   elif len(args) == 1:
      y = fun(args[0])
   elif len(args) == 2:
      y = fun(args[0], args[1])
   elif len(args) == 3:
      y = fun(args[0], args[1], args[2])
   elif len(args) == 4:
      y = fun(args[0], args[1], args[2], args[3])
   elif len(args) == 5:
      y = fun(args[0], args[1], args[2], args[3], args[4])
   elif len(args) == 6:
      y = fun(args[0], args[1], args[2], args[3], args[4], args[5])
   else:
      raise ValueError("Illegal number of arguments")
   if y != None:
      return y

def openSoundPlayer(*args):
   global player
   if player != None:
      player.stop()

   if len(args) == 1:
      if args[0] == None:
         return
      player = SoundPlayer(args[0])

   elif len(args) == 2:
      if args[0] == None:
         return
      if isfunction(args[1]):
         player = SoundPlayer(args[0], notifySoundPlayerStateChange = args[1])
      else:
         player = SoundPlayer(args[0], args[1])

   elif len(args) == 3:
      if args[0] == None:
         return
      player = SoundPlayer(args[0], args[1], notifySoundPlayerStateChange = args[2])

   else:
      raise ValueError("Illegal number of arguments")
   return player

def openMonoPlayer(*args):
   global player
   if player != None:
      player.stop()

   if len(args) == 2:
      if args[0] == None:
         return
      player = SoundPlayer(args[0], makeAudioFormatMono(args[1]))

   elif len(args) == 3:
      if args[0] == None:
         return
      player = SoundPlayer(args[0], makeAudioFormatMono(args[1]), notifySoundPlayerStateChange = args[2])

   else:
      raise ValueError("Illegal number of arguments")
   return player

def openStereoPlayer(*args):
   global player
   if player != None:
      player.stop()

   if len(args) == 2:
      if args[0] == None:
         return
      player = SoundPlayer(args[0], makeAudioFormatStereo(args[1]))

   elif len(args) == 3:
      if args[0] == None:
         return
      player = SoundPlayer(args[0], makeAudioFormatStereo(args[1]), notifySoundPlayerStateChange = args[2])

   else:
      raise ValueError("Illegal number of arguments")
   return player


def openSoundPlayerMP3(*args):
   __importMP3Libraries()
   global player
   if player != None:
      player.stop()

   if len(args) == 1:
      if args[0] == None:
         return
      player = SoundPlayerExt(args[0])

   elif len(args) == 2:
      if args[0] == None:
         return
      if isfunction(args[1]):
         player = SoundPlayerExt(args[0], notifySoundPlayerStateChange = args[1])
      else:
         player = SoundPlayerExt(args[0], args[1])

   elif len(args) == 3:
      if args[0] == None:
         return
      player = SoundPlayerExt(args[0], args[1], notifySoundPlayerStateChange = args[2])

   else:
      raise ValueError("Illegal number of arguments")
   return player

def openMonoPlayerMP3(*args):
   __importMP3Libraries()
   global player
   if player != None:
      player.stop()

   if len(args) == 2:
      if args[0] == None:
         return
      player = SoundPlayerExt(args[0], makeAudioFormatMono(args[1]))

   elif len(args) == 3:
      if args[0] == None:
         return
      player = SoundPlayerExt(args[0], makeAudioFormatMono(args[1]), notifySoundPlayerStateChange = args[2])

   else:
      raise ValueError("Illegal number of arguments")
   return player

def openStereoPlayerMP3(*args):
   __importMP3Libraries()
   global player
   if player != None:
      player.stop()

   if len(args) == 2:
      if args[0] == None:
         return
      player = SoundPlayerExt(args[0], makeAudioFormatStereo(args[1]))

   elif len(args) == 3:
      if args[0] == None:
         return
      player = SoundPlayerExt(args[0], makeAudioFormatStereo(args[1]), notifySoundPlayerStateChange = args[2])

   else:
      raise ValueError("Illegal number of arguments")
   return player

def addSoundConverter(soundConverter):
   isPlayerValid()
   player.addSoundConverter(soundConverter)

def addSoundPlayerListener(listener):
   isPlayerValid()
   player.addSoundPlayerListener(listener)

def advanceFrames(nbFrames):
   isPlayerValid()
   player.advanceFrames(nbFrames)

def advanceTime(time):
   isPlayerValid()
   player.advanceTime(time)

def blockingPlay():
   isPlayerValid()
   player.blockingPlay()

def delay(time):
   SoundPlayer.delay(time)

def getAudioFormat():
   isPlayerValid()
   return player.getFormat()

def getAvailableMixers():
   return SoundPlayer.getAvailableMixers()

def getCurrentPos():
   isPlayerValid()
   return player.getCurrentPos()

def getCurrentTime():
   isPlayerValid()
   return player.getCurrentTime()

def getFrameRate():
   isPlayerValid()
   return player.getFrameRate()

def getFrameSize():
   isPlayerValid()
   return player.getFrameSize()

def getMixerIndex():
   isPlayerValid()
   player.getMixerIndex()

def getWavMono(filename):
   abspath = os.path.abspath(filename)
   samples = SoundPlayer.getWavMono(abspath)
   if samples == None:
      raise Exception("Wav file not found or audio format not supported")
   return samples

def getWavStereo(filename):
   abspath = os.path.abspath(filename)
   samples = SoundPlayer.getWavStereo(abspath)
   if samples == None:
      raise Exception("Wav file not found or audio format not supported")
   return samples

def getWavInfo(filename):
   abspath = os.path.abspath(filename)
   return SoundPlayer.getWavInfo(abspath)

def getVolume():
   isPlayerValid()
   return player.getVolume()

def isPlaying():
   isPlayerValid()
   return player.isPlaying()

def mute(isMuting):
   isPlayerValid()
   player.mute(isMuting)

def pause():
   isPlayerValid()
   player.pause()

def play():
   isPlayerValid()
   player.play()

def playLoop():
   isPlayerValid()
   player.playLoop()

def replay():
   isPlayerValid()
   player.replay()

def rewindFrames(nbFrames):
   isPlayerValid()
   player.rewindFrames(nbFrames)

def rewindTime(time):
   isPlayerValid()
   player.rewindTime(time)

def setVolume(value):
   isPlayerValid()
   player.setVolume(value)

def stop():
   isPlayerValid()
   player.stop()

def URLfromJAR(audioPath):
   return SoundPlayer.URLfromJAR(audioPath)

def makeAudioFormatMono(sampleRate):
   return AudioFormat(sampleRate, 16, 1, True, False)

def makeAudioFormatStereo(sampleRate):
   return AudioFormat(sampleRate, 16, 2, True, False)

# ------------------ FFT --------------------------

async def fft(samples, n):
    """
    Performs FFT on samples and returns normalized magnitude spectrum.
    
    Args:
        samples: Input signal samples
        n: Number of samples
    
    Returns:
        List of normalized magnitudes
    """
    # check if numpy is available, install with micropip if not
    try:
        import numpy as np
    except ImportError:
        import micropip
        await micropip.install('numpy')
        import numpy as np
    # Prepare input array
    a = np.zeros(n, dtype=float)
    a[:n] = samples[:n]
    
    # Perform FFT
    fft_result = np.fft.fft(a)
    
    # Compute magnitudes for first half (due to symmetry)
    m = n // 2
    u = [0.0] * m
    for i in range(m):
        u[i] = math.sqrt(fft_result[i].real ** 2 + fft_result[i].imag ** 2)
    
    # Normalize
    z = max(u) if u else 1.0
    if z > 0:
        for i in range(m):
            u[i] = u[i] / z
    
    return u

async def fft_db(samples, n):
    """
    Performs FFT on samples and returns magnitude spectrum in decibels.
    
    Args:
        samples: Input signal samples
        n: Number of samples
    
    Returns:
        List of magnitudes in dB
    """
    # check if numpy is available, install with micropip if not
    try:
        import numpy as np
    except ImportError:
        import micropip
        await micropip.install('numpy')
        import numpy as np
        
    # Prepare input array
    a = np.zeros(n, dtype=float)
    a[:n] = samples[:n]
    
    # Perform FFT
    fft_result = np.fft.fft(a)
    
    # Compute magnitudes for first half (due to symmetry)
    m = n // 2
    u = [0.0] * m
    for i in range(m):
        u[i] = math.sqrt(fft_result[i].real ** 2 + fft_result[i].imag ** 2)
    
    # Normalize and convert to dB
    z = max(u) if u else 1.0
    if z > 0:
        for i in range(m):
            # Avoid log10(0) by using max with small value
            u[i] = 20 * math.log10(max(u[i] / z, 1e-10))
    
    return u


def fft_filter(ydata, cutoff, isLowpass):
    """
    Applies FFT-based lowpass or highpass filter to data in-place.
    
    Args:
        ydata: Input/output signal samples (modified in-place)
        cutoff: Cutoff frequency index (0 to len(ydata)//2)
        isLowpass: True for lowpass filter, False for highpass filter
    """
    n = len(ydata)
    
    # Clamp cutoff to valid range
    if cutoff < 0:
        cutoff = 0
    if cutoff > n // 2:
        cutoff = n // 2
    
    # Prepare input array
    a = np.array(ydata, dtype=float)
    
    # FFT transform
    fft_result = np.fft.fft(a)
    
    # Apply filter in frequency domain
    if isLowpass:
        # Remove higher frequencies
        fft_result[cutoff:n-cutoff+1] = 0
    else:
        # Remove lower frequencies
        fft_result[0:cutoff] = 0
        fft_result[n-cutoff+1:n] = 0
    
    # Inverse FFT transform
    filtered = np.fft.ifft(fft_result).real
    
    # Write back to input array (in-place modification)
    for i in range(n):
        ydata[i] = filtered[i]

def toAequidistant(xrawdata, yrawdata, deltax):
    xdata = []
    ydata = []
    i = 0
    k = 0
    size = len(xrawdata) - 1
    while k < size:
        x = xrawdata[0] + deltax * i
        while k < size and not (xrawdata[k] <= x and x < xrawdata[k + 1]):
            k += 1
        if k < size:
            x1 = xrawdata[k]
            y1 = yrawdata[k]
            x2 = xrawdata[k + 1]
            y2 = yrawdata[k + 1]
            a = (y2 - y1) / (x2 - x1)
            b = y1 - a * x1
            y = a * x + b
            xdata.append(x)
            ydata.append(y)
        i += 1
    return xdata, ydata

def sine(A, f0, t):
   return int(A * SineWave().f(t, f0))       

def square(A, f0, t):
   return int(A * SquareWave().f(t, f0))       

def sawtooth(A, f0, t):
   return int(A * SawtoothWave().f(t, f0))

def triangle(A, f0, t):
   return int(A * TriangleWave().f(t, f0))      

def chirp(A, f0, t):
   return int(A * ChirpWave().f(t, f0))       


def __importMP3Libraries():
   #importJar(getTigerJythonPath("lib") + "tritonus_share.jar")
   #importJar(getTigerJythonPath("lib") + "jl1.0.1.jar")
   #importJar(getTigerJythonPath("lib") + "mp3spi1.9.4.jar")
   pass