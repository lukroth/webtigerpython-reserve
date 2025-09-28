# collection of maps for input conversion, as multiple formats accepted. also for the instrument
# sound sample playback if selected. with these maps, the JythonMusic-accepted name gets converted
# to its MIDI number, which is used in main thread to look up name of sample in GM_PATCHES to be
# fetched from FluidR3_GM for playback.

PITCH_MAP = {
    # currently mapping REST to -1

    "REST": -1,

    "C_1": 0, "CS_1": 1, "DF_1": 1, "D_1": 2, "DS_1": 3, "EF_1": 3, "E_1": 4, "ES_1": 5,
    "FF_1": 4, "F_1": 5, "FS_1": 6, "GF_1": 6, "G_1": 7, "GS_1": 8, "AF_1": 8, "A_1": 9,
    "AS_1": 10, "BF_1": 10, "B_1": 11, "BS_1": 12,
    "CF0": 11, "C0": 12, "CS0": 13, "DF0": 13,
    "D0": 14, "DS0": 15, "EF0": 15, "E0": 16, "ES0": 17, "FF0": 16, "F0": 17, "FS0": 18,
    "GF0": 18, "G0": 19, "GS0": 20, "AF0": 20, "A0": 21, "AS0": 22, "BF0": 22, "B0": 23,
    "BS0": 24,
    "CF1": 23, "C1": 24, "CS1": 25, "DF1": 25, "D1": 26, "DS1": 27, "EF1": 27,
    "E1": 28, "ES1": 29, "FF1": 28, "F1": 29, "FS1": 30, "GF1": 30, "G1": 31, "GS1": 32,
    "AF1": 32, "A1": 33, "AS1": 34, "BF1": 34, "B1": 35, "BS1": 36,
    "CF2": 35, "C2": 36, "CS2": 37, "DF2": 37, "D2": 38, "DS2": 39, "EF2": 39, "E2": 40,
    "ES2": 41, "FF2": 40, "F2": 41, "FS2": 42, "GF2": 42, "G2": 43, "GS2": 44, "AF2": 44,
    "A2": 45, "AS2": 46, "BF2": 46, "B2": 47, "BS2": 48,
    "CF3": 47, "C3": 48, "CS3": 49, "DF3": 49, "D3": 50, "DS3": 51, "EF3": 51, "E3": 52,
    "ES3": 53, "FF3": 52, "F3": 53, "FS3": 54, "GF3": 54, "G3": 55, "GS3": 56, "AF3": 56,
    "A3": 57, "AS3": 58, "BF3": 58, "B3": 59, "BS3": 60,
    "CF4": 59, "C4": 60, "CS4": 61, "DF4": 61, "D4": 62, "DS4": 63, "EF4": 63, "E4": 64,
    "ES4": 65, "FF4": 64, "F4": 65, "FS4": 66, "GF4": 66, "G4": 67, "GS4": 68, "AF4": 68,
    "A4": 69, "AS4": 70, "BF4": 70, "B4": 71, "BS4": 72,
    "CF5": 71, "C5": 72, "CS5": 73, "DF5": 73, "D5": 74, "DS5": 75, "EF5": 75, "E5": 76,
    "ES5": 77, "FF5": 76, "F5": 77, "FS5": 78, "GF5": 78, "G5": 79, "GS5": 80, "AF5": 80,
    "A5": 81, "AS5": 82, "BF5": 82, "B5": 83, "BS5": 84,
    "CF6": 83, "C6": 84, "CS6": 85, "DF6": 85, "D6": 86, "DS6": 87, "EF6": 87, "E6": 88,
    "ES6": 89, "FF6": 88, "F6": 89, "FS6": 90, "GF6": 90, "G6": 91, "GS6": 92, "AF6": 92,
    "A6": 93, "AS6": 94, "BF6": 94, "B6": 95, "BS6": 96,
    "CF7": 95, "C7": 96, "CS7": 97, "DF7": 97, "D7": 98, "DS7": 99, "EF7": 99, "E7": 100,
    "ES7": 101, "FF7": 100, "F7": 101, "FS7": 102, "GF7": 102, "G7": 103, "GS7": 104, "AF7": 104,
    "A7": 105, "AS7": 106, "BF7": 106, "B7": 107, "BS7": 108,
    "CF8": 107, "C8": 108, "CS8": 109, "DF8": 109, "D8": 110, "DS8": 111, "EF8": 111,
    "E8": 112, "ES8": 113, "FF8": 112, "F8": 113, "FS8": 114, "GF8": 114, "G8": 115, "GS8": 116,
    "AF8": 116, "A8": 117, "AS8": 118, "BF8": 118, "B8": 119, "BS8": 120,
    "CF9": 119, "C9": 120, "CS9": 121, "DF9": 121, "D9": 122, "DS9": 123, "EF9": 123, "E9": 124,
    "ES9": 125, "FF9": 124, "F9": 125, "FS9": 126, "GF9": 126, "G9": 127
}


