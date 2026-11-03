"""
ch.aplu.util.SoundPlayer ported from Java to Python.
"""

import os
import struct
import sys
import time
from io import BytesIO
from typing import List, Optional, Union
from urllib.parse import urlparse
from urllib.request import urlopen

import pygame
import soundfile as sf

from .audioformats import AudioFormat, AudioFormats
from .soundconverter import SoundConverter
from .soundplayerlistener import SoundPlayerListener


def _resolve_sound_path(path):
    """Finds a sound in the working directory, then in the bundled assets at the filesystem root.

    The system sounds are named like wav/_ping.wav, the bundled files wav/ping.wav.
    """
    head, name = os.path.split(path)
    if not name:
        return None
    names = [name, name[1:]] if name.startswith("_") else [name]
    for candidate_name in names:
        local = os.path.join(head, candidate_name)
        for candidate in (local, "/" + local):
            if os.path.isfile(candidate):
                return candidate
    return None


class SoundPlayer:
    """
    Class for playing sound files using pygame.mixer.
    Sound format supported: WAV, OGG, MP3 (depending on pygame's SDL_mixer build)
    
    Note: This version avoids threading. Call update() regularly in your game loop
    to trigger state change notifications.
    """
    
    def __init__(self, *args):
        """
        Multiple constructor signatures supported:
        - SoundPlayer(url: str, mixerIndex: int)
        - SoundPlayer(url: str)
        - SoundPlayer(audioFile: str, mixerIndex: int)
        - SoundPlayer(audioFile: str)
        - SoundPlayer(resourceObj: object, audioPathname: str, mixerIndex: int)
        - SoundPlayer(resourceObj: object, audioPathname: str)
        - SoundPlayer(data: bytes, audioFormat: AudioFormat, mixerIndex: int)
        - SoundPlayer(data: bytes, audioFormat: AudioFormat)
        """
        self.audioFile: Optional[str] = None
        self.audioFormat: Optional[AudioFormat] = None
        self.audioFormatBase: Optional[AudioFormat] = None
        self.sound: Optional[pygame.mixer.Sound] = None
        self.channel: Optional[pygame.mixer.Channel] = None
        self.volume: float = 1.0
        self.isRunning: bool = False
        self.isPaused: bool = False
        self.isLooping: bool = False
        self.soundPlayerListener = None
        self.forwardStep: int = 0
        self.currentPos: int = 0
        self.isRewindWhilePaused: bool = False
        self.isRewind: bool = False
        self.mixerIndex: int = -1
        self.resourceObj = None
        self.audioPathname: Optional[str] = None
        self.runtimeMessage: str = ""
        self.playbackStartTime: float = 0
        self.pauseTime: float = 0
        self.totalPauseTime: float = 0
        self._wasPlaying: bool = False  # Track previous state for end detection
        self._notifiedEnd: bool = False  # Prevent duplicate end notifications
        
        # Initialize pygame mixer if not already done
        pygame.mixer.init()
        
        # Parse constructor arguments
        self._parseConstructorArgs(args)
        self._initCtor()
    
    def _parseConstructorArgs(self, args):
        """Parse different constructor signatures"""
        if len(args) == 0:
            raise ValueError("SoundPlayer requires at least one argument")
        
        # Check for (url/file, mixerIndex) or (url/file)
        if isinstance(args[0], str):
            if len(args) >= 2 and isinstance(args[1], int):
                # (pathname, mixerIndex)
                self.audioPathname = args[0]
                self.mixerIndex = args[1]
            else:
                # (pathname)
                self.audioPathname = args[0]
                self.mixerIndex = -1
            
            # Check if it's a file or URL
            resolved = _resolve_sound_path(self.audioPathname)
            if resolved is not None:
                self.audioFile = resolved
            # else assume it's a resource to be loaded from JAR (not implemented)
        
        # Check for (resourceObj, pathname, mixerIndex) or (resourceObj, pathname)
        elif len(args) >= 2 and isinstance(args[1], str):
            self.resourceObj = args[0]
            self.audioPathname = args[1]
            if len(args) >= 3 and isinstance(args[2], int):
                self.mixerIndex = args[2]
            else:
                self.mixerIndex = -1
        
        # Check for (bytes, AudioFormat, mixerIndex) or (bytes, AudioFormat)
        elif isinstance(args[0], (bytes, bytearray)):
            data = args[0]
            if len(args) >= 2 and isinstance(args[1], AudioFormat):
                self.audioFormat = args[1]
                if len(args) >= 3 and isinstance(args[2], int):
                    self.mixerIndex = args[2]
                else:
                    self.mixerIndex = -1
                # Create sound from bytes
                try:
                    # Get pygame mixer configuration
                    mixer_info = pygame.mixer.get_init()
                    mixer_freq = mixer_info[0] if mixer_info else 44100
                    mixer_channels = mixer_info[2] if mixer_info else 2
                    source_freq = self.audioFormat.getSampleRate()
                    source_channels = self.audioFormat.getChannels()

                    # Resample if source frequency differs from mixer frequency
                    if source_freq != mixer_freq:
                        data = self._resampleAudio(data, self.audioFormat, mixer_freq)
                        # Update audio format to reflect new sample rate
                        self.audioFormat = AudioFormat(
                            mixer_freq,
                            self.audioFormat.getSampleSizeInBits(),
                            self.audioFormat.getChannels(),
                            self.audioFormat.isSigned(),
                            self.audioFormat.isBigEndian()
                        )

                    # Convert channels if source channels differ from mixer channels
                    if source_channels != mixer_channels:
                        data = self._convertChannels(data, self.audioFormat, mixer_channels)
                        # Update audio format to reflect new channel count
                        self.audioFormat = AudioFormat(
                            self.audioFormat.getSampleRate(),
                            self.audioFormat.getSampleSizeInBits(),
                            mixer_channels,
                            self.audioFormat.isSigned(),
                            self.audioFormat.isBigEndian()
                        )

                    self.sound = pygame.mixer.Sound(buffer=data)
                except:
                    raise RuntimeError("Failed to load sound from byte data")
        
        # Check for (int array, AudioFormat, mixerIndex) or (int array, AudioFormat)
        elif isinstance(args[0], list):
            # Convert int array to bytes
            int_array = args[0]
            if len(args) >= 2 and isinstance(args[1], AudioFormat):
                self.audioFormat = args[1]
                if len(args) >= 3 and isinstance(args[2], int):
                    self.mixerIndex = args[2]
                else:
                    self.mixerIndex = -1
                
                # Convert integer array to raw audio bytes
                raw_data = self._convertIntArrayToBytes(int_array, self.audioFormat)
                if raw_data is None:
                    raise ValueError("Failed to convert integer array to audio data")

                # Create sound from bytes
                try:
                    # Get pygame mixer configuration
                    mixer_info = pygame.mixer.get_init()
                    mixer_freq = mixer_info[0] if mixer_info else 44100
                    mixer_channels = mixer_info[2] if mixer_info else 2
                    source_freq = self.audioFormat.getSampleRate()
                    source_channels = self.audioFormat.getChannels()

                    # Resample if source frequency differs from mixer frequency
                    if source_freq != mixer_freq:
                        raw_data = self._resampleAudio(raw_data, self.audioFormat, mixer_freq)
                        # Update audio format to reflect new sample rate
                        self.audioFormat = AudioFormat(
                            mixer_freq,
                            self.audioFormat.getSampleSizeInBits(),
                            self.audioFormat.getChannels(),
                            self.audioFormat.isSigned(),
                            self.audioFormat.isBigEndian()
                        )

                    # Convert channels if source channels differ from mixer channels
                    if source_channels != mixer_channels:
                        raw_data = self._convertChannels(raw_data, self.audioFormat, mixer_channels)
                        # Update audio format to reflect new channel count
                        self.audioFormat = AudioFormat(
                            self.audioFormat.getSampleRate(),
                            self.audioFormat.getSampleSizeInBits(),
                            mixer_channels,
                            self.audioFormat.isSigned(),
                            self.audioFormat.isBigEndian()
                        )

                    self.sound = pygame.mixer.Sound(buffer=raw_data)
                except Exception as e:
                    raise RuntimeError(f"Failed to load sound from integer array: {e}")
                
            else:
                raise ValueError("Invalid constructor arguments for SoundPlayer")
            
    def _convertIntArrayToBytes(self, int_array: List[int], audio_format) -> Optional[bytes]:
        """
        Convert an integer array to raw audio bytes based on the AudioFormat.
        Integer values should be in range -32768 to 32767.
        """
        sample_size = audio_format.getSampleSizeInBits()
        channels = audio_format.getChannels()
        is_big_endian = audio_format.isBigEndian()
        
        # Determine byte order prefix
        endian_prefix = '>' if is_big_endian else '<'
        
        try:
            if sample_size == 8:
                # 8-bit unsigned (0-255)
                # Convert from signed (-32768 to 32767) to unsigned (0-255)
                unsigned_samples = [(s // 256) + 128 for s in int_array]
                # Clamp values to 0-255 range
                unsigned_samples = [max(0, min(255, s)) for s in unsigned_samples]
                fmt = 'B' * len(unsigned_samples)
                return struct.pack(fmt, *unsigned_samples)
            
            elif sample_size == 16:
                # 16-bit signed
                # Clamp values to -32768 to 32767 range
                clamped_samples = [max(-32768, min(32767, s)) for s in int_array]
                fmt = endian_prefix + ('h' * len(clamped_samples))
                return struct.pack(fmt, *clamped_samples)
            
            elif sample_size == 24:
                # 24-bit signed
                # Convert from 16-bit range to 24-bit range
                raw_bytes = bytearray()
                for sample in int_array:
                    # Clamp and scale to 24-bit
                    clamped = max(-32768, min(32767, sample))
                    sample_24 = clamped << 8  # Scale from 16-bit to 24-bit
                    
                    # Pack as 3 bytes
                    if is_big_endian:
                        raw_bytes.extend(struct.pack('>i', sample_24)[1:4])
                    else:
                        raw_bytes.extend(struct.pack('<i', sample_24)[0:3])
                
                return bytes(raw_bytes)
            
            elif sample_size == 32:
                # 32-bit signed
                # Scale from 16-bit range to 32-bit range
                scaled_samples = [s << 16 for s in int_array]
                fmt = endian_prefix + ('i' * len(scaled_samples))
                return struct.pack(fmt, *scaled_samples)
            
            else:
                print(f"Unsupported sample size: {sample_size} bits", file=sys.stderr)
                return None
                
        except Exception as e:
            print(f"Error converting integer array to bytes: {e}", file=sys.stderr)
            return None

    def _convertChannels(self, audio_data: bytes, audio_format: AudioFormat, target_channels: int) -> bytes:
        """
        Convert audio between mono and stereo.

        Args:
            audio_data: Raw audio bytes
            audio_format: AudioFormat describing the source audio
            target_channels: Target number of channels (1 for mono, 2 for stereo)

        Returns:
            Converted audio bytes
        """
        source_channels = audio_format.getChannels()

        if source_channels == target_channels:
            return audio_data

        sample_size = audio_format.getSampleSizeInBits()
        is_big_endian = audio_format.isBigEndian()
        is_signed = audio_format.isSigned()

        # Determine sample format for unpacking
        endian_prefix = '>' if is_big_endian else '<'

        if sample_size == 8:
            base_format = 'B' if not is_signed else 'b'
            endian_prefix = ''  # No endian for 8-bit
        elif sample_size == 16:
            base_format = 'h'
        else:
            print(f"Channel conversion not supported for {sample_size}-bit audio", file=sys.stderr)
            return audio_data

        bytes_per_sample = sample_size // 8
        frame_size = bytes_per_sample * source_channels
        num_frames = len(audio_data) // frame_size

        # Unpack samples
        num_samples = num_frames * source_channels
        sample_format = endian_prefix + (base_format * num_samples)

        try:
            samples = list(struct.unpack(sample_format, audio_data[:num_frames * frame_size]))
        except struct.error as e:
            print(f"Channel conversion error: {e}", file=sys.stderr)
            return audio_data

        converted_samples = []

        if source_channels == 1 and target_channels == 2:
            # Mono to Stereo: duplicate each sample
            for sample in samples:
                converted_samples.append(sample)
                converted_samples.append(sample)

        elif source_channels == 2 and target_channels == 1:
            # Stereo to Mono: average left and right channels
            for i in range(0, len(samples), 2):
                if i + 1 < len(samples):
                    avg = (samples[i] + samples[i + 1]) // 2
                    converted_samples.append(avg)
                else:
                    converted_samples.append(samples[i])

        else:
            print(f"Unsupported channel conversion: {source_channels} -> {target_channels}", file=sys.stderr)
            return audio_data

        # Pack converted samples
        output_format = endian_prefix + (base_format * len(converted_samples))
        return struct.pack(output_format, *converted_samples)

    def _resampleAudio(self, audio_data: bytes, audio_format: AudioFormat, target_rate: float) -> bytes:
        """
        Resample audio data from source rate to target rate using linear interpolation.

        Args:
            audio_data: Raw audio bytes
            audio_format: AudioFormat describing the source audio
            target_rate: Target sample rate in Hz

        Returns:
            Resampled audio bytes
        """
        source_rate = audio_format.getSampleRate()
        channels = audio_format.getChannels()
        sample_size = audio_format.getSampleSizeInBits()
        is_big_endian = audio_format.isBigEndian()
        is_signed = audio_format.isSigned()

        # Determine sample format for unpacking
        endian_prefix = '>' if is_big_endian else '<'

        if sample_size == 8:
            base_format = 'B' if not is_signed else 'b'
            endian_prefix = ''  # No endian for 8-bit
        elif sample_size == 16:
            base_format = 'h'
        else:
            # For other formats, fall back to no resampling
            print(f"Resampling not supported for {sample_size}-bit audio", file=sys.stderr)
            return audio_data

        # Calculate frame size (bytes per sample for all channels)
        bytes_per_sample = sample_size // 8
        frame_size = bytes_per_sample * channels

        # Only process complete frames
        num_frames = len(audio_data) // frame_size
        actual_data_size = num_frames * frame_size

        # Trim to complete frames if needed
        if actual_data_size < len(audio_data):
            audio_data = audio_data[:actual_data_size]

        # Unpack audio data into samples
        num_samples = num_frames * channels
        sample_format = endian_prefix + (base_format * num_samples)

        try:
            samples = struct.unpack(sample_format, audio_data)
        except struct.error as e:
            print(f"Resampling error: {e}, expected {num_samples} samples ({len(audio_data)} bytes), format: {sample_format}", file=sys.stderr)
            return audio_data

        # Calculate resampling ratio
        ratio = target_rate / source_rate
        target_num_frames = int(num_frames * ratio)

        # Resample using linear interpolation
        resampled_samples = []
        for i in range(target_num_frames):
            # Calculate the corresponding position in the source audio
            src_pos = i / ratio
            src_index = int(src_pos)
            frac = src_pos - src_index

            # Interpolate for each channel
            for ch in range(channels):
                src_sample_idx = src_index * channels + ch

                if src_index + 1 < num_frames:
                    # Linear interpolation between current and next sample
                    sample1 = samples[src_sample_idx]
                    sample2 = samples[src_sample_idx + channels]
                    interpolated = int(sample1 + (sample2 - sample1) * frac)
                else:
                    # Use last sample if at the end
                    interpolated = samples[src_sample_idx] if src_sample_idx < len(samples) else 0

                resampled_samples.append(interpolated)

        # Pack resampled samples back into bytes
        output_format = endian_prefix + (base_format * len(resampled_samples))
        return struct.pack(output_format, *resampled_samples)

    def _initCtor(self):
        """Initialize the sound player"""
        rc = self._init()
        if rc == 1:
            raise RuntimeError(f"Error while initializing sound system.\n{self.runtimeMessage}")
        if rc == 2:
            if self.audioFormatBase is None:
                raise RuntimeError("Audio format not supported")
            else:
                raise ValueError(f"Audio format {self.audioFormatBase} not supported")
        if rc == -1 and self.audioFormat is not None:
            raise RuntimeError(f"Can't access sound system for audio format {self.audioFormatBase}")
    
    def _init(self) -> int:
        """Initialize audio system. Returns 0 on success, error code otherwise."""
        try:
            # Load sound file
            if self.sound:
                pass
            elif self.audioFile and os.path.exists(self.audioFile):
                self.sound = pygame.mixer.Sound(self.audioFile)
            elif self.audioPathname:
                # Try to load as resource
                try:
                    self.sound = pygame.mixer.Sound(self.audioPathname)
                except:
                    # Try with underscore prefix
                    try:
                        self.sound = pygame.mixer.Sound("_" + self.audioPathname)
                    except:
                        self.runtimeMessage = f"Sound resource not found: {self.audioPathname}"
                        return 1
            else:
                self.runtimeMessage = "No sound source provided"
                return 1
            
            # Create mock audio format based on pygame sound
            # Note: pygame doesn't expose detailed format info easily
            # These are placeholder values
            self.audioFormat = AudioFormat(
                44100.0,  # Default sample rate
                16,       # 16-bit
                2,        # Stereo
                True,     # Signed
                False     # Little endian
            )
            self.audioFormatBase = self.audioFormat
            
            # Set initial volume
            if self.sound:
                self.sound.set_volume(self.volume)
            
            return 0
            
        except Exception as ex:
            self.runtimeMessage = str(ex)
            return 1
    
    def addSoundPlayerListener(self, listener):
        """Register a SoundPlayerListener to get notifications from the SoundPlayer."""
        self.soundPlayerListener = listener
    
    def replay(self):
        """
        Wait until a playing underway has ended. Then restart playing and return immediately.
        When the playing is over, paused or stopped, notifySoundPlayerStateChange(int reason) is invoked.
        """
        while self.play() == 2:
            self._update()
            # User should add small delay here if needed (e.g., time.sleep(0.01))
    
    def _update(self):
        """
        Should be called regularly to trigger state change notifications.
        This replaces the monitoring thread from the Java version.
        """
        # Check if playback just finished
        if self._wasPlaying and not self.isPlaying() and not self.isPaused and not self._notifiedEnd:
            self.isRunning = False
            self.currentPos = 0
            self._notifiedEnd = True
            if self.soundPlayerListener and not self.isRewind:
                self.soundPlayerListener.notifySoundPlayerStateChange(4, self.mixerIndex)  # End of resource
        
        self._wasPlaying = self.isPlaying()
    
    def play(self) -> int:
        """
        Start or resume playing and return immediately.
        When the playing is over, paused or stopped, notifySoundPlayerStateChange(int reason) is invoked.
        Return values:
         0: Successfully started
         1: Successfully resumed
         2: Playing underway. Nothing happens.
        """
        if self.isPaused:  # Resume
            self.isPaused = False
            if self.channel:
                self.channel.unpause()
                self.totalPauseTime += time.time() - self.pauseTime
            if self.soundPlayerListener:
                self.soundPlayerListener.notifySoundPlayerStateChange(1, self.mixerIndex)  # Resume
            return 1
        
        if self.isRunning and self.channel and self.channel.get_busy():
            return 2
        
        # Start playback
        try:
            if not self.sound:
                return 2
            
            # Apply any advance offset
            # TODO: pygame doesn't support seeking easily, would need manual implementation
            if self.forwardStep > 0:
                raise NotImplementedError("advanceFrames not yet implemented")
            
            self.playbackStartTime = time.time()
            self.totalPauseTime = 0
            self.currentPos = 0
            self._notifiedEnd = False
            
            if self.isLooping:
                self.channel = self.sound.play(loops=-1)  # Loop indefinitely
            else:
                self.channel = self.sound.play()
            
            if self.channel:
                self.channel.set_volume(self.volume)
                self.isRunning = True
                self._wasPlaying = True
                
                # Trigger start notification
                if not self.isRewind:
                    if self.soundPlayerListener:
                        self.soundPlayerListener.notifySoundPlayerStateChange(0, self.mixerIndex)  # Start
                
                return 0
            else:
                return 2
                
        except Exception as ex:
            print(f"Error during playback: {ex}")
            return 2
    
    def blockingPlay(self):
        """
        Start playing and block until the sound file is completely played.
        
        Note: Without threading, this uses busy waiting with update() calls.
        User should integrate this with their event loop instead.
        """
        self.play()
        # Busy wait until playback completes
        while self.isPlaying() or (self.isRunning and not self._notifiedEnd):
            self._update()
            # Small delay to prevent busy loop from consuming CPU
            # User may want to integrate this differently with their event system
            time.sleep(0) # TODO: Consider a small sleep or yield here
    
    def stop(self):
        """
        Stop playing. If playing or pausing, play() will restart
        playing from the beginning. Block until all resources are released.
        """
        if not self.isRunning:
            return
        
        self.mute(True)
        
        if self.isLooping:
            self.isLooping = False
        
        self.isRunning = False
        
        if self.channel:
            self.channel.stop()
        
        self.isPaused = False
        self.currentPos = 0
        self._notifiedEnd = False
        
        if self.soundPlayerListener and not self.isRewind:
            self.soundPlayerListener.notifySoundPlayerStateChange(3, self.mixerIndex)  # Stop
    
    def pause(self):
        """
        Stop playing momentarily. If not playing nothing happens.
        play() must be called to resume playing.
        """
        if self.isPlaying():
            self.isPaused = True
            self.pauseTime = time.time()
            if self.channel:
                self.channel.pause()
            if self.soundPlayerListener:
                self.soundPlayerListener.notifySoundPlayerStateChange(2, self.mixerIndex)  # Pause
    
    def isPlaying(self) -> bool:
        """
        Return true, if playing (and not pausing), otherwise false.
        (In other words, if true, you should hear something).
        """
        if self.isPaused:
            return False
        return bool(self.isRunning and self.channel and self.channel.get_busy())
    
    def getCurrentPos(self) -> int:
        """Return the current position (in frames from beginning)."""
        # TODO: pygame doesn't provide frame-level positioning
        # This is an approximation based on time
        if not self.sound:
            return 0
        
        if self.isPlaying():
            elapsed = time.time() - self.playbackStartTime - self.totalPauseTime
            frameRate = self.audioFormat.getFrameRate() if self.audioFormat else 44100
            return int(elapsed * frameRate)
        
        return self.currentPos
    
    def getCurrentTime(self) -> float:
        """Return the current time (in ms from beginning)."""
        if not self.sound:
            return 0.0
        
        if self.isPlaying():
            elapsed = time.time() - self.playbackStartTime - self.totalPauseTime
            return elapsed * 1000.0
        
        frameRate = self.audioFormat.getFrameRate() if self.audioFormat else 44100
        return 1000.0 * self.currentPos / frameRate
    
    def getFormat(self) -> Optional[AudioFormat]:
        """
        Return AudioFormat of player's (decoded) resource.
        """
        return self.audioFormat
    
    def getFrameSize(self) -> int:
        """Return frame size (nb of bytes per sound sample) of player's (decoded) resource."""
        return self.audioFormat.getFrameSize() if self.audioFormat else 4
    
    def getFrameRate(self) -> float:
        """Return frame rate (number of frames per seconds) of player's (decoded) resource."""
        return self.audioFormat.getFrameRate() if self.audioFormat else 44100.0
    
    def advanceFrames(self, nbFrames: int):
        """
        Advance current position (number of frames). If pausing, remain pausing
        at new position. If still stopped, advance start position.
        If advanced past end of resource, advance to end of resource.
        May be called before play() to start playing at given byte offset.
        """
        # pygame.mixer doesn't support seeking at frame level
        # If needed in the future, perhaps we need some kind of hack
        raise NotImplementedError("advanceFrames not yet implemented")
    
    def advanceTime(self, time_ms: float):
        """
        Advance current time (in ms). If pausing, remain pausing
        at new time. If still stopped, advance start time.
        If new time exceeds length of resource, advance to end of resource.
        May be called before play() to start playing at given time offset.
        """
        if time_ms > 0:
            frameRate = self.audioFormat.getFrameRate() if self.audioFormat else 44100.0
            self.advanceFrames(int(time_ms / 1000.0 * frameRate))
    
    def rewindFrames(self, nbFrames: int):
        """
        Rewind current position (number of frames).
        If pausing, remain pausing at new position. If stopped, rewind
        start position, if eventually advanced (never below 0).
        If given nbBytes is greater than current position, rewind to start of resource.
        """
        # pygame.mixer doesn't support seeking
        # if needed in the future, perhaps we need some kind of hack
        raise NotImplementedError("rewindFrames not yet implemented")
    
    def rewindTime(self, time_ms: float):
        """
        Rewind current time (in ms). If stopped, nothing happens.
        If pausing, remain pausing at new time. If stopped, rewind
        start time, if eventually advanced (never below 0).
        If given time is greater than current time, rewind to start of resource.
        """
        if time_ms > 0:
            frameRate = self.audioFormat.getFrameRate() if self.audioFormat else 44100.0
            self.rewindFrames(int(time_ms / 1000.0 * frameRate))
    
    def setVolume(self, value: int):
        """
        Set the volume to the give value (range 0..1000).
        May be called in any player's state.
        """
        # Convert from 0-1000 to 0.0-1.0
        self.volume = max(0.0, min(1.0, value / 1000.0))
        if self.sound:
            self.sound.set_volume(self.volume)
        if self.channel:
            self.channel.set_volume(self.volume)
    
    def mute(self, isMuting: bool):
        """
        If isMuting is true, set sound level to mimimum; otherwise reset it to the old value.
        """
        if isMuting:
            if self.channel:
                self.channel.set_volume(0.0)
            if self.sound:
                self.sound.set_volume(0.0)
        else:
            if self.channel:
                self.channel.set_volume(self.volume)
            if self.sound:
                self.sound.set_volume(self.volume)
    
    def getVolume(self) -> int:
        """
        Return the current volume (range 0..1000).
        """
        return int(self.volume * 1000)
    
    @staticmethod
    def getAvailableMixers() -> List[str]:
        """
        Return a list of the names of available mixers (sound devices).
        """
        # pygame doesn't expose multiple audio devices
        # Return a mock list
        return ["Default Audio Device"]
    
    def getMixerIndex(self) -> int:
        """
        Return the index of the mixer (sound device). -1 if the default sound device
        is used.
        """
        return self.mixerIndex
    
    def addSoundConverter(self, soundConverter):
        print("SoundConverter is ignored in WebTigerPython", file=sys.stderr)
    
    def playLoop(self):
        """
        Start a loop playing mode, e.g. when the playing ends, it is restarted automatically until
        stop() is called. If already playing in normal mode, the loop playing mode is activated;
        if already playing in loop playing mode, remains in this mode.
        """
        if self.isLooping:
            return
        
        self.isLooping = True
        
        if self.isPlaying():
            # Stop current playback and restart with loop
            self.stop()
        
        # Start looping playback - pygame handles the looping internally
        if self.sound:
            self.playbackStartTime = time.time()
            self.totalPauseTime = 0
            self.channel = self.sound.play(loops=-1)  # -1 means loop forever
            if self.channel:
                self.channel.set_volume(self.volume)
                self.isRunning = True
                self._wasPlaying = True
                if self.soundPlayerListener:
                    self.soundPlayerListener.notifySoundPlayerStateChange(0, self.mixerIndex)
    
    @staticmethod
    def getWavRaw(filename: str) -> Optional[bytes]:
        """Return the raw byte data of the give WAV file."""
        try:
            with open(filename, 'rb') as f:
                return f.read()
        except:
            return None
    
    @staticmethod
    def getStereo(audioInputStream) -> Optional[List[int]]:
        """
        Return the sound data in given AudioInputStream in a integer array.
        Sample data is grouped in pairs: left channel, right channel.
        The values are in range -32768..37768 for 8 and 16 bit formats.
        """
        raise NotImplementedError("getStereo not yet implemented")
    
    @staticmethod
    def getWavStereo(filename: str) -> Optional[List[int]]:
        """
        Return the sound data of the given audio file in an integer array.
        Sample data is grouped in pairs: left channel, right channel.
        The values are in range -32768..32767.
        Supports WAV, FLAC, OGG, and other formats supported by soundfile.
        """
        try:
            # Read audio file using soundfile (supports many formats)
            # dtype='int16' returns samples in -32768..32767 range
            data, sample_rate = sf.read(filename, dtype='int16')

            # data shape: (frames,) for mono or (frames, channels) for multi-channel
            if data.ndim == 1:
                # Mono: duplicate each sample to create stereo pairs
                stereo_result = []
                for sample in data:
                    stereo_result.append(int(sample))
                    stereo_result.append(int(sample))
                return stereo_result
            elif data.ndim == 2:
                channels = data.shape[1]
                if channels == 1:
                    # Mono stored as (frames, 1)
                    stereo_result = []
                    for frame in data:
                        sample = int(frame[0])
                        stereo_result.append(sample)
                        stereo_result.append(sample)
                    return stereo_result
                elif channels == 2:
                    # Stereo: interleave left and right channels
                    stereo_result = []
                    for frame in data:
                        stereo_result.append(int(frame[0]))  # Left
                        stereo_result.append(int(frame[1]))  # Right
                    return stereo_result
                else:
                    # Multi-channel: only return first two channels
                    stereo_result = []
                    for frame in data:
                        stereo_result.append(int(frame[0]))  # Left
                        stereo_result.append(int(frame[1]))  # Right
                    return stereo_result
            else:
                return None

        except Exception as e:
            print(f"Error reading audio file: {e}")
            return None

    @staticmethod
    def getMono(audioInputStream) -> Optional[List[int]]:
        """
        Return the sound data of the given AudioInputStream in a integer array.
        For stereo audio format, the left and right channel values are averaged.
        The values are in range -32768..37768 for 8 and 16 bit formats.
        """
        raise NotImplementedError("getMono not yet implemented")
    
    @staticmethod
    def getWavMono(filename: str) -> Optional[List[int]]:
        """
        Return the sound data of the given audio file in an integer array.
        For stereo files, the left and right channel values are averaged.
        The values are in range -32768..32767.
        Supports WAV, FLAC, OGG, and other formats supported by soundfile.
        """
        try:
            # Read audio file using soundfile (supports many formats)
            # dtype='int16' returns samples in -32768..32767 range
            data, sample_rate = sf.read(filename, dtype='int16')

            # data shape: (frames,) for mono or (frames, channels) for multi-channel
            if data.ndim == 1:
                # Mono: return as-is
                return [int(sample) for sample in data]
            elif data.ndim == 2:
                channels = data.shape[1]
                if channels == 1:
                    # Mono stored as (frames, 1)
                    return [int(frame[0]) for frame in data]
                else:
                    # Multi-channel: average all channels for each frame
                    mono_result = []
                    for frame in data:
                        avg = int(sum(frame) // channels)
                        mono_result.append(avg)
                    return mono_result
            else:
                return None

        except Exception as e:
            print(f"Error reading audio file: {e}")
            return None
    
    @staticmethod
    def getWavInfo(filename: str) -> str:
        """
        Return the audio file format information.
        Supports WAV, FLAC, OGG, and other formats supported by soundfile.
        """
        try:
            info = sf.info(filename)
            # Calculate sample width in bytes from subtype
            # Common formats: PCM_16 = 2 bytes, PCM_24 = 3 bytes, PCM_32 = 4 bytes
            sample_width = info.subtype_info.split('_')[-1] if '_' in info.subtype_info else '16'
            try:
                sample_width_bytes = int(sample_width) // 8
            except:
                sample_width_bytes = 2  # Default to 16-bit (2 bytes)

            return f"Channels: {info.channels}, SampleWidth: {sample_width_bytes}, " \
                   f"FrameRate: {info.samplerate}, Frames: {info.frames}, " \
                   f"Format: {info.format}, Subtype: {info.subtype}"
        except Exception as e:
            return f"Error: {e}"
    
    @staticmethod
    def URLfromJAR(audioPath: str) -> str:
        """
        Return the URL of a sound resource from the JAR archive.
        audioPath is relative to the root of the JAR.
        """
        # TODO: Python doesn't have JAR files, but could load from package
        # For now, return the path as-is
        return audioPath
    
    @staticmethod
    def delay(time_ms: int):
        """Suspend thread execution for the given amount of time (in ms)."""
        time.sleep(time_ms / 1000.0)