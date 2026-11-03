import os


def resolve_asset_path(path):
    """Falls back to the bundled assets mounted at the root of the filesystem."""
    if not os.path.isabs(path) and not os.path.exists(path):
        bundled = "/" + path
        if os.path.exists(bundled):
            return bundled
    return path
