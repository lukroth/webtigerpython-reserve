from mido import MidiFile, MidiTrack, Message, MetaMessage, bpm2tempo
from runner import defaultrunner
from . import constants
from . import Note
from . import Phrase
from . import Part
from . import Score
from io import BytesIO
from .registry import _channel_instrument_overrides

# class containing all note-/phrase-/part-/scoreToMidi helper function. exports those python objects
# as MIDI file that triggers download

# ---- helper functs ------------


def get_midi_bytes(mid: MidiFile) -> bytes:
    # serialize MidiFile into bytes, all in memory
    buf = BytesIO()
    mid.save(file=buf)
    return buf.getvalue()


def create_midi_events(note_list, ticks_per_beat, channel=0, arg_pitch=None, arg_volume=None):

    # channel needs to be int
    if channel is None:
        channel = 0
    channel = int(channel)

    # event list as dictionary with absolute time in ticks (unit needed for MIDI file format),
    # type (note_on or note_off), pitch & velocity
    events = []
    for n in note_list:
        raw = n.getPitch()
        # pick numeric midi
        if isinstance(raw, (int, float)):
            pitches = [int(raw)]
        elif isinstance(raw, str) and raw in constants.PITCH_MAP:
            pitches = [constants.PITCH_MAP[raw]]
        else:
            continue

        # need to ignore REST pitches so skip those
        pitches = [p for p in pitches if p >= 0]
        if not pitches:
            continue

        for pitch in pitches:
            start_tick = int(n.start_time * ticks_per_beat)
            dur_tick = int(n.getDuration() * ticks_per_beat)
            vel = arg_volume if arg_volume is not None else n.getDynamic() or 64
            vel = int(vel)
            events.append({
                'time':     start_tick,
                'type':     'on',
                'pitch':    pitch,
                'velocity': vel,
                'channel': channel,
            })
            events.append({
                'time':     start_tick + dur_tick,
                'type':     'off',
                'pitch':    pitch,
                'velocity': 0,
                'channel': int(channel),
            })
    # sort events by abs time; if equal note_on and note_off, put note_on first. this helps with smooth transitions
    # between notes, and also mainly to prevent potential notes with duration = 0 from never being stopped if
    # their note_off trigger is processed before their corresponding note_one
    events.sort(key=event_sort_key)
    return events


def events_to_messages(events):
    # need to convert events list with abs times into mido msgs list with time differences
    messages = []
    last_time = 0
    for ev in events:
        dt = ev['time'] - last_time
        last_time = ev['time']
        msg_type = 'note_on' if ev['type'] == 'on' else 'note_off'
        messages.append(
            Message(msg_type,
                    note=ev['pitch'],
                    velocity=ev['velocity'],
                    time=dt,
                    channel=ev['channel'])
        )
    return messages


def event_sort_key(event):
    # sort by time 1st, then on before off (again, want to prevent infinite note playback for notes of duration = 0)
    time_value = event['time']

    type_value = 0 if event['type'] == 'on' else 1
    return (time_value, type_value)


def scoreToMidi(score, filename=None, arg_pitch=None, arg_volume=None):
    ticks_per_beat = 480
    mid = MidiFile(ticks_per_beat=ticks_per_beat)

    # use score's tempo
    # correct ticks-per-ms for MIDI format
    for part_obj in score.getPartList():
        channel = getattr(part_obj, "channel", 0)
        events = []
        for phr in part_obj.getPhraseList():
            # insert mido Track with a program_change
            track = MidiTrack()
            track.append(
                Message('program_change',
                        program=part_obj.getInstrument(),
                        time=0,
                        channel=channel)
            )
            bpm = score.getTempo()
            track.append(MetaMessage('set_tempo', tempo=bpm2tempo(bpm)))
            track.append(Message('note_off', note=0, velocity=0,
                         time=int(phr.getStartTime() * ticks_per_beat), channel=channel))
            events += create_midi_events(
                phr.getNoteList(),
                ticks_per_beat,
                channel,
                arg_pitch, arg_volume
            )
            events.sort(key=lambda e: (
                e['time'], 0 if e['type'] == 'on' else 1))
            for msg in events_to_messages(events):
                track.append(msg)
            track.append(MetaMessage('end_of_track'))
            mid.tracks.append(track)

            # in case of instrument sound samples, to know which GM to take from GM_PATCHES
            if channel not in _channel_instrument_overrides:
                defaultrunner.callback(
                    "music",
                    data=['setInstrument', part_obj.getInstrument(), channel]
                )

    midi_bytes = get_midi_bytes(mid)

    return midi_bytes
