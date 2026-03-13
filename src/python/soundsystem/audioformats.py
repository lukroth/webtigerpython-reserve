"""
ch.aplu.util.AudioFormats ported from Java to Python.
"""


class AudioFormat:
    """
    Mock implementation of javax.sound.sampled.AudioFormat
    """
    def __init__(self, sampleRate, sampleSizeInBits, channels, signed, bigEndian):
        """
        Initialize an AudioFormat.
        
        Args:
            sampleRate: Sample rate in Hz (e.g., 44100.0)
            sampleSizeInBits: Sample size in bits (e.g., 8, 16)
            channels: Number of channels (1=mono, 2=stereo)
            signed: True if signed samples, False if unsigned
            bigEndian: True if big endian, False if little endian
        """
        self.sampleRate = sampleRate
        self.sampleSizeInBits = sampleSizeInBits
        self.channels = channels
        self.signed = signed
        self.bigEndian = bigEndian
    
    def getSampleRate(self):
        return self.sampleRate
    
    def getSampleSizeInBits(self):
        return self.sampleSizeInBits
    
    def getChannels(self):
        return self.channels
    
    def isSigned(self):
        return self.signed
    
    def isBigEndian(self):
        return self.bigEndian
    
    def getFrameSize(self):
        return (self.sampleSizeInBits // 8) * self.channels
    
    def getFrameRate(self):
        return self.sampleRate
    
    def __repr__(self):
        return (f"AudioFormat(sampleRate={self.sampleRate}, "
                f"sampleSizeInBits={self.sampleSizeInBits}, "
                f"channels={self.channels}, "
                f"signed={self.signed}, "
                f"bigEndian={self.bigEndian})")


class AudioFormats:
    """
    Class to provide simple AudioFormats.
    """
    
    # PCM signed, 16 bit, stereo, 44100 kHz, small endian
    dvd_stereo = None
    
    # PCM signed, 16 bit, mono, 44100 kHz, small endian
    dvd_mono = None
    
    # PCM unsigned, 8 bit, stereo, 22050 kHz, small endian
    fm_stereo = None
    
    # PCM unsigned, 8 bit, mono, 22050 kHz, small endian
    fm_mono = None
    
    def __init__(self):
        # No instance allowed
        raise RuntimeError("AudioFormats cannot be instantiated")
    
    @staticmethod
    def _dvd_stereo():
        # 8000,11025,16000,22050,44100
        sampleRate = 44100.0
        # 8,16
        sampleSizeInBits = 16
        # 1,2
        channels = 2
        # true,false
        signed = True
        # true,false
        bigEndian = False
        return AudioFormat(sampleRate, sampleSizeInBits,
                          channels, signed, bigEndian)
    
    @staticmethod
    def _dvd_mono():
        # 8000,11025,16000,22050,44100
        sampleRate = 44100.0
        # 8,16
        sampleSizeInBits = 16
        # 1,2
        channels = 1
        # true,false
        signed = True
        # true,false
        bigEndian = False
        return AudioFormat(sampleRate, sampleSizeInBits,
                          channels, signed, bigEndian)
    
    @staticmethod
    def _fm_stereo():
        # 8000,11025,16000,22050,44100
        sampleRate = 22050.0
        # 8,16
        sampleSizeInBits = 8
        # 1,2
        channels = 2
        # true,false
        signed = False
        # true,false
        bigEndian = False
        return AudioFormat(sampleRate, sampleSizeInBits,
                          channels, signed, bigEndian)
    
    @staticmethod
    def _fm_mono():
        # 8000,11025,16000,22050,44100
        sampleRate = 22050.0
        # 8,16
        sampleSizeInBits = 8
        # 1,2
        channels = 1
        # true,false
        signed = False
        # true,false
        bigEndian = False
        return AudioFormat(sampleRate, sampleSizeInBits,
                          channels, signed, bigEndian)


# Initialize class variables
AudioFormats.dvd_stereo = AudioFormats._dvd_stereo()
AudioFormats.dvd_mono = AudioFormats._dvd_mono()
AudioFormats.fm_stereo = AudioFormats._fm_stereo()
AudioFormats.fm_mono = AudioFormats._fm_mono()