"""
Helpers that patch third-party libraries so they work inside Pyodide.
All functions accept the current WTPRunner instance so they can emit
callbacks or read runner flags.
"""
from __future__ import annotations

import ast
import atexit
import io
import os
import tempfile
from types import ModuleType
from typing import TYPE_CHECKING
import re

if TYPE_CHECKING:               # avoid a hard dependency at import-time
    from .runner import WTPRunner


def patch_matplotlib(runner: "WTPRunner") -> None:
    if runner._matplotlib_patched:
        return
    try:
        # workaround from https://github.com/pyodide/pyodide/issues/1518
        import base64
        from io import BytesIO

        import matplotlib.pyplot

        def show():
            buf = BytesIO()
            matplotlib.pyplot.savefig(buf, format="png")
            buf.seek(0)
            # encode to a base64 str
            img = "data:image/png;base64," + \
                base64.b64encode(buf.read()).decode("utf-8")
            matplotlib.pyplot.clf()
            runner.callback("img", data=img, title="matplotlib",
                            module="matplotlib")

        matplotlib.pyplot.show = show
        runner._matplotlib_patched = True
    except ModuleNotFoundError:
        pass

def clean_raise_template() -> None:
    """
    executing (used by friendly_traceback) tags the nodes of every file it
    inspects with .parent, including the shared ast.Load singleton. That ties
    Pyodide's raise template to the whole tree of e.g. PIL/Image.py, so the next
    eval_code fails copying it with a RecursionError.
    """
    from _pyodide import _base
    template = getattr(_base, "_raise_template_ast", None)
    if template is None:
        return
    for node in ast.walk(template):
        for name in set(vars(node)) - set(node._fields) - set(node._attributes):
            delattr(node, name)

def patch_pil(runner: "WTPRunner") -> None:
    if runner._pil_patched:
        return
    try:
        from PIL import Image
        import base64
        from io import BytesIO
        def show(self, title=None, **kwargs):
            buf = BytesIO()
            self.save(buf, format="PNG")
            buf.seek(0)
            img = (
                "data:image/png;base64,"
                + base64.b64encode(buf.read()).decode("utf-8")
            )

            runner.callback(
                "img",
                data=img,
                title=title or "PIL",
                module="PIL",
            )
        Image.Image.show = show
        runner._pil_patched = True
    except ModuleNotFoundError:
        pass

def patch_pygame(runner: "WTPRunner") -> None:
    if runner._pygame_patched:
        return
    try:
        import pygame
        from pygame.display import set_caption

        def patched_set_caption(title):
            runner.callback("title", data=["canvas", title])
            set_caption(title)

        pygame.display.set_caption = patched_set_caption
        runner._pygame_patched = True
    except ModuleNotFoundError:
        pass