DURATION_MAP = {

    "WN": 4.0, "WHOLE_NOTE": 4.0,
    "DHN": 3.0, "DOTTED_HALF_NOTE": 3.0,
    "DDHN": 3.5, "DOUBLE_DOTTED_HALF_NOTE": 3.5,
    "HN": 2.0, "HALF_NOTE": 2.0,
    "HNT": 4.0/3.0, "HALF_NOTE_TRIPLET": 4.0/3.0,
    "QN": 1.0, "QUARTER_NOTE": 1.0,
    "QNT": 2.0/3.0, "QUARTER_NOTE_TRIPLET": 2.0/3.0,
    "DQN": 1.5, "DOTTED_QUARTER_NOTE": 1.5,
    "DDQN": 1.75, "DOUBLE_DOTTED_QUARTER_NOTE": 1.75,
    "EN": 0.5, "EIGHTH_NOTE": 0.5,
    "DEN": 0.75, "DOTTED_EIGHTH_NOTE": 0.75,
    "ENT": 1.0/3.0, "EIGHTH_NOTE_TRIPLET": 1.0/3.0,
    "DDEN": 0.875, "DOUBLE_DOTTED_EIGHTH_NOTE": 0.875,
    "SN": 0.25, "SIXTEENTH_NOTE": 0.25,
    "DSN": 0.375, "DOTTED_SIXTEENTH_NOTE": 0.375,
    "SNT": 1.0/6.0, "SIXTEENTH_NOTE_TRIPLET": 1.0/6.0,
    "TN": 0.125, "THIRTYSECOND_NOTE": 0.125,
    "TNT": 1.0/12.0, "THIRTYSECOND_NOTE_TRIPLET": 1.0/12.0
}

DYNAMIC_MAP = {
    # from 0 (silent) to 127 (loudest)
    "FFF": 120,
    "FORTISSIMO": 100, "FF": 100,
    "FORTE": 85, "F": 85,
    "MEZZO_FORTE": 70, "MF": 70,
    "MEZZO_PIANO": 60, "MP": 60,
    # jythonmusic only has "P" (no "PIANO") but I added it for consistency
    "PIANO": 50, "P": 50,
    "PIANISSIMO": 25, "PP": 25,
    "PPP": 10,
    "SILENT": 0

}

PAN_MAP = {
    # from 0.0 (left) to 1.0 (right)
    "PAN_LEFT": 0.0, "PAN_CENTER": 0.5, "PAN_RIGHT": 1.0

}

