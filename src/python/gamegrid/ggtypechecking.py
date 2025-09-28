import inspect
import hashlib


def generate_structural_id(cls):
    """
    Generate a structural ID based solely on class structure,
    completely independent of import path or module name.
    """
    components = []

    # Include class name (but not module)
    components.append(f"name:{cls.__name__}")

    # Get class attributes and methods
    for name, value in cls.__dict__.items():
        # Skip special/private attributes
        if name.startswith('__') and name.endswith('__'):
            continue

        if name.startswith('async_'):  # ensure async patching does not affect type id
            continue

        if callable(value):
            # For methods, include signature
            try:
                sig = str(inspect.signature(value))
                components.append(f"method:{name}{sig}")
            except (ValueError, TypeError):
                # Fallback for builtin methods
                components.append(f"method:{name}")
        else:
            # For data attributes, just include name
            components.append(f"attr:{name}")

    # Sort for consistency
    components.sort()

    # Generate fingerprint and hash it
    fingerprint = ":".join(components)
    hash = hashlib.sha256(fingerprint.encode('utf-8')).hexdigest()
    return hash


def register_type(cls):
    """Class decorator that adds a structural type ID."""
    # Allow explicit ID to be defined
    if hasattr(cls, '_explicit_type_id'):
        cls.__type_id__ = cls._explicit_type_id
    else:
        cls.__type_id__ = generate_structural_id(cls)
    return cls


def set_explicit_id(id_str):
    """Factory for creating a decorator that sets an explicit type ID."""
    def decorator(cls):
        cls._explicit_type_id = id_str
        return register_type(cls)
    return decorator


def gg_isinstance(obj, cls):
    """Type check based on type ID."""
    # Regular isinstance first
    if isinstance(obj, cls):
        return True

    # Type ID check
    if not hasattr(cls, '__type_id__') or not hasattr(obj.__class__, '__type_id__'):
        return False

    return obj.__class__.__type_id__ == cls.__type_id__