# ----------------------------------------------------------------------
# sqlite3 (keep DB in memory & mirror to IndexedDB)
# ----------------------------------------------------------------------
def patch_sqlite3(runner: "WTPRunner") -> None:
    if runner._sqlite_patched:
        return

    try:
        import sqlite3

        # Patch the sqlite3 connect method
        # Store the original connect method so that after overiding it we still have the access
        original_connect = sqlite3.connect

        def custom_connect(*args, **kwargs):
            # The first positional argument is usually the filename, e.g. "tutorial.db"
            db_name = args[0] if len(args) > 0 else ":memory:"
            kwargs["factory"] = lambda *a, **k: CustomConnection(
                *a, runner_self=runner, db_name=db_name, **k)

            return original_connect(*args, **kwargs)

        # Override the global sqlite3.connect method
        sqlite3.connect = custom_connect

        # Define a custom Cursor class
        class CustomCursor(sqlite3.Cursor):
            def execute(self, sql, parameters=(), /):
                return super().execute(sql, parameters)

            def executemany(self, sql, seq_of_parameters):
                return super().executemany(sql, seq_of_parameters)

        # Define a custom connection class

        class CustomConnection(sqlite3.Connection):
            def __init__(self, *args, runner_self=None, db_name="mydb", **kwargs):
                # Store reference to the outer WTPRunner
                self.runner_self = runner_self
                self.db_name = db_name
                super().__init__(*args, **kwargs)
                # Load from IndexedDB only once
                runner_self._db_loaded_once = False
                if not runner_self._db_loaded_once:
                    runner_self._db_loaded_once = True
                    self.load_from_indexeddb()
                else:
                    return

            def cursor(self, *args, **kwargs):
                # Let the builtin .cursor() create a cursor, but force the factory
                return super().cursor(factory=CustomCursor)

            def execute(self, sql, parameters=(), /):
                return super().execute(sql, parameters)

            def commit(self):
                # Perform commit as usual
                super().commit()
                # Persist the database to IndexedDB after commit
                self.persist_to_indexeddb()

            def persist_to_indexeddb(self):
                import os
                import sqlite3

                # Create an in-memory SQLite database to write binary data
                temp_file = "temp_db.sqlite"
                conn = sqlite3.connect(temp_file)
                self.backup(conn)  # Copy the in-memory database to temp_file

                # Read the binary SQLite file into BytesIO
                with open(temp_file, "rb") as f:
                    db_data = f.read()

                with open("local_debug.sqlite", "wb") as debug_file:
                    debug_file.write(db_data)

                os.remove(temp_file)

                # Send the binary data via callback
                self.runner_self.callback(
                    "sql", data={"dbName": self.db_name, "dbData": [db_data]})

            def load_from_indexeddb(self):
                import os
                import sqlite3

                import pyodide

                # pass the name so JS can load the right key
                prev_db_content = self.runner_self.callback(
                    "sql_load", data={"dbName": self.db_name})
                if not prev_db_content or not prev_db_content.dbData:
                    return

                # Convert typed array -> list -> bytes
                my_list = prev_db_content.dbData.to_py()
                python_bytes = bytes(my_list)

                if not prev_db_content:
                    return

                import os
                import sqlite3

                # Write the binary DB data to a temporary file.
                temp_file = "temp_load_db.sqlite"
                with open(temp_file, "wb") as f:
                    f.write(python_bytes)

                # Open that file as a "disk" connection
                disk_conn = sqlite3.connect(temp_file)

                # Backup from disk_conn into *this* in-memory connection
                # 'self' is your CustomConnection (in-memory)
                disk_conn.backup(self)
                disk_conn.close()

                # Remove the temp file
                os.remove(temp_file)
        runner._sqlite_patched = True

    except ModuleNotFoundError:
        pass


