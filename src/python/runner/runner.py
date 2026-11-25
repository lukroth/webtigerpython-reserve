
import ast
import asyncio
import importlib
import json
import math
import os
import re
import signal
import sys
import time
from friendly_traceback.core import FriendlyTraceback
from python_runner import PyodideRunner
from TigerPython import (addTPInputFunctions, addTPListFunctions,
                         addTPTypeChecks)
from TigerPythonJs import replaceTPloops
from .async_parser import Asyncifier, request_stop, reset_stop
from .overrides import (clean_raise_template, patch_bytesio,
                        patch_matplotlib, patch_pil, patch_pygame,
                        patch_pygame_example, patch_sqlite3,
                        pygame_example_list)
from friendly_traceback.core import FriendlyTraceback
import micropip
import friendly_traceback


asyncifier = None


# Import hook to process TigerPython syntax in imported modules
class TigerPythonFinder(importlib.abc.MetaPathFinder):
    """Custom import finder to process TigerPython syntax in imported .py files"""

    def find_spec(self, fullname, path, target=None):
        # Only intercept local .py files, not built-in or installed packages
        original_path = path
        if path is None:
            path = sys.path

        # Skip standard library and installed packages
        # Only process files in the current working directory or subdirectories
        cwd = os.getcwd()

        # When importing submodules (e.g., aa.formen), use just the last component
        # since path already points to the package directory
        # For top-level imports, use the full dotted path
        if original_path is not None:
            # We're inside a package, use just the module name (last component)
            module_name = fullname.split('.')[-1]
        else:
            # Top-level import, use full path
            module_name = fullname.replace('.', '/')

        # Check if this is a local file in the current directory
        for entry in path:
            # Skip empty entries and library paths
            if not entry:
                continue

            # Normalize path for comparison
            abs_entry = os.path.abspath(entry)

            # Only process files in or under the current working directory
            # Skip all library paths (site-packages, /lib, etc.)
            if not abs_entry.startswith(cwd):
                continue

            # Try to find the module as a .py file
            module_file = os.path.abspath(
                os.path.join(entry, module_name + '.py'))
            if os.path.exists(module_file):
                # Return our custom loader for the .py file
                return importlib.util.spec_from_loader(
                    fullname,
                    TigerPythonLoader(module_file),
                    origin=module_file,
                    is_package=False
                )

            # Also check if this is a package (directory with __init__.py)
            package_dir = os.path.abspath(os.path.join(entry, module_name))
            if os.path.isdir(package_dir):
                package_init = os.path.join(package_dir, '__init__.py')
                if os.path.exists(package_init):
                    # It's a package with __init__.py - use our loader
                    return importlib.util.spec_from_loader(
                        fullname,
                        TigerPythonLoader(package_init),
                        origin=package_init,
                        is_package=True
                    )
                else:
                    # It's a namespace package (directory without __init__.py)
                    # Return a basic spec that marks it as a package so submodules can be found
                    spec = importlib.util.spec_from_loader(
                        fullname,
                        None,
                        origin=package_dir,
                        is_package=True
                    )
                    spec.submodule_search_locations = [package_dir]
                    return spec

        return None


class TigerPythonLoader(importlib.abc.SourceLoader):
    """Custom loader that processes TigerPython syntax before executing"""

    # Registry of every module name loaded by ANY TigerPythonLoader instance.
    # Cleared at the end of each run.  Used by cleanup to ensure modules are
    # removed from sys.modules even when __file__ / __spec__ are missing or
    # were wiped by exec().
    _loaded_modules: set = set()

    def __init__(self, filename):
        self.filename = filename

    def get_filename(self, fullname):
        return self.filename

    def get_data(self, path):
        with open(path, 'rb') as f:
            return f.read()

    def get_source(self, fullname):
        """Read source and process TigerPython syntax"""
        with open(self.filename, 'r', encoding='utf-8') as f:
            source = f.read()

        processed_source = replaceTPloops(source)
        return processed_source

    def exec_module(self, module):
        """Execute the module with processed source"""
        # Track in registry so cleanup can remove this module from sys.modules
        # even if its __file__/__spec__ attributes are missing or get clobbered.
        TigerPythonLoader._loaded_modules.add(module.__name__)
        source = self.get_source(module.__name__)
        code = compile(source, self.filename, 'exec')
        exec(code, module.__dict__)


# Install the import hook
_tigerpython_finder = None


