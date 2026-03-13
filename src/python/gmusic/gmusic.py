
from runner.runner import defaultrunner
from typing import List, Tuple
import re

# this file was already here before. i don't use it.


def _handleGermanNotation(note: str):
    base_frequencies = {
        "C": 65.406,
        "D": 73.4162,
        "E": 82.4069,
        "F": 87.3071,
        "G": 97.9989,
        "A": 110.0,
        "B": 116.541,
        "H": 123.471,
    }
    frequency = 0
    is_flat = False
    if re.search(r"[A-Ha-h][b#]", note):
        if "bb" in note:
            note = note.replace("bb", "b")
        elif re.search(r"[A-Ha-h]b", note):
            note = note.strip("b")
        is_flat = True
    base_note = note.strip("'`,#")
    if note.startswith(",") and base_note.isupper():
        frequency = base_frequencies.get(base_note) / 2
    elif note.endswith("'") and base_note.islower():
        apostrophe_count = note.count("'")
        if note == "c'''''":
            frequency = 4186
        else:
            frequency = base_frequencies.get(
                base_note.upper()) * (2 ** (apostrophe_count + 1))

    elif base_note.isupper():
        frequency = base_frequencies.get(base_note)

    elif base_note.islower():
        frequency = base_frequencies.get(base_note.upper()) * 2
    if is_flat:
        flatFormula = 2 ** (1 / 12)
        frequency = frequency * flatFormula
    if (note.startswith(",") and base_note.islower()) or (note.endswith("'") and base_note.isupper()):
        frequency = 0
    if (frequency == 0):
        raise ValueError(f"Invalid note: {note}")

    return frequency


def _validateFrequency(frequency: str):
    return bool(
        re.match(r'^[A-Ga-g][b#]?[0-9]$', frequency)
    )


def playTone(frequency: str | List[str] | List[float] | List[int] | List[Tuple[str, float]], duration: float = 300, block: bool = True, instrument: str = None, volumen: int = 0, pan: float = 0.5):
    # added panning to arguments where pan = 0.0 is left, 0.5 is center, 1.0 is right

    if pan < 0.0:
        pan = 0.0
    elif pan > 1.0:
        pan = 1.0

    # Convert duration from miliseconds to seconds
    duration = duration / 1000

    '''
    Convert the given Parameters into list of Tuples with Frequencies and Durations.
    The following schemes are accepted:
    "C4" -> [("C4", 0.3)]
    "400" -> [("400", 0.3)]
    400 -> [("400", 0.3)]
    100.5 -> [("100.5), 0.3]
    ["C4", "D4"] -> [("C4", 0.3), ("D4", 0.3)]
    [(400, 300)] -> [("400", 0.3)]
    '''
    if (isinstance(frequency, str)):
        if _validateFrequency(frequency):
            tones = [(frequency, duration)]
        elif re.match('^[A-Ha-h]', frequency) or re.search(r"['#b,]", frequency):
            frequency = _handleGermanNotation(frequency)
            tones = [(frequency, duration)]
    elif (isinstance(frequency, float) or isinstance(frequency, int)):
        tones = [(str(frequency), duration)]
    elif (isinstance(frequency, List)):
        if (all(isinstance(f, str) for f in frequency)):
            tones = []
            for f in frequency:
                if _validateFrequency(f):
                    tones.append((f, duration))
                elif re.match('^[A-Ha-h]', f) or re.search(r"['#b,]", f):
                    f = _handleGermanNotation(f)
                    tones.append((f, duration))
        elif (all(isinstance(f, Tuple) for f in frequency)):
            # Durations are converted into seconds
            if (all(isinstance(f, float) or isinstance(f, int) for f in t) for t in frequency):
                tones = [(str(f), d/1000) for (f, d) in frequency]
            elif (all(isinstance(f, str) for f in t) for t in frequency):
                tones = [(f, d/1000) for (f, d) in frequency]
        else:
            tones = [(str(f), duration) for f in frequency]
    # Execute defaultrunner's callback with the processed data

    return defaultrunner.callback('music', data=['playTone', tones, block, instrument, volumen, pan, 1])


def setVolume(volume: float):
    '''
    Sets global Volume
    this Function is only affects playTone
    '''
    return defaultrunner.callback('music', data=['setVolume', volume])


def setInstrument(instrument: str):
    '''
    Sets global Instrument
    this Function is only affects playTone
    '''
    return defaultrunner.callback('music', data=['setInstrument', instrument])


def reset():
    '''
    Resets Everything to defaultvalues
    '''
    return defaultrunner.callback('music', data=['reset'])
