import ast
import asyncio
import importlib
import importlib.util
import json
import math
import os
import re
import signal
import sys
import time
from importlib import reload

import friendly_traceback
import micropip
import pyodide_js
from friendly_traceback.core import FriendlyTraceback
from python_runner import PyodideRunner
from TigerPython import (addTPInputFunctions, addTPListFunctions,
                         addTPTypeChecks)

from .async_parser import Asyncifier, request_stop, reset_stop
from .overrides import (patch_bytesio, patch_matplotlib, patch_pil,
                        patch_pygame, patch_pygame_example, patch_sqlite3,
                        pygame_example_list)

asyncifier = None


class WTPRunner(PyodideRunner):
    flags = dict()
    imports = []
    _sqlite_patched = False
    _pil_patched = False
    _matplotlib_patched = False
    _pygame_patched = False
    _db_loaded_once = False
    _pygame_patched_examples = False

    def __init__(self, *, callback=None, source_code="", filename="main.py"):
        super().__init__(callback=None, source_code=source_code, filename=filename)

    def set_lang(self, language):
        friendly_traceback.set_lang(language)

    def pre_run(self, *args, **kwargs):
        x = super().pre_run(*args, **kwargs)
        if "vanillaPython" in self.flags.keys():
            addTPInputFunctions(self, not self.flags["vanillaPython"])
            addTPListFunctions(not self.flags["vanillaPython"])
            addTPTypeChecks(not self.flags["vanillaPython"])
            if not self.flags["vanillaPython"]:
                __builtins__["sqrt"] = math.sqrt
            else:
                __builtins__.pop("sqrt", None)
        os.environ["MPLBACKEND"] = "AGG"
        patch_matplotlib(self)
        patch_pil(self)
        patch_pygame(self)
        patch_sqlite3(self)
        patch_bytesio(self)
        self.pygame_event_wait_async()
        return x

    def pygame_event_wait_async(self):
        """Pygame event.wait() is blocking, waiting for an event to occur.
        This event while never arrive if while blocking, control is never returned to the event loop.
        This async variant of pygame.event.wait() will allow the event loop to continue running while waiting for an event.
        Providing the function as __async_version__ means it will be used whenever pygame.event.wait is run with is_async,
        i.e., in any module that has been asyncified. by async_parser.
        """
        try:
            import pygame.event
            import pygame.examples
            import pygame.time

            async def pygame_async_event_wait(timeout=None):
                timeout = int(timeout) if timeout is not None else None
                start_time = pygame.time.get_ticks()
                while True:
                    now = pygame.time.get_ticks()
                    if timeout is not None:
                        time_remaining = max(1, timeout - (now - start_time))
                        sub_timeout = min(20, time_remaining)
                        ev = pygame.event.wait(sub_timeout)
                        if ev.type != pygame.NOEVENT or now - start_time >= timeout:
                            break
                    else:
                        sub_timeout = 20
                        ev = pygame.event.wait(sub_timeout)
                        if ev.type != pygame.NOEVENT:
                            break
                    await asyncio.sleep(0)
                return ev
            original_event_wait = pygame.event.wait
            pygame.event.wait = lambda x: original_event_wait(x)
            pygame.event.wait.__async_version__ = pygame_async_event_wait
        except:
            pass

    def serialize_traceback(self, exc):
        # Allow friendly_traceback to inspect the code
        friendly_traceback.source_cache.cache.add(
            self.filename, self.source_code)

        fr = FriendlyTraceback(type(exc), exc, exc.__traceback__)
        fr.assign_generic()
        fr.assign_cause()
        # Translate properties to FriendlyError interface
        tb = fr.info.get("simulated_python_traceback", "")
        short_tb = fr.info.get("simulated_python_traceback", "")
        info = fr.info.get("generic", "")
        why = fr.info.get("cause", "")
        what = fr.info.get("message", "")
        lang = fr.info.get("lang", "")
        name = type(exc).__name__
        user_start = 0
        tb_lines = tb.split("\n")
        # Find first line in traceback that involves code from the user
        while (
            user_start < len(tb_lines)
            and "/main.py" not in tb_lines[user_start]
        ):
            user_start += 1
        # Find the final line that involves code from the user.
        user_end = user_start + 2
        while user_end < len(tb_lines) and ("/main.py" in tb_lines[user_end] or "/async_parser.py" in tb_lines[user_end]):
            user_end += 2
        where = "\n".join(
            tb_lines[user_start:min(user_end, len(tb_lines))]) or ""

        # Use Regex to parse the line no from the Error
        try:
            # In case of runtime error
            lineno = re.findall("line (.*),", where)[-1]
        except:
            try:
                # In case of syntax error
                lineno = re.findall("line (.*)\n", where)[-1]
            except:
                # if there is no line in code makes sense return -1
                lineno = -1

        # Remove the current working directory from the traceback
        where = where.replace(os.getcwd() + "/", "")
        tb = tb.replace(os.getcwd() + "/", "")

        if 'gpanel' in self.imports or 'pygame' in self.imports or 'gamegrid' in self.imports:
            # All errors are shifted due to the code patching by async_parser
            lineno = str(asyncifier.get_original_line_number(int(lineno)))
            where = asyncifier.replace_is_async_string(where)
            what = asyncifier.replace_is_async_string(what)
            why = asyncifier.replace_is_async_string(why)
            tb = asyncifier.replace_is_async_string(tb)

            program_path = "main.py"
            pattern = f'File "{program_path}", line ' + r'(\d+)'

            def replace_line_number(match):
                return f'File "{program_path}", line {asyncifier.get_original_line_number(int(match.group(1)))}'
            where, _ = re.subn(pattern, replace_line_number, where)
            what, _ = re.subn(pattern, replace_line_number, what)
            why, _ = re.subn(pattern, replace_line_number, why)
            tb, _ = re.subn(pattern, replace_line_number, tb)

        # Format for callback
        return dict(
            text=json.dumps(
                dict(
                    name=name,
                    traceback=tb,
                    info=info,
                    why=why,
                    where=where,
                    what=what,
                    lang=lang,
                    lineno=lineno,
                )
            ),
            contentType="text/json",
        )

    async def loadCanvas(self, module: str, name: str | None = None):
        if name is None:
            name = module
        timestamp = str(time.time())
        self.callback("canvas", data=[module, name, timestamp])
        import pyodide_js
        canvas_timestamp = None
        while canvas_timestamp != timestamp:
            try:
                canvas_timestamp = pyodide_js.canvas.getCanvas2D().timestamp
            except:
                pass
            await asyncio.sleep(0)

    async def loadAudioContext(self):
        timestamp = str(time.time())
        self.callback("audiocontext", data=[timestamp])
        import js
        audiocontext_timestamp = None
        while audiocontext_timestamp != timestamp:
            try:
                audiocontext_timestamp = js.AudioContext.timestamp
            except:
                pass
            await asyncio.sleep(0)