INSTRUMENT_MAP = {
    "ACOUSTIC_GRAND": 0, "PIANO": 0, "BRIGHT_ACOUSTIC": 1, "ELECTRIC_GRAND": 2,
    "HONKYTONK_PIANO": 3, "HONKYTONK": 3, "EPIANO1": 4, "RHODES_PIANO": 4,
    "RHODES": 4, "EPIANO2": 5, "DX_PIANO": 5, "DX": 5, "HARPSICHORD": 6,
    "CLAVINET": 7, "CELESTA": 8, "GLOCKENSPIEL": 9, "MUSIC_BOX": 10,
    "VIBRAPHONE": 11, "VIBES": 11, "MARIMBA": 12, "XYLOPHONE": 13,
    "TUBULAR_BELLS": 14, "DULCIMER": 15, "DRAWBAR_ORGAN": 16, "ORGAN": 16,
    "PERCUSSIVE_ORGAN": 17, "JAZZ_ORGAN": 17, "ROCK_ORGAN": 18,
    "CHURCH_ORGAN": 19, "REED_ORGAN": 20, "ACCORDION": 21, "HARMONICA": 22,
    "TANGO_ACCORDION": 23, "BANDONEON": 23, "NYLON_GUITAR": 24,
    "GUITAR": 24, "STEEL_GUITAR": 25, "JAZZ_GUITAR": 26, "CLEAN_GUITAR": 27,
    "ELECTRIC_GUITAR": 27, "MUTED_GUITAR": 28, "OVERDRIVEN_GUITAR": 29,
    "DISTORTION_GUITAR": 30, "GUITAR_HARMONICS": 31, "ACOUSTIC_BASS": 32,
    "BASS": 33, "ELECTRIC_BASS": 33, "FINGERED_BASS": 33, "PICKED_BASS": 34,
    "FRETLESS_BASS": 35, "SLAP_BASS1": 36, "SLAP_BASS2": 37, "SYNTH_BASS1": 38,
    "SYNTH_BASS2": 39, "VIOLIN": 40, "VIOLA": 41, "CELLO": 42, "CONTRABASS": 43,
    "TREMOLO_STRINGS": 44, "PIZZICATO_STRINGS": 45, "ORCHESTRAL_HARP": 46,
    "HARP": 46, "TIMPANI": 47, "STRING_ENSEMBLE1": 48, "STRINGS": 48,
    "STRING_ENSEMBLE2": 49, "SYNTH_STRINGS1": 50, "SYNTH": 50,
    "SYNTH_STRINGS2": 51, "CHOIR_AHHS": 52, "CHOIR": 52, "VOICE_OOHS": 53,
    "VOICE": 53, "SYNTH_VOICE": 54, "VOX": 54, "ORCHESTRA_HIT": 55,
    "TRUMPET": 56, "TROMBONE": 57, "TUBA": 58, "MUTED_TRUMPET": 59,
    "FRENCH_HORN": 60, "HORN": 60, "BRASS_SECTION": 61, "BRASS": 61,
    "SYNTH_BRASS1": 62, "SYNTH_BRASS2": 63, "SOPRANO_SAX": 64,
    "SOPRANO_SAXOPHONE": 64, "ALTO_SAX": 65, "ALTO_SAXOPHONE": 65,
    "TENOR_SAX": 66, "TENOR_SAXOPHONE": 66, "SAX": 66, "SAXOPHONE": 66,
    "BARITONE_SAX": 67, "BARITONE_SAXOPHONE": 67, "OBOE": 68, "ENGLISH_HORN": 69,
    "BASSOON": 70, "CLARINET": 71, "PICCOLO": 72, "FLUTE": 73, "RECORDER": 74,
    "PAN_FLUTE": 75, "BLOWN_BOTTLE": 76, "BOTTLE": 76, "SHAKUHACHI": 77,
    "WHISTLE": 78, "OCARINA": 79, "LEAD_1_SQUARE": 80, "SQUARE": 80,
    "LEAD_2_SAWTOOTH": 81, "SAWTOOTH": 81, "LEAD_3_CALLIOPE": 82,
    "CALLIOPE": 82, "LEAD_4_CHIFF": 83, "CHIFF": 83, "LEAD_5_CHARANG": 84,
    "CHARANG": 84, "LEAD_6_VOICE": 85, "SOLO_VOX": 85, "LEAD_7_FIFTHS": 86,
    "FIFTHS": 86, "LEAD_8_BASS_LEAD": 87, "BASS_LEAD": 87, "PAD_1_NEW_AGE": 88,
    "NEW_AGE": 88, "PAD_2_WARM": 89, "WARM_PAD": 89, "PAD_3_POLYSYNTH": 90,
    "POLYSYNTH": 90, "PAD_4_CHOIR": 91, "SPACE_VOICE": 91, "PAD_5_GLASS": 92,
    "BOWED_GLASS": 92, "PAD_6_METTALIC": 93, "METALLIC": 93, "PAD_7_HALO": 94,
    "HALO": 94, "PAD_8_SWEEP": 95, "SWEEP": 95, "FX_1_RAIN": 96,
    "ICE_RAIN": 96, "FX_2_SOUNDTRACK": 97, "SOUNDTRACK": 97, "FX_3_CRYSTAL": 98,
    "CRYSTAL": 98, "FX_4_ATMOSPHERE": 99, "ATMOSPHERE": 99, "FX_5_BRIGHTNESS": 100,
    "BRIGHTNESS": 100, "FX_6_GOBLINS": 101, "GOBLINS": 101, "FX_7_ECHOES": 102,
    "ECHO_DROPS": 102, "FX_8_SCI_FI": 103, "SCI_FI": 103, "SITAR": 104,
    "BANJO": 105, "SHAMISEN": 106, "KOTO": 107, "KALIMBA": 108, "BAGPIPE": 109,
    "FIDDLE": 110, "SHANNAI": 111, "TINKLE_BELL": 112, "BELL": 112, "AGOGO": 113,
    "STEEL_DRUMS": 114, "WOODBLOCK": 115, "TAIKO_DRUM": 116, "TAIKO": 116,
    "MELODIC_TOM": 117, "TOM_TOM": 117, "SYNTH_DRUM": 118, "REVERSE_CYMBAL": 119,
    "GUITAR_FRET_NOISE": 120, "FRET_NOISE": 120, "BREATH_NOISE": 121, "BREATH": 121,
    "SEASHORE": 122, "SEA": 122, "BIRD_TWEET": 123, "BIRD": 123, "TELEPHONE_RING": 124,
    "TELEPHONE": 124, "HELICOPTER": 125, "APPLAUSE": 126, "GUNSHOT": 127

}

