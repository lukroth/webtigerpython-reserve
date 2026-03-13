import copy
import math
import random

from . import constants
from . import note
from . import phrase
from . import part
from .part import Part
from . import score
from TigerPython.errors import NotImplementedError

# correspondingn to JythonMusic's mod functions; most are self explanatory, otherwise see JythonMusic's mod functions for details


def _apply_to_notes(material, func):
    # to apply func to list of note objs. material can be list of notes, phrase, part or score
    # REMEMBER: always need to update end_time if changes with mod function!! happens for all append etc type functions

    # list of notes
    if isinstance(material, list):
        func(material)
    # phrase with notes list
    elif hasattr(material, "notes"):
        func(material.notes)
        if hasattr(material, "end_time"):
            material.end_time = max(
                (n.start_time + n.duration for n in material.notes), default=0)
    # part with phrase list
    elif hasattr(material, "phrases"):
        # 1st elem is start time, 2nd is phrase
        for _, phr in material.phrases:
            _apply_to_notes(phr, func)
        if hasattr(material, "end_time"):
            material.end_time = max((phr.getEndTime()
                                    for _, phr in material.phrases), default=0)
    # score with parts list
    elif hasattr(material, "parts"):
        for part in material.parts:
            _apply_to_notes(part, func)
        if hasattr(material, "end_time"):
            material.end_time = max((part.getEndTime()
                                    for part in material.parts), default=0)