defaultrunner = WTPRunner()


def set_callback(callback):
    def callbackfunc(*args, **kwargs):
        try:
            return callback(*args, **kwargs)
        except Exception as e:
            # Throw this error if object or function is used as arg in a callback function
            if e.name == "DataCloneError":
                raise ValueError("Invalid type of argument for function")
            else:
                raise e
    defaultrunner.set_callback(callbackfunc)
    return


def convert_to_debug_code(code, filename):
    # Use repr to ensure the code is safely embedded in the string
    # (Otherwise there are various problems with docstrings, a.s.o)
    safe_code = repr(code)

    code_to_debug = f"""
from debugger import execute_code
init_code = {safe_code}
execute_code(init_code, '{filename}')
"""
    return code_to_debug


def show_alert(type, text, time=3000, extras={}):
    '''
    Shows an alert message in the IDE
    '''
    defaultrunner.callback("alert", data={
        "type": type,
        "text": text,
        "time": time,
        "extras": extras
    })
    return

# Function to get all import statements from a string containing Python code


def get_imports(code):
    '''
    parse the code and returns list of imports if possilbe.
    return empty list if not parsable
    '''
    try:
        tree = ast.parse(code)

        imports = []

        # Iterate through the AST nodes
        for node in ast.walk(tree):
            # Check for import statements
            if isinstance(node, ast.Import):
                for alias in node.names:
                    imports.append(alias.name)
            elif isinstance(node, ast.ImportFrom):
                imports.append(node.module)
        for i in range(len(imports)):
            imports[i] = imports[i].split('.')[0]
        return imports
    except:
        # if ast parsing fails, there is a syntax error in the code
        # which will be shown to the user. Setup etc. of libraries is not
        # necessary
        return []


# Without this, numpy-tests is imported instead
no_skip_imports = ['numpy']


async def install_imports(imports):
    for imp in imports:
        if imp in no_skip_imports:
            try:
                await micropip.install(imp)
            except:
                pass
        else:
            pass
            # try:
            #     __import__(imp)
            # except:
            #     try:
            #         await micropip.install(imp)
            #     except Exception:
            #         pass


async def run_async(code, flags):
    '''
    Sets up the environment and runs the given code with the given flags.
    flags contains the following possible keys:
    - lang: the language to use for friendly_traceback
    - debug: whether to run in debug mode
    - vanillaPython: whether to use TigerPython features
    - multiFiles: wheter multile files are used
    '''
    # update flags
    flags = flags.to_py()
    if "lang" in flags.keys():
        defaultrunner.set_lang(flags["lang"])
    defaultrunner.flags.update(flags)

    # handle multifiles
    sys.path.append(".")
    if "multiFiles" in flags and flags["multiFiles"]:
        modules = os.listdir()
        modules_no_ext = [x.split('.')[0] for x in modules]

        for module in modules_no_ext:
            if module in sys.modules:
                importlib.reload(sys.modules[module])
    global asyncifier
    modules = os.listdir()
    modules_no_ext = [x.split('.')[0] for x in modules]

    for module in modules_no_ext:
        if module in sys.modules:
            importlib.reload(sys.modules[module])

    # check if code is runnable
    imports = get_imports(code)

    await install_imports(imports)
    defaultrunner.imports = imports
    mutually_exclusive_modules = ["gpanel", "pygame", "gamegrid"]
    mutually_exclusive_modules_in_code = [
        module for module in mutually_exclusive_modules if module in imports]

    if len(mutually_exclusive_modules_in_code) > 1:
        show_alert("error", "pyodide.mutex-modules", 3000, {
            "modules": ", ".join(mutually_exclusive_modules_in_code)
        })
        return

    debugger_exclusive_modules_in_code = mutually_exclusive_modules_in_code

    if debugger_exclusive_modules_in_code and "debug" in flags and flags["debug"]:
        show_alert("error", "pyodide.debugger-and-async", 3000, {
            "module": debugger_exclusive_modules_in_code[0]
        })
        return

    # run in debug mode if requested
    if "debug" in flags and flags["debug"]:
        code = convert_to_debug_code(code, "main.py")
        defaultrunner.set_filename("debug.py")
    else:
        defaultrunner.set_filename("main.py")

    # Setup Libraries
    if 'gturtle' in imports:
        defaultrunner.run('from turtle import mode \nmode("logo")')

    if 'gamegrid' in imports:
        await micropip.install("pygame-ce")
        await micropip.install("soundfile")
        await defaultrunner.loadAudioContext()
        await defaultrunner.loadCanvas("gamegrid", "gamegrid")
        await asyncio.sleep(0)

    if 'pygame' in imports:
        await defaultrunner.loadCanvas("pygame")
        await defaultrunner.loadAudioContext()
        await asyncio.sleep(0)

    if 'soundsystem' in imports:
        await micropip.install("pygame-ce")
        await micropip.install("soundfile")
        await defaultrunner.loadAudioContext()
        await asyncio.sleep(0)

    if 'rootRobot' in imports:
        defaultrunner.run('from rootRobot import resetPos \nresetPos()')

    # Asyncify pygame examples if pygame is used
    if 'pygame' in imports and "examples" in code:
        for pygame_example in pygame_example_list:
            if pygame_example in code:
                await patch_pygame_example(pygame_example)

    def asyncified_signal_handler(sig, frame):
        request_stop()

    original_signal_handler = signal.getsignal(signal.SIGINT)
    try:
        # run code
        async_required_libraries = [
            'gpanel', 'pygame', 'gamegrid', 'soundsystem']
        asyncify_user_code = any(
            lib in imports for lib in async_required_libraries)
        if asyncify_user_code:
            randomized_name = "is_async" in code
            asyncifier = Asyncifier(randomized_name=randomized_name)
            signal.signal(signal.SIGINT, asyncified_signal_handler)
            await defaultrunner.run_async(asyncifier.convert_to_async(code))
        else:
            await defaultrunner.run_async(code)
        # Handle event loops
        defaultrunner.set_filename("loop.py")
        if 'turtle' in imports or 'gturtle' in imports:
            defaultrunner.run('from turtle import * \nlisten()\ndone()')
        if 'gpanel' in imports:
            await defaultrunner.run_async('from gpanel import * \nawait mainloop()')
        if 'gamegrid' in imports:
            await defaultrunner.run_async('from gamegrid import * \nawait waitForGameLoop()')

    finally:
        # Cleanup Libraries
        signal.signal(signal.SIGINT, original_signal_handler)
        reset_stop()
        import turtle
        if 'gturtle' in imports:
            defaultrunner.run('from gturtle import reset \nreset()')
        elif turtle.turtle_used():
            defaultrunner.run('from turtle import reset \nreset()')
        if 'gpanel' in imports:
            defaultrunner.run('from gpanel import quit \nquit()')
        if 'pygame' in imports:
            defaultrunner.run('from pygame import quit \nquit()')
        if 'oxocard' in imports:
            defaultrunner.run(
                'from oxocard import reset \nreset()')
        if 'gamegrid' in imports:
            defaultrunner.run('from gamegrid import dispose \ndispose()')

        # kill all tasks
        defaultrunner.run(
            'from runner import kill_all_tasks \nkill_all_tasks()')