DRUM_MAP = {
    # only uses pitches 35 to 81

    "ABD": 35, "ACOUSTIC_BASS_DRUM": 35, "BDR": 36, "BASS_DRUM": 36,
    "STK": 37, "SIDE_STICK": 37, "SNR": 38, "SNARE": 38, "CLP": 39,
    "HAND_CLAP": 39, "ESN": 40, "ELECTRIC_SNARE": 40, "LFT": 41,
    "LOW_FLOOR_TOM": 41, "CHH": 42, "CLOSED_HI_HAT": 42, "HFT": 43,
    "HIGH_FLOOR_TOM": 43, "PHH": 44, "PEDAL_HI_HAT": 44, "LTM": 45,
    "LOW_TOM": 45, "OHH": 46, "OPEN_HI_HAT": 46, "LMT": 47, "LOW_MID_TOM": 47,
    "HMT": 48, "HI_MID_TOM": 48, "CC1": 49, "CRASH_CYMBAL_1": 49, "HGT": 50,
    "HIGH_TOM": 50, "RC1": 51, "RIDE_CYMBAL_1": 51, "CCM": 52, "CHINESE_CYMBAL": 52,
    "RBL": 53, "RIDE_BELL": 53, "TMB": 54, "TAMBOURINE": 54, "SCM": 55,
    "SPLASH_CYMBAL": 55, "CBL": 56, "COWBELL": 56, "CC2": 57, "CRASH_CYMBAL_2": 57,
    "VSP": 58, "VIBRASLAP": 58, "RC2": 59, "RIDE_CYMBAL_2": 59, "HBG": 60,
    "HI_BONGO": 60, "LBG": 61, "LOW_BONGO": 61, "MHC": 62, "MUTE_HI_CONGA": 62,
    "OHC": 63, "OPEN_HI_CONGA": 63, "LCG": 64, "LOW_CONGA": 64, "HTI": 65,
    "HIGH_TIMBALE": 65, "LTI": 66, "LOW_TIMBALE": 66, "HAG": 67, "HIGH_AGOGO": 67,
    "LAG": 68, "LOW_AGOGO": 68, "CBS": 69, "CABASA": 69, "MRC": 70, "MARACAS": 70,
    "SWH": 71, "SHORT_WHISTLE": 71, "LWH": 72, "LONG_WHISTLE": 72, "SGU": 73,
    "SHORT_GUIRO": 73, "LGU": 74, "LONG_GUIRO": 74, "CLA": 75, "CLAVES": 75,
    "HWB": 76, "HI_WOOD_BLOCK": 76, "LWB": 77, "LOW_WOOD_BLOCK": 77, "MCU": 78,
    "MUTE_CUICA": 78, "OCU": 79, "OPEN_CUICA": 79, "MTR": 80, "MUTE_TRIANGLE": 80,
    "OTR": 81, "OPEN_TRIANGLE": 81
}