class Mod:
    # ---- volume mods -----------

    def accent(material, meter, beats=[0], amount=15):

        def _accent(notes):
            for note in notes:
                # given note.start_time is in quarter notes
                # measure is no. of bar (e.g. 10th measure = 10th bar), meter is no. of beats per bar
                measure = int(note.start_time // meter)
                beat_in_measure = int(note.start_time - measure * meter)
                if beat_in_measure in beats:
                    new_dynamic_val = min(127, note.dynamic + amount)
                    note.dynamic = new_dynamic_val
                    note.setDynamic(new_dynamic_val)
        _apply_to_notes(material, _accent)

    def compress(material, ratio):

        def _compress(notes):
            if not notes:
                return
            dynamics = [note.dynamic for note in notes]
            min_dynamic = min(dynamics)
            max_dynamic = max(dynamics)
            avg = (min_dynamic + max_dynamic) / 2.0
            for note in notes:
                new_dynamic_val = int(avg + (note.dynamic - avg) / ratio)
                note.dynamic = new_dynamic_val
                note.setDynamic(new_dynamic_val)
        _apply_to_notes(material, _compress)

    def crescendo(material, time1, time2, vol1, vol2):

        def _crescendo(notes):
            for note in notes:
                if note.start_time < time1:
                    note.dynamic = vol1
                    note.setDynamic(vol1)
                elif note.start_time > time2:
                    note.dynamic = vol2
                    note.setDynamic(vol2)
                else:
                    fraction = (note.start_time - time1) / (time2 - time1)
                    intermediate_dynamic_val = int(
                        vol1 + fraction * (vol2 - vol1))
                    note.dynamic = intermediate_dynamic_val
                    note.setDynamic(intermediate_dynamic_val)
        _apply_to_notes(material, _crescendo)

    def fadeIn(material, length):
        # accordidng to JEM, 1st dynamic needs to be  = 1
        def _fadeIn(notes):
            for note in notes:
                if note.start_time < length:
                    factor = note.start_time / length
                    new_dynamic = int(note.dynamic * factor)
                    # need to force minimum of 1 otherwise defaults to 0
                    note.dynamic = new_dynamic if new_dynamic > 0 else 1
                    note.setDynamic(new_dynamic if new_dynamic > 0 else 1)
        _apply_to_notes(material, _fadeIn)

    def fadeOut(material, length):
        # according to JEM, last dynamic should be = 1
        def _fadeOut(notes):
            if not notes:
                return
            # calculate from end time (start_time + duration)
            total = max(note.start_time + note.duration for note in notes)
            for note in notes:
                note_end = note.start_time + note.duration
                # only apply to notes in fade out zone
                if note_end >= total - length:
                    factor = (total - note_end) / length
                    new_dynamic = int(note.dynamic * factor)
                    note.dynamic = new_dynamic if new_dynamic > 0 else 1
                    note.setDynamic(new_dynamic if new_dynamic > 0 else 1)
        _apply_to_notes(material, _fadeOut)

    def normalize(material):

        def _normalize(notes):
            if not notes:
                return
            max_dynamic = max(note.dynamic for note in notes)
            if max_dynamic == 0:
                return
            for note in notes:
                new_dynamic_val = int(note.dynamic * 127 / max_dynamic)
                note.dynamic = new_dynamic_val
                note.setDynamic(new_dynamic_val)
        _apply_to_notes(material, _normalize)

    # --------duration mods ---------

    def append(phrase1, phrase2):

        # phrase objects
        if hasattr(phrase1, "notes") and hasattr(phrase2, "notes"):
            # record the two end-times before we mutate
            orig_end = phrase1.getEndTime()
            second_end = phrase2.getEndTime()
            # take a fixed snapshot of phrase2's notes
            to_add = [n.copy() for n in phrase2.notes]
            # shift each and append
            for n in to_add:
                n.start_time += orig_end
                phrase1.notes.append(n)
            # update end_time
            if hasattr(phrase1, "end_time"):
                phrase1.end_time = orig_end + second_end

        # raw lists of Note
        elif isinstance(phrase1, list) and isinstance(phrase2, list):
            orig_end = max((n.start_time + n.duration)
                           for n in phrase1) if phrase1 else 0.0
            to_add = [n.copy() for n in phrase2]
            for n in to_add:
                n.start_time += orig_end
                phrase1.append(n)

        else:
            raise ValueError("append() requires two phrases or two note-lists")

    def elongate(material, factor):

        def _elongate(notes):
            if not notes:
                return
            # 1st start time
            base_time = min(note.start_time for note in notes)
            for note in notes:
                note.start_time = base_time + \
                    (note.start_time - base_time) * factor
                new_duration = note.duration * factor
                note.setDuration(new_duration)
                note.duration = new_duration
                note.length *= factor
        _apply_to_notes(material, _elongate)

    def changeLength(material, beats):
        def _change(notes):
            if not notes:
                return
            base = min(n.start_time for n in notes)
            end = max(n.start_time + n.duration for n in notes)
            length = end - base
            if length == 0:
                return
            factor = beats / length
            for n in notes:
                n.start_time = base + (n.start_time - base) * factor
                new_d = n.duration * factor
                n.setDuration(new_d)
                n.duration = new_d
                n.length *= factor

        _apply_to_notes(material, _change)

    def cycle(material, beats):
        def _cycle(notes):
            if not notes:
                return
            original = [n.copy() for n in notes]
            orig_dur = max(n.start_time + n.duration for n in original)
            new_notes = [n.copy() for n in notes]
            current = max(n.start_time + n.duration for n in new_notes)
            while current < beats:
                for n in original:
                    new_n = n.copy()
                    new_n.start_time += current
                    end = new_n.start_time + new_n.duration
                    if end > beats:
                        trim = beats - new_n.start_time
                        if trim <= 0:
                            notes.clear()
                            notes.extend(new_notes)
                            return
                        new_n.duration = trim
                        new_n.length = trim
                        new_notes.append(new_n)
                        notes.clear()
                        notes.extend(new_notes)
                        return
                    new_notes.append(new_n)
                current = max(n.start_time + n.duration for n in new_notes)
            notes.clear()
            notes.extend(new_notes)

        _apply_to_notes(material, _cycle)

    def palindrome(material):
        def _pal(notes):
            if not notes:
                return
            total = max(n.start_time + n.duration for n in notes)
            original = [n.copy() for n in notes]
            rev = []
            for n in reversed(original):
                new_n = n.copy()
                new_n.start_time = total + \
                    (total - (n.start_time + n.duration))
                rev.append(new_n)
            notes.extend(rev)

        _apply_to_notes(material, _pal)

    def modRepeat(material, times):
        def _rep(notes):
            if not notes:
                return
            original = [n.copy() for n in notes]
            dur = max(n.start_time + n.duration for n in original)
            new_notes = []
            for i in range(times):
                for n in original:
                    new_n = n.copy()
                    new_n.start_time += i * dur
                    new_notes.append(new_n)
            notes.clear()
            notes.extend(new_notes)

        _apply_to_notes(material, _rep)

    def quantize(material, quantum, scale=None, tonic=None):
        # rounds start time, duration & length to nearest quantum corresponding to standard definition of
        # quantization used in music. if scale/tonic given, adjusts pitches to fit that scale

        if isinstance(scale, str):
            scale = constants.SCALE_MAP[scale]

        # build reverse map if needed
        if not hasattr(constants, "PITCH_MAP_REVERSE"):
            rev = {}
            for name, num in constants.PITCH_MAP.items():
                if num not in rev:
                    rev[num] = name
            constants.PITCH_MAP_REVERSE = rev

        def _quantize(notes):
            for n in notes:
                # timing
                n.start_time = round(n.start_time / quantum) * quantum

                d = round(n.duration / quantum) * quantum
                n.setDuration(d if d > 0 else quantum)

                e = round(n.length / quantum) * quantum
                n.length = e if e > 0 else quantum

                # pitch‐class quantization
                if scale is not None and tonic is not None:
                    # get raw midi
                    pm = n.pitch_midi
                    oct_off = (pm - tonic) // 12
                    rel = (pm - tonic) % 12
                    # find closest scale degree
                    tgt_pc = min(scale, key=lambda x: abs(x - rel))
                    new_pm = tonic + oct_off * 12 + tgt_pc
                    new_pm = max(0, min(127, new_pm))
                    n.setPitch(new_pm)

        _apply_to_notes(material, _quantize)

    # --- pitch mod functs ------------

    def invert(material, pivot):
        # pivot can be int or pitch‐name
        if isinstance(pivot, str):
            pivot_num = constants.PITCH_MAP[pivot]
        else:
            pivot_num = int(pivot)

        def _invert(notes):
            for n in notes:
                # get current midi
                pm = n.pitch_midi
                new_pm = pivot_num * 2 - pm
                # clamp to [0,127]
                new_pm = max(0, min(127, new_pm))
                n.setPitch(new_pm)

        _apply_to_notes(material, _invert)

    def transpose(material, interval):
        interval = int(interval)

        def _transpose(notes):
            for n in notes:
                pm = n.pitch_midi
                new_pm = pm + interval
                new_pm = max(0, min(127, new_pm))
                n.setPitch(new_pm)

        _apply_to_notes(material, _transpose)

    def retrograde(material):
        def _retro(notes):
            # group by start_time
            groups = []
            seen = set()
            for n in notes:
                st = n.start_time
                if st not in seen:
                    seen.add(st)
                    groups.append([x for x in notes if x.start_time == st])

            # reverse group order
            groups = list(reversed(groups))

            t = 0.0
            for grp in groups:
                for n in grp:
                    n.start_time = t
                t += max(n.duration for n in grp)

        _apply_to_notes(material, _retro)

    def rotate(material, times):
        # don't forget to reassign start times!!
        def _rotate(notes):
            # group by start_time
            groups = []
            seen = set()
            for n in notes:
                st = n.start_time
                if st not in seen:
                    seen.add(st)
                    groups.append([x for x in notes if x.start_time == st])

            if not groups:
                return

            # rotate list of groups
            times_mod = times % len(groups)
            groups = groups[times_mod:] + groups[:times_mod]

            t = 0.0
            for grp in groups:
                for n in grp:
                    n.start_time = t
                t += max(n.duration for n in grp)

        _apply_to_notes(material, _rotate)

    # ----- random mod

    def shuffle(material):
        def _shuffle(notes):
            # group by original start_time
            groups = []
            seen = set()
            for n in notes:
                st = n.start_time
                if st not in seen:
                    seen.add(st)
                    groups.append([x for x in notes if x.start_time == st])

            # shuffle groups
            random.shuffle(groups)

            t = 0.0
            for grp in groups:
                for n in grp:
                    n.start_time = t
                t += max(n.duration for n in grp)

        _apply_to_notes(material, _shuffle)

    def mutate(material):

        # extract flat notes list
        if hasattr(material, "notes"):
            notes = material.notes
        elif isinstance(material, list):
            notes = material
        else:
            raise ValueError("mutate expects a phrase")

        if not notes:
            return

        # gather numeric pitches & durations
        pitches = [n.pitch_midi for n in notes]
        durs = [n.duration for n in notes]

        low, high = min(pitches), max(pitches)
        idx = random.randrange(len(notes))
        new_pm = random.randint(low, high)
        new_dur = random.choice(durs)

        # apply via setters
        notes[idx].setPitch(new_pm)
        notes[idx].setDuration(new_dur)

    def randomize(material, pitch_amount, duration_amount=None, volume_amount=None):
        pitch_amount = int(pitch_amount)

        def _randomize(notes):
            # randomize pitches
            if pitch_amount:
                for n in notes:
                    base = n.pitch_midi
                    delta = random.randint(-pitch_amount, pitch_amount)
                    new_pm = max(0, min(127, base + delta))
                    n.setPitch(new_pm)

            # randomize durations
            if duration_amount:
                for n in notes:
                    dd = random.uniform(-duration_amount, duration_amount)
                    new_dur = max(0.01, n.duration + dd)
                    n.setDuration(new_dur)

            # randomize dynamics
            if volume_amount:
                for n in notes:
                    dv = random.randint(-volume_amount, volume_amount)
                    new_dyn = max(0, min(127, n.dynamic + dv))
                    n.setDynamic(new_dyn)

            # preserve chords!!
            # -> group by original start_time
            groups = []
            seen = set()
            for n in notes:
                st = n.start_time
                if st not in seen:
                    seen.add(st)
                    groups.append([x for x in notes if x.start_time == st])

            t = 0.0
            for grp in groups:
                for x in grp:
                    x.start_time = t
                t += max(x.duration for x in grp)

        _apply_to_notes(material, _randomize)

    def bounce():
        raise NotImplementedError()

    def consolidate():
        raise NotImplementedError()

    def fillRests():
        raise NotImplementedError()

    def shake():
        raise NotImplementedError()

    def spread():
        raise NotImplementedError()

    def tiePitches():
        raise NotImplementedError()

    def tieRests():
        raise NotImplementedError()


# repeat = modRepeat
Mod.repeat = Mod.modRepeat      # no longer works
# setattr(Mod, "repeat", Mod.modRepeat)
# _alias = "".join(["r","e","p","e","a","t"])
# ßsetattr(Mod, _alias, Mod.modRepeat)
