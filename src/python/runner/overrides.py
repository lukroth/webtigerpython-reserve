"""
Helpers that patch third-party libraries so they work inside Pyodide.
All functions accept the current WTPRunner instance so they can emit
callbacks or read runner flags.
"""
from __future__ import annotations

import os
import base64
from io import BytesIO
from types import ModuleType
from typing import TYPE_CHECKING
import asyncio

if TYPE_CHECKING:               # avoid a hard dependency at import-time
    from .runner import WTPRunner


def patch_matplotlib(runner: "WTPRunner") -> None:
    if runner._matplotlib_patched:
        return
    try:
        # workaround from https://github.com/pyodide/pyodide/issues/1518
        import matplotlib.pyplot
        import base64
        from io import BytesIO

        def show():
            buf = BytesIO()
            matplotlib.pyplot.savefig(buf, format="png")
            buf.seek(0)
            # encode to a base64 str
            img = base64.b64encode(buf.read()).decode("utf-8")
            matplotlib.pyplot.clf()
            runner.callback("turtle", data=[["renderImage", img]])

        matplotlib.pyplot.show = show
        runner._matplotlib_patched = True
    except ModuleNotFoundError:
        pass


def patch_pygame(runner: "WTPRunner") -> None:
    if runner._pygame_patched:
        return
    try:
        import pygame
        from pygame import init
        from pygame.display import set_caption

        async def patched_init():
            await runner.loadCanvas("pygame")
            await asyncio.sleep(0)
            init()
        # pygame.init = patched_init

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
                import sqlite3
                import os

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
                import pyodide
                import sqlite3
                import os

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

                import sqlite3
                import os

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