SCALE_MAP = {
    # future work: could add microtonal scales

    "AEOLIAN_SCALE": [0, 2, 3, 5, 7, 8, 10],
    "BLUES_SCALE": [0, 2, 3, 4, 5, 7, 9, 10, 11],
    "CHROMATIC_SCALE": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    "DIATONIC_MINOR_SCALE": [0, 2, 3, 5, 7, 8, 10],
    "DORIAN_SCALE": [0, 2, 3, 5, 7, 9, 10],
    "HARMONIC_MINOR_SCALE": [0, 2, 3, 5, 7, 8, 11],
    "LYDIAN_SCALE": [0, 2, 4, 6, 7, 9, 11],
    "MAJOR_SCALE": [0, 2, 4, 5, 7, 9, 11],
    "MELODIC_MINOR_SCALE": [0, 2, 3, 5, 7, 8, 9, 10, 11],
    "MINOR_SCALE": [0, 2, 3, 5, 7, 8, 10],
    "MIXOLYDIAN_SCALE": [0, 2, 4, 5, 7, 9, 10],
    "NATURAL_MINOR_SCALE": [0, 2, 3, 5, 7, 8, 10],
    "PENTATONIC_SCALE": [0, 2, 4, 7, 9]


}


# for mod function (quantize)
"""
PITCH_MAP_REVERSE = {
    -1: "REST",
    0: "C_1",
    1: "CS_1",
    2: "D_1",
    3: "DS_1",
    4: "E_1",
    5: "F_1",
    6: "FS_1",
    7: "G_1",
    8: "GS_1",
    9: "A_1",
    10: "AS_1",
    11: "B_1",
    12: "C0",
    13: "CS0",
    14: "D0",
    15: "DS0",
    16: "E0",
    17: "F0",
    18: "FS0",
    19: "G0",
    20: "GS0",
    21: "A0",
    22: "AS0",
    23: "B0",
    24: "C1",
    25: "CS1",
    26: "D1",
    27: "DS1",
    28: "E1",
    29: "F1",
    30: "FS1",
    31: "G1",
    32: "GS1",
    33: "A1",
    34: "AS1",
    35: "B1",
    36: "BS1",
    37: "CS2",
    38: "D2",
    39: "DS2",
    40: "E2",
    41: "F2",
    42: "FS2",
    43: "G2",
    44: "GS2",
    45: "A2",
    46: "AS2",
    47: "B2",
    48: "BS2",
    49: "CS3",
    50: "D3",
    51: "DS3",
    52: "E3",
    53: "F3",
    54: "FS3",
    55: "G3",
    56: "GS3",
    57: "A3",
    58: "AS3",
    59: "B3",
    60: "C4",
    61: "CS4",
    62: "D4",
    63: "DS4",
    64: "E4",
    65: "F4",
    66: "FS4",
    67: "G4",
    68: "GS4",
    69: "A4",
    70: "AS4",
    71: "B4",
    72: "C5",
    73: "CS5",
    74: "D5",
    75: "DS5",
    76: "E5",
    77: "F5",
    78: "FS5",
    79: "G5",
    80: "GS5",
    81: "A5",
    82: "AS5",
    83: "B5",
    84: "BS5",
    85: "CS6",
    86: "D6",
    87: "DS6",
    88: "E6",
    89: "F6",
    90: "FS6",
    91: "G6",
    92: "GS6",
    93: "A6",
    94: "AS6",
    95: "B6",
    96: "BS6",
    97: "CS7",
    98: "D7",
    99: "DS7",
    100: "E7",
    101: "F7",
    102: "FS7",
    103: "G7",
    104: "GS7",
    105: "A7",
    106: "AS7",
    107: "B7",
    108: "BS7",
    109: "CS8",
    110: "D8",
    111: "DS8",
    112: "E8",
    113: "F8",
    114: "FS8",
    115: "G8",
    116: "GS8",
    117: "A8",
    118: "AS8",
    119: "B8",
    120: "BS8",
    121: "CS9",
    122: "D9",
    123: "DS9",
    124: "E9",
    125: "F9",
    126: "FS9",
    127: "G9"
}

"""
# better:
PITCH_MAP_REVERSE = {v: k for k, v in PITCH_MAP.items()}

REST = PITCH_MAP["REST"]


for _map in (PITCH_MAP, DURATION_MAP, DYNAMIC_MAP, PAN_MAP, INSTRUMENT_MAP, DRUM_MAP, SCALE_MAP):
    for _name in _map:
        if _name.isidentifier():
            globals()[_name] = _map[_name]


__all__ = []
for _map in (PITCH_MAP, DURATION_MAP, DYNAMIC_MAP, PAN_MAP, INSTRUMENT_MAP, DRUM_MAP, SCALE_MAP):
    for _name in _map:
        if _name.isidentifier():
            __all__.append(_name)
