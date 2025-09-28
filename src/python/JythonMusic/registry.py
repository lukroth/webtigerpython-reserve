# helper to avoid circular imports, to manage setting instruments. needed because
# instrument samples can both be set via a Part() instantiation as well as with setInstrument()
# for specific channels

_channel_parts_registry = {}
_channel_instrument_overrides = set()