class BytesIOOverride:
    """
    Mimics BytesIO interface but creates a temporary file for pygame compatibility.

    This class provides the same interface as io.BytesIO but backs the data with a temporary
    file and exposes a 'name' attribute that pygame can use to open the file directly.
    """

    def __init__(self, initial_bytes=None):
        """
        Initialize BytesIOOverride with optional initial bytes.

        Args:
            initial_bytes: Initial bytes data (default: None)
        """
        self._temp_file = None
        self._temp_path = None
        self._closed = False

        # Create temporary file
        self._temp_file = tempfile.NamedTemporaryFile(delete=False)
        self._temp_path = self._temp_file.name

        # Write initial data if provided
        if initial_bytes is not None:
            if not isinstance(initial_bytes, (bytes, bytearray)):
                raise TypeError("initial_bytes must be bytes or bytearray")
            self._temp_file.write(initial_bytes)

        self._temp_file.close()

        # Reopen in binary read/write mode
        self._file = open(self._temp_path, 'r+b')

        # Register cleanup
        atexit.register(self._cleanup)

    @property
    def name(self):
        """Return the temporary file name for pygame compatibility."""
        return self._temp_path

    @property
    def closed(self):
        """Return whether the buffer is closed."""
        return self._closed

    def readable(self):
        """Return whether the buffer supports reading."""
        return not self._closed

    def writable(self):
        """Return whether the buffer supports writing."""
        return not self._closed

    def seekable(self):
        """Return whether the buffer supports seeking."""
        return not self._closed

    def read(self, size=-1):
        """Read and return up to size bytes from the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.read(size)

    def read1(self, size=-1):
        """Read and return up to size bytes (same as read for file-like objects)."""
        return self.read(size)

    def readinto(self, b):
        """Read data into a pre-allocated buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        data = self._file.read(len(b))
        bytes_read = len(data)
        b[:bytes_read] = data
        return bytes_read

    def readline(self, size=-1):
        """Read and return one line from the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.readline(size)

    def readlines(self, hint=-1):
        """Read and return a list of lines from the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.readlines(hint)

    def write(self, data):
        """Write data to the buffer and return the number of bytes written."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        if not isinstance(data, (bytes, bytearray)):
            raise TypeError("a bytes-like object is required")
        return self._file.write(data)

    def writelines(self, lines):
        """Write a list of lines to the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.writelines(lines)

    def seek(self, offset, whence=0):
        """Seek to position in the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.seek(offset, whence)

    def tell(self):
        """Return current position in the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.tell()

    def truncate(self, size=None):
        """Truncate the buffer to at most size bytes."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.truncate(size)

    def flush(self):
        """Flush the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return self._file.flush()

    def getvalue(self):
        """Return the entire contents of the buffer."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        current_pos = self._file.tell()
        self._file.seek(0)
        value = self._file.read()
        self._file.seek(current_pos)
        return value

    def close(self):
        """Close the buffer and clean up temporary file."""
        if not self._closed:
            self._closed = True
            if self._file:
                self._file.close()
            self._cleanup()

    def _cleanup(self):
        """Clean up temporary file."""
        if self._temp_path and os.path.exists(self._temp_path):
            try:
                os.unlink(self._temp_path)
            except OSError:
                pass  # File might already be deleted

    def __enter__(self):
        """Context manager entry."""
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        """Context manager exit."""
        self.close()

    def __del__(self):
        """Destructor - ensure cleanup."""
        self.close()

    def __iter__(self):
        """Iterator support."""
        if self._closed:
            raise ValueError("I/O operation on closed file.")
        return iter(self._file)


def patch_bytesio(runner: "WTPRunner") -> None:
    io.BytesIO = BytesIOOverride


def patch_module_to_async(target_module, src):
    import inspect
    from .async_parser import Asyncifier
    # src = inspect.getsource(target_module)
    asyncifier = Asyncifier(
        randomized_name='is_async' in src, asyncify_outside_functions=False)
    async_src = asyncifier.convert_to_async(src)

    # initiate the patched module contents with any attributs that usually get set by importing the module
    patched_module_contents = {
        k: v for k, v in target_module.__dict__.items() if k.startswith('__')}

    # run the asyncified source code to obtain python objects from the asyncified code
    exec(async_src, patched_module_contents)

    # copy the patched python objects to the target module
    for key, value in patched_module_contents.items():
        setattr(target_module, key, value)


pygame_example_list = [
    "aliens",
    "arraydemo",
    # "audiocapture",
    "blend_fill",
    "blit_blends",
    "camera",
    "chimp",
    # "cursors",
    "dropevent",
    "eventlist",
    "font_viewer",
    "fonty",
    "freetype_misc",
    # "glcube",
    "go_over_there",
    "headless_no_windows_needed",
    "liquid",
    "mask",
    # "midi",
    "moveit",
    "music_drop_fade",
    # "ninepatch",  # removed from pygame upstream
    "pixelarray",
    # "playmus",
    # "prevent_display_stretching",
    "scaletest",
    "scrap_clipboard",
    "setmodescale",
    "sound",
    # "sound_array_demos",
    # "sprite_texture",
    "stars",
    "testsprite",
    "textinput",
    # "vgrade",
    # "video"
]


def patch_pygame_example(example_name) -> None:
    '''
    Load a pygame example and monkeypatch it into pygame.

    Source and data both come from the vendored pygame_examples package (see
    its __init__ for why): the whole feature lives there and here, with no
    network involved, so an example can never half-load because a CDN was slow
    or rate-limiting the CI runner.
    '''
    import pygame
    import sys
    import pygame_examples

    if not hasattr(pygame, 'examples'):
        pygame.examples = ModuleType("pygame.examples")
        sys.modules[f"pygame.examples"] = pygame.examples
    example_module = ModuleType(
        f"pygame.examples.{example_name}")
    pygame.examples.__dict__[example_name] = example_module

    examples_dir = os.path.dirname(pygame_examples.__file__)
    with open(os.path.join(examples_dir, f"{example_name}.py")) as source:
        example_code = source.read()
    example_module.__dict__[
        "__file__"] = f"{example_name}.py"
    sys.modules[f"pygame.examples.{example_name}"] = example_module
    # Point the example at its own bundled data/ instead of whatever path it
    # computes from __file__, which is not where the package actually sits.
    pattern = r'^[ \t]*main_dir[ \t]*=[ \t]*.*$'
    replacement = f'main_dir = {examples_dir!r}'
    example_code = re.sub(pattern, replacement, example_code, flags=re.MULTILINE)
    exec(example_code, example_module.__dict__)
    patch_module_to_async(pygame.examples.__dict__[
        example_name], example_code)
