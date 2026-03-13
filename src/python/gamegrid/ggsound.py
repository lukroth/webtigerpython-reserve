from enum import Enum


class GGSound(Enum):
    """
    Enumeration of all system sounds.
    """
    
    DUMMY = "wav/_dummy.wav"
    """
    An empty sound clip that may be used to initialize the sound system.
    When playing a sound the first time, there is some delay caused by the time
    the sound system needs to initialize.
    """
    
    FROG = "wav/_frog.wav"
    """
    The quack of a frog.
    """
    
    CLICK = "wav/_click.wav"
    """
    The sound of a click.
    """
    
    FADE = "wav/_fade.wav"
    """
    A fading out sound.
    """
    
    NOTIFY = "wav/_notify.wav"
    """
    A notification sound.
    """
    
    EXPLODE = "wav/_explode.wav"
    """
    The sound of an explosion.
    """
    
    MMM = "wav/_mmm.wav"
    """
    The enjoying sound of an eating person.
    """
    
    PING = "wav/_ping.wav"
    """
    The sound of ping.
    """
    
    BIRD = "wav/_bird.wav"
    """
    The whistling of a bird.
    """
    
    BOING = "wav/_boing.wav"
    """
    The sound of boing.
    """
    
    def getPath(self):
        """
        Returns the path to the sound file.
        
        Returns:
            The path to the sound file
        """
        return self.value