def install_import_hook():
    """Install the TigerPython import hook"""
    global _tigerpython_finder
    if _tigerpython_finder is None:
        _tigerpython_finder = TigerPythonFinder()
        # Insert at the beginning to have priority
        sys.meta_path.insert(0, _tigerpython_finder)


def remove_import_hook():
    """Remove the TigerPython import hook"""
    global _tigerpython_finder
    if _tigerpython_finder is not None and _tigerpython_finder in sys.meta_path:
        sys.meta_path.remove(_tigerpython_finder)
        _tigerpython_finder = None


def remove_async_calls(traceback: str):
    """removes async_parser calls from traceback"""
    return re.sub(r'[^\n]*async_parser[^\n]*\n[^\n]*\n', '', traceback)


class WTPRunner(PyodideRunner):
    def __init__(self, *, callback=None, source_code="", filename="main.py"):
        self.actual_filename = filename
        self.flags = dict()
        self.imports = []
        self._sqlite_patched = False
        self._pil_patched = False
        self._matplotlib_patched = False
        self._pygame_patched = False
        self._db_loaded_once = False
        self._pygame_patched_examples = False
        super().__init__(callback=None, source_code=source_code, filename=filename)

    def set_source_code(self, source_code):
        """Override to prevent writing TigerPython-processed code back to disk.

        The base Runner.set_source_code() writes source_code to self.filename.
        When code contains TigerPython syntax (e.g. 'repeat N:'), it is
        transformed to standard Python (e.g. 'for _ in range(N):') before
        being passed here.  Writing the transformed version would overwrite the
        user's original file in the Pyodide FS, which then gets synced back to
        IndexedDB and replaces the editor content with the processed code.

        We keep the in-memory caches (linecache, friendly_traceback) up-to-date
        so that tracebacks still display correctly without touching the file.
        """
        import linecache
        self.source_code = source_code
        linecache.cache[self.filename] = (
            len(self.source_code),
            None,
            [line + "\n" for line in self.source_code.splitlines()],
            self.filename,
        )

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
        # friendly_traceback.source_cache.Cache.add() (and python_runner's own
        # set_source_code()) stamp the linecache entry with a real mtime.
        # In multi-file mode self.filename may not correspond to an up-to-date
        # (or even non-empty) file on the Pyodide FS, since we deliberately
        # avoid writing the TigerPython-processed source back to disk. If the
        # entry has a real mtime, any later linecache.checkcache() call (e.g.
        # from friendly_traceback/stack_data building the simulated traceback)
        # will re-stat that file, find it stale/empty, and evict our injected
        # source - silently falling back to blank lines. Pinning mtime to
        # None marks the entry as synthetic, which linecache.checkcache()
        # always leaves alone (see CPython's linecache.checkcache).
        import linecache
        entry = linecache.cache.get(self.filename)
        if entry is not None:
            size, _mtime, lines, fullname = entry
            linecache.cache[self.filename] = (size, None, lines, fullname)

        try:
            fr = FriendlyTraceback(type(exc), exc, exc.__traceback__)
            fr.assign_generic()
            fr.assign_cause()
        finally:
            clean_raise_template()
        # Translate properties to FriendlyError interface
        tb = fr.info.get("simulated_python_traceback", "")
        info = fr.info.get("generic", "")
        why = fr.info.get("cause", "")
        what = fr.info.get("message", "")
        lang = fr.info.get("lang", "")
        name = type(exc).__name__
        user_start = 0
        tb = tb.replace(self.filename, self.actual_filename)
        tb = remove_async_calls(tb)
        tb_lines = tb.split("\n")
        # Use basename for robust filename matching (tracebacks may omit leading slash)
        base_filename = os.path.basename(self.actual_filename)
        # Find first line in traceback that involves code from the user
        # Accept either "/main.py", the configured filename, or just the basename.
        # Empty patterns are dropped: "" matches every line, which would make
        # the whole traceback - the runtime's own frames included - look like
        # user code and defeat the trimming entirely.
        user_patterns = [p for p in (
            "/main.py", f"/{self.actual_filename}", base_filename) if p and p != "/"]
        while (
            user_start < len(tb_lines)
            and not any(
                pattern in tb_lines[user_start] for pattern in user_patterns
            )
        ):
            user_start += 1
        # Find the final line that involves code from the user.
        user_end = user_start + 2
        while user_end < len(tb_lines) and (
            any(pattern in tb_lines[user_end]
                for pattern in user_patterns + [
                    f for f in os.listdir(defaultrunner.parent_wd) if f])
        ):
            user_end += 2
        where = "\n".join(
            tb_lines[user_start:min(user_end, len(tb_lines))]) or ""

        # Make workspace paths relative. The separator is stripped along with
        # the directory, otherwise "<cwd>/dings.py" becomes "/dings.py" while
        # the entry point arrives already relative as "main.py" - two spellings
        # of the same thing in one traceback.
        for prefix in (defaultrunner.parent_wd + "/", defaultrunner.parent_wd):
            where = where.replace(prefix, "")
            tb = tb.replace(prefix, "")

        # Use Regex to parse the line number from the selected traceback fragment.
        # Prefer a strict digits-only capture to avoid accidental non-numeric matches.
        try:
            # In case of runtime error - look for 'line N,'
            filename, lineno = re.findall(
                r'File "(.+?)", line (\d+)[,\n]', where)[-1]
            filename = filename.lstrip("/")
        except Exception:
            lineno = -1
            filename = "fail"

        if 'gpanel' in self.imports or 'pygame' in self.imports or 'gamegrid' in self.imports:
            # All errors are shifted due to the code patching by async_parser
            lineno = str(asyncifier.get_original_line_number(int(lineno)))
            where = asyncifier.replace_is_async_string(where)
            what = asyncifier.replace_is_async_string(what)
            why = asyncifier.replace_is_async_string(why)
            tb = asyncifier.replace_is_async_string(tb)

            # Use actual filename instead of hardcoded "main.py"
            program_path = self.actual_filename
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
                    filename=filename,
                )
            ),
            contentType="text/json",
        )

    async def provision(self, imports):
        '''Provision main-thread + worker-side host bridges (DOM/audio) and
        install any required micropip packages for the given imports.'''
        import host_bridge
        await host_bridge.provision(imports)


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


def convert_to_debug_code(pythonFilesContent, filename):
    import json
    # produce JSON mapping (no repr quoting)
    json_map = json.dumps(pythonFilesContent)
    code_to_debug = f'''
import json
from debugger import execute_code
init_code_map = json.loads({json_map!r})
execute_code(init_code_map, {filename!r})
'''
    print(code_to_debug)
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


async def run_async(code, pythonFilesContent, flags):
    '''
    Sets up the environment and runs the given code with the given flags.
    flags contains the following possible keys:
    - lang: the language to use for friendly_traceback
    - debug: whether to run in debug mode
    - vanillaPython: whether to use TigerPython features
    - filename: the name of the file being executed (defaults to main.py)
    '''

    # update flags
    flags = flags.to_py()

    filename = flags.get("filename", "main.py")
    if "lang" in flags:
        defaultrunner.set_lang(flags["lang"])
    defaultrunner.flags.update(flags)

    pythonFilesContent = pythonFilesContent.to_py()

    # Install import hook if not using vanilla Python (i.e., if TigerPython features are enabled)
    if not flags.get("vanillaPython", False):
        install_import_hook()

    # Change working directory to the directory of the file being executed
    defaultrunner.parent_wd = os.getcwd()
    if "/" in filename:
        file_dir = os.path.dirname(filename)
        if file_dir and os.path.exists(file_dir):
            os.chdir(file_dir)
            filename = os.path.basename(filename)

    # Ensure cwd is on the path for multi-file imports
    if "." not in sys.path:
        sys.path.append(".")

    global asyncifier

    # Reload any workspace modules so edits to them take effect on a rerun.
    modules = os.listdir()
    modules_no_ext = [x.split('.')[0] for x in modules]
    for module in modules_no_ext:
        if module in sys.modules:
            importlib.reload(sys.modules[module])

    # Snapshot current directory modules (used later for pygame.examples)
    modules = os.listdir()
    modules_no_ext = [x.split('.')[0] for x in modules]
    for module in modules_no_ext:
        if module in sys.modules:
            importlib.reload(sys.modules[module])

    if flags.get("imports"):
        defaultrunner.imports = flags.get("imports")
        await install_imports(defaultrunner.imports)

    mutually_exclusive_modules = ["gpanel", "pygame", "gamegrid"]
    mutually_exclusive_modules_in_code = [
        module for module in mutually_exclusive_modules if module in defaultrunner.imports
    ]

    if len(mutually_exclusive_modules_in_code) > 1:
        show_alert("error", "pyodide.mutex-modules", 3000, {
            "modules": ", ".join(mutually_exclusive_modules_in_code)
        })
        return

    if mutually_exclusive_modules_in_code and flags.get("debug"):
        show_alert("error", "pyodide.debugger-and-async", 3000, {
            "module": mutually_exclusive_modules_in_code[0]
        })
        return

    # Process TigerPython syntax for main code (imports get processed by hook)
    if not flags.get("vanillaPython", False):
        code = replaceTPloops(code)

    # Debug-mode wrapping
    if flags.get("debug"):
        if not flags.get("vanillaPython", False):
            pythonFilesContent = {
                name: replaceTPloops(content)
                for name, content in pythonFilesContent.items()
            }
        code = convert_to_debug_code(pythonFilesContent, filename)
        defaultrunner.set_filename("__wtp_debug__.py")
    else:
        defaultrunner.actual_filename = filename
        defaultrunner.set_filename(filename)

    # Provision host bridges (DOM shim + audio) and any micropip installs
    # required by the imported libraries. Handshake completes before we
    # continue; no timestamp polling needed.
    await defaultrunner.provision(defaultrunner.imports)

    # Setup Libraries
    if 'gturtle' in defaultrunner.imports:
        defaultrunner.run('from turtle import mode \nmode("logo")')

    if 'rootRobot' in defaultrunner.imports:
        defaultrunner.run('from rootRobot import resetPos \nresetPos()')

    if 'xBot' in defaultrunner.imports:
        defaultrunner.run('from xBot import resetPos \nresetPos()')

    # Asyncify pygame examples if pygame is used and examples are referenced
    if 'pygame' in defaultrunner.imports and "examples" in code:
        for pygame_example in pygame_example_list:
            if pygame_example in code:
                patch_pygame_example(pygame_example)

    if 'database1' in defaultrunner.imports:
        await micropip.install("sqlite3")

    # SIGINT handler for asyncified code
    def asyncified_signal_handler(sig, frame):
        request_stop()

    original_signal_handler = signal.getsignal(signal.SIGINT)
    try:
        # Determine whether to asyncify user's code
        async_required_libraries = [
            'gpanel', 'pygame', 'gamegrid', 'soundsystem']
        asyncify_user_code = any(
            lib in defaultrunner.imports for lib in async_required_libraries)
        if asyncify_user_code:
            randomized_name = "is_async" in code
            asyncifier = Asyncifier(randomized_name=randomized_name)
            signal.signal(signal.SIGINT, asyncified_signal_handler)
            asyncified_code = asyncifier.convert_to_async(code)
            # renaming filename, undoing this rename after execution
            # this is done to prevent syncing back converted asyncified code
            # and prevent friendly traceback from throwing an error
            defaultrunner.set_filename(filename.rsplit(
                "/", 1)[0] + "/__wtp_runfile__.py")
            await defaultrunner.run_async(asyncified_code)
        else:
            await defaultrunner.run_async(code)

        # After main code: event loops / mainloops
        defaultrunner.set_filename("__wtp_loop__.py")
        if 'turtle' in defaultrunner.imports or 'gturtle' in defaultrunner.imports:
            defaultrunner.run('from turtle import * \nlisten()\ndone()')
        if 'gpanel' in defaultrunner.imports:
            await defaultrunner.run_async('from gpanel import * \nawait mainloop()')
        if 'gamegrid' in defaultrunner.imports:
            await defaultrunner.run_async('from gamegrid import * \nawait waitForGameLoop()')

    finally:
        # Cleanup Libraries and environment
        signal.signal(signal.SIGINT, original_signal_handler)
        reset_stop()

        # Remove import hook to avoid issues on next run
        remove_import_hook()

        # Remove every module loaded by TigerPythonLoader from sys.modules
        _tp_loaded = TigerPythonLoader._loaded_modules.copy()
        TigerPythonLoader._loaded_modules.clear()
        for _mname in _tp_loaded:
            sys.modules.pop(_mname, None)

        # Snapshot sys.modules to clean up runtime libs
        actually_imported = set(sys.modules.keys())

        if 'gturtle' in actually_imported:
            defaultrunner.run('from gturtle import reset \nreset()')
        elif 'turtle' in actually_imported:
            defaultrunner.run('from turtle import reset \nreset()')
        if 'gpanel' in actually_imported:
            defaultrunner.run('from gpanel import quit \nquit()')
        if 'pygame' in actually_imported:
            defaultrunner.run('from pygame import quit \nquit()')
        if 'oxocard' in actually_imported:
            defaultrunner.run('from oxocard import reset \nreset()')
        if 'gamegrid' in actually_imported:
            defaultrunner.run('from gamegrid import dispose \ndispose()')

        # kill all tasks
        defaultrunner.run(
            'from runner import kill_all_tasks \nkill_all_tasks()')
        # Restore original working directory
        os.chdir(defaultrunner.parent_wd)
