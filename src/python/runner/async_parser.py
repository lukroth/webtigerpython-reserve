import ast
import asyncio
import contextlib
import inspect
import os
import random
import re
import string
import time
import traceback
from typing import Any, Awaitable, Callable, Mapping

# import regex


"""
Libcst will import a native version which is not compatible
with the browser. The env variable has to be set to "pure"
before importing it which imports a web-compatible parser.
"""
os.environ["LIBCST_PARSER_TYPE"] = "pure"
import libcst as cst  # nopep8

# Every how many function calls asyncio.sleep should be called
# to let the event loop execute pixijs render functions
AUTO_RENDER = True
REPAINT = False
functions_called = 0

functions_with_asyncio_before = set()

functions_with_asyncio_after = set()

functions_loaded_pygame = False
functions_loaded_gpanel = False
functions_loaded_gamegrid = False


def load_asyncio_functions():
    global functions_with_asyncio_before, functions_with_asyncio_after, functions_loaded_pygame, functions_loaded_gpanel, functions_loaded_gamegrid
    if not functions_loaded_pygame:
        try:
            import pygame
        except:
            pass
        else:
            functions_with_asyncio_before |= set([
                pygame.display.init,
                pygame.display.get_driver,
                pygame.display.get_wm_info,
                pygame.display.get_surface,
                pygame.display.get_active,
                pygame.display.get_window_size,
                pygame.event.get,
                pygame.event.pump,
                pygame.event.wait,
                pygame.event.peek,
                pygame.event.clear,
                pygame.event.set_blocked,
                pygame.event.set_allowed,
                pygame.event.set_grab,
                pygame.event.post,
            ])

            functions_with_asyncio_after |= set([
                pygame.display.init,
                pygame.display.set_mode,
                pygame.display.flip,
                pygame.display.update,
                pygame.display.quit,
                pygame.init
            ])
            functions_loaded_pygame = True
    if not functions_loaded_gamegrid:
        try:
            from gamegrid.gamegrid import GameGrid
        except:
            pass
        else:
            functions_with_asyncio_after |= set([
                GameGrid.show,
                GameGrid._act,
            ])
            functions_loaded_pygame = True

    if not functions_loaded_gpanel:
        try:
            from time import sleep

            import gpanel
            functions_with_asyncio_before |= set([
                gpanel.delay,
                gpanel.getKey,
                gpanel.getKeyCode,
            ])
            functions_with_asyncio_after |= set([
                sleep,
                gpanel.delay,
            ])

            functions_loaded_gpanel = True
        except:
            pass


def set_repaint(val: bool):
    global REPAINT
    REPAINT = val


def set_autorender(val: bool):
    global AUTO_RENDER
    AUTO_RENDER = val


ASYNCIFY = True


def set_asyncify(val: bool):
    global ASYNCIFY
    ASYNCIFY = val


def get_asyncify():
    global ASYNCIFY
    return ASYNCIFY


STOP_REQUESTED = False


def request_stop():
    global STOP_REQUESTED
    STOP_REQUESTED = True


def reset_stop():
    global STOP_REQUESTED
    STOP_REQUESTED = False


def stop_requested():
    """Whether the user has asked the running program to stop.

    is_async() below raises KeyboardInterrupt on this, but that only covers
    calls the asyncifier wrapped in the *user's* code. The event loops a
    program parks in afterwards (gpanel's mainloop, gamegrid's
    waitForGameLoop) are library code and have to check this themselves,
    otherwise stop is recorded and then never acted on.
    """
    return STOP_REQUESTED


async def is_async(func: Callable, *args, **kwargs):
    """
    Makes sure the given function
    is awaited if it's an asynchronous
    function and normally executed otherwise.

    Additionally ensures print statements are flushed
    so that print statements are correctly logged
    to the browser console.
    """
    global functions_called
    global functions_with_asyncio_before, functions_with_asyncio_after
    global REPAINT, AUTO_RENDER
    functions_called += 1
    # check for any tasks that have errored out
    if STOP_REQUESTED:
        raise KeyboardInterrupt

    if _any_task_in_error:
        for v in _tasks_errors.values():
            if v and not isinstance(v, asyncio.CancelledError):
                raise v
    # gpanel repainting
    if not AUTO_RENDER:
        if REPAINT:
            REPAINT = False
            await asyncio.sleep(0.01)
        res = func(*args, **kwargs)
        if isinstance(res, Awaitable):
            res = await res
        return res
    elif func in functions_with_asyncio_before:
        await asyncio.sleep(0)
    if func is time.sleep:
        func = asyncio.sleep
    if ASYNCIFY and hasattr(func, "__async_version__"):
        if hasattr(func, "__self__"):
            asnyc_version_args = func.__self__, *args
        else:
            asnyc_version_args = args
        res = await func.__async_version__(*asnyc_version_args, **kwargs)
        if func in functions_with_asyncio_after:
            await asyncio.sleep(0)
        return res
    elif inspect.iscoroutinefunction(func):
        res = await func(*args, **kwargs)
        if func in functions_with_asyncio_after:
            await asyncio.sleep(0)
        return res
    else:
        if func is print:
            # correctly flushes print statements so that each print statement is printed on the browser as intended
            kwargs["flush"] = True
        res = func(*args, **kwargs)
        if func in functions_with_asyncio_after:
            await asyncio.sleep(0)
        return res


_tasks_errors = dict()
_any_task_in_error = False


def run_as_task(func: Callable, *args, **kwargs):
    """
    Runs the given function as a task in the asyncio event loop.
    """
    if not inspect.iscoroutinefunction(func) and not hasattr(func, "__async_version__"):
        raise ValueError(
            "Cannot run a non-async (blocking) function as a task. Either make the function async, or use the async_parser to create an async version of the function.")

    async def exception_logger(awaitable):
        global _any_task_in_error
        try:
            res = await awaitable
            _tasks_errors.pop(asyncio.current_task(), None)
            return res
        except Exception as e:
            if not isinstance(e, asyncio.CancelledError):
                from . import runner
                serialized_e = runner.defaultrunner.serialize_traceback(
                    e, asyncifier)
                _tasks_errors[asyncio.current_task()] = e
                _any_task_in_error = True
                raise e

    task = asyncio.get_running_loop().create_task(
        exception_logger(is_async(func, *args, **kwargs)))
    _tasks_errors[task] = None
    return task


def kill_task(task):
    """
    Kills the given task if it is currently running.
    """
    global _any_task_in_error
    task.cancel()
    _tasks_errors.pop(task, None)
    _any_task_in_error = any(_tasks_errors.values())


def kill_all_tasks():
    """
    Kills all tasks that are currently running.
    """
    global _any_task_in_error
    for task in _tasks_errors:
        task.cancel()
    notifyAll()
    asyncio.get_event_loop().run_forever()
    _tasks_errors.clear()
    _any_task_in_error = False


_tasks_notified = dict()


def notifyAll():
    for event in _tasks_notified.values():
        event.set()
    _tasks_notified.clear()


async def wait():
    try:
        event = asyncio.Event()
        _tasks_notified[asyncio.current_task()] = event
        while not event.is_set():
            with contextlib.suppress(asyncio.TimeoutError):
                await asyncio.wait_for(event.wait(), 0.1)
            await is_async(lambda: None)  # check for errors in other tasks
    finally:
        _tasks_notified.pop(asyncio.current_task(), None)

# disable asyncify, and keep previous state to restore it


class NoAsyncify:
    def __enter__(self):
        global ASYNCIFY
        self.previous_state = ASYNCIFY
        ASYNCIFY = False
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        global ASYNCIFY
        ASYNCIFY = self.previous_state
        return False


class Asyncifier():
    def __init__(self,
                 randomized_name=False,
                 randomized_async_function_prefix=True,
                 add_import=True,
                 asyncify_outside_functions=True):
        load_asyncio_functions()
        self.add_import = add_import
        self.asyncify_outside_functions = asyncify_outside_functions
        self.patched_to_original_line_number_mapping = None
        self.original_to_patched_line_number_mapping = None
        if randomized_name:
            self.is_async_name = (
                "is_async_"
                + "".join(random.choices(string.ascii_lowercase, k=4))
            )
        else:
            self.is_async_name = "is_async"
        if randomized_async_function_prefix:
            self.async_function_prefix = (
                "async_"
                + "".join(random.choices(string.ascii_lowercase, k=4))
            )
        else:
            self.async_function_prefix = "async"

    def convert_to_async(self, code):
        """
        Wraps every function call of the given code in a call to
        `is_async`. Allows for execution of async functions without
        having to use the `await` keyword.
        Keeps whitespace and formatting intact.
        """
        try:
            tree = cst.parse_module(code)
        except Exception as e:
            # if the code is invalid, return the code without any changes
            # syntax errors will be caught by the interpreter
            self.patched_to_original_line_number_mapping = None
            self.original_to_patched_line_number_mapping = None
            print(f"Error parsing code: {e}")
            return code
        # obtain line numbers metadata
        metadata_annotated_tree = cst.metadata.MetadataWrapper(
            tree, unsafe_skip_copy=True)
        original_line_annotator = LineNumberAnnotator()
        metadata_annotated_tree.visit(original_line_annotator)

        transformer = AsyncTransformer(
            async_function_prefix=self.async_function_prefix,
            is_async_name=self.is_async_name,
            add_import=self.add_import,
            asyncify_outside_functions=self.asyncify_outside_functions
        )
        new_tree = tree.visit(transformer)

        patched_line_annotator = LineNumberAnnotator()
        metadata_annotated_tree = cst.metadata.MetadataWrapper(
            new_tree, unsafe_skip_copy=True)
        metadata_annotated_tree.visit(patched_line_annotator)

        original_to_patched_line_number_mapping = {}
        patched_to_original_line_number_mapping = {}

        for patched_node, patched_line_number in patched_line_annotator.line_numbers.items():
            # find the original node that corresponds to the patched node, in case it was modified
            node_to_find = transformer.modified_nodes.get(
                patched_node, patched_node)
            if node_to_find in original_line_annotator.line_numbers:
                original_line_number = original_line_annotator.line_numbers[node_to_find]
                patched_to_original_line_number_mapping[patched_line_number] = original_line_number
                original_to_patched_line_number_mapping[original_line_number] = original_to_patched_line_number_mapping.get(
                    original_line_number, []) + [patched_line_number]

        self.patched_to_original_line_number_mapping = patched_to_original_line_number_mapping
        self.original_to_patched_line_number_mapping = original_to_patched_line_number_mapping

        return new_tree.code

    def replace_is_async_string(self, content: str):
        """
        Takes a piece of code as a string and cleans out any references
        to `await is_async` and patched async function calls calls. Used for cleaning out traceback errors.
        """
        # First rule: Replace await is_async(f, arg1, arg2) with f(arg1, arg2)
        optional_async_function_prefix_pattern = r"(?:" + \
            self.async_function_prefix + r"_)?"
        pattern = r"\(await " + self.is_async_name + r"\s*\(" + \
            optional_async_function_prefix_pattern + \
            r"([\w\.]+)(, .+)*\)\)"
        old_content = ""  # iterate to a fixed point
        while old_content != content:
            old_content = content
            matches = re.finditer(pattern, content)
            for m in matches:
                if m is None:
                    continue
                try:
                    before = m.group(0)
                    func = m.group(1)
                    args = m.group(2)
                except IndexError:
                    continue
                if args is None:
                    content = content.replace(before, func + "()")
                else:
                    # TODO: re-attempt importing the regex module and use this to remove extra parentheses
                    # split_args = regex.findall(r", \(((?>[^\(\)]+|(?R))*)\)", args)
                    # content = content.replace(before, f"{func}({', '.join(split_args)})")
                    args = args.lstrip(", ")
                    content = content.replace(before, f"{func}({args})")

        # Second Rule: Replace async function definitions like `async def async_foo` with `def foo`
        pattern = r"async def " + self.async_function_prefix + r"_(\w+)"

        def remove_async_function_def(match):
            return f"def {match.group(1)}"
        content, _ = re.subn(pattern, remove_async_function_def, content)

        # Third Rule: Remove any standalone references to patched async functions, e.g. in the what part of the traceback. Replaces `async_foo` with `foo`
        pattern = self.async_function_prefix + r"_(\w+)"

        def remove_async_prefix(match):
            return match.group(1)
        content, _ = re.subn(pattern, remove_async_prefix, content)


        # Fourth Rule: Remove any lines in the is_async stack frame
        pattern = r'  File ".*?", line \d+, in is_async\n\s+.*?(?:\n|\Z)'

        def remove_file_line_pattern(text):
            return re.subn(pattern, '', text)

        content, _ = remove_file_line_pattern(content)

        return content

    def get_original_line_number(self, patched_line_number):
        if self.patched_to_original_line_number_mapping is None:
            return patched_line_number
        return self.patched_to_original_line_number_mapping.get(patched_line_number, None)

    def get_patched_line_number(self, original_line_number):
        if self.original_to_patched_line_number_mapping is None:
            return original_line_number
        return self.original_to_patched_line_number_mapping.get(original_line_number, None)


class LineNumberAnnotator(cst.CSTVisitor):
    METADATA_DEPENDENCIES = (cst.metadata.PositionProvider,)

    def __init__(self):
        super().__init__()
        self.line_numbers = {}

    def on_visit(self, node):
        pos = self.get_metadata(cst.metadata.PositionProvider, node)
        self.line_numbers[node] = pos.start.line
        return super().on_visit(node)


class AsyncTransformer(cst.CSTTransformer):
    def __init__(
        self,
        *,
        function_name="is_async",
        module_name="runner",
        is_async_name="is_async",
        async_function_prefix="async",
        add_import=True,
        asyncify_outside_functions=True
    ) -> None:
        self.function_name = function_name
        self.module_name = module_name
        self.add_import = add_import
        self.is_async_name = is_async_name
        self.async_function_prefix = async_function_prefix
        self.asyncify_outside_functions = asyncify_outside_functions
        self.current_function_depth = 0
        self.modified_nodes = {}

    def on_leave(self, original: cst.CSTNode, updated: cst.CSTNode):
        """
        Called when a node is left. If the node is a function definition,
        it will be replaced with an async version of the function.
        """
        res = super().on_leave(original, updated)
        if updated not in self.modified_nodes:
            self.modified_nodes[updated] = original
        return res

    def visit_Module(self, node: cst.Module):
        """
        Inserts the is_async function at the very top of
        the module. If a randomized_name is specified,
        it is imported with the random alias.
        """
        if self.add_import:
            if self.is_async_name == self.function_name:
                import_node = cst.ImportFrom(
                    module=cst.Name(self.module_name),
                    names=[cst.ImportAlias(name=cst.Name(self.function_name))],
                )
            else:
                import_node = cst.ImportFrom(
                    module=cst.Name(self.module_name),
                    names=[
                        cst.ImportAlias(
                            name=cst.Name(self.function_name),
                            asname=cst.AsName(
                                name=cst.Name(self.is_async_name)),
                        )
                    ],
                )
            node.body.insert(0, cst.SimpleStatementLine(body=[import_node]))
        return node

    def leave_Call(self, orig: cst.Call, updated: cst.Call):
        """
        Wraps every function call with `is_async`. A function
        `foo(a, b)` is turned into `is_async(foo, a, b)`.
        """
        if self.current_function_depth == 0 and not self.asyncify_outside_functions:
            return orig
        new_args = []
        for arg in [cst.Arg(value=updated.func)] + list(updated.args):
            if isinstance(arg.value, cst.GeneratorExp):
                old_lpar = arg.value.lpar or []
                old_rpar = arg.value.rpar or []
                new_arg = arg.value.with_changes(
                    lpar=list(old_lpar) + [cst.LeftParen()],
                    rpar=list(old_rpar) + [cst.RightParen()])
                new_args.append(cst.Arg(value=new_arg))
            else:
                new_args.append(arg)
        new_node = cst.Await(
            expression=updated.with_changes(
                func=cst.Name(self.is_async_name),
                args=new_args,
            ),
            lpar=[cst.LeftParen()],
            rpar=[cst.RightParen()]
        )
        return orig.deep_replace(orig, new_node)

    def leave_Await(self, orig: cst.Await, updated: cst.Await):
        """
        Ensures functions that already get awaited don't result in an
        error because the return type also gets awaited.
        """
        return orig.deep_replace(orig, updated.expression)

    def visit_FunctionDef(self, node: cst.FunctionDef):
        """
        Keeps track of the current function depth to determine
        if the current code is nested inside of a function.
        """
        self.current_function_depth += 1
        return node

    def leave_FunctionDef(self, orig: cst.FunctionDef, updated: cst.FunctionDef):
        self.current_function_depth -= 1
        if updated.name.value == "__init__":  # init function cannot be async
            return orig

        # for any other function, create an async version of it
        non_async_version = orig
        async_version = updated.with_changes(
            asynchronous=cst.Asynchronous(),
            name=cst.Name(f"{self.async_function_prefix}_{updated.name.value}")
        )
        self.modified_nodes[async_version] = non_async_version
        # monkey patch the async version as an attribute of the non-async version
        async_version_assignment = cst.SimpleStatementLine(body=[cst.Assign(
            targets=[cst.AssignTarget(target=cst.Attribute(
                value=non_async_version.name,
                attr=cst.Name("__async_version__")
            ))],
            value=cst.Name(
                f"{self.async_function_prefix}_{updated.name.value}")
        )])
        return cst.Module(body=[non_async_version, async_version, async_version_assignment])


"""
#########################################################

TESTING

#########################################################
"""


class TestHandler:
    def __init__(self):
        self.passed = 0  # tests passed
        self.total = 0  # total # of tests
        pass

    def create_transformer(self) -> AsyncTransformer:
        return AsyncTransformer()

    def test_with_transformer(self, code: str) -> AsyncTransformer:
        tree = ast.parse(code)
        transformer = self.create_transformer()
        transformer.visit(tree)
        return transformer

    def test_code(self, code: str, expected: str) -> bool:
        try:
            self.total += 1
            asyncifier = Asyncifier(randomized_async_function_prefix=False)
            actual = asyncifier.convert_to_async(code)
            # makes the formatting be equal for both
            ast_actual = ast.unparse(ast.parse(actual))
            ast_expected = ast.unparse(ast.parse(expected))
            if not ast_actual == ast_expected:
                # The \033[XXm stuff is just fancy colorful printing
                print(
                    f"\033[31m\n⌦ TEST FAILED\033[0m\ncode =\n\033[33m{code}\033[0m\nexpected =\n\033[32m{ast_expected}\033[0m\ngot =\n\033[31m{ast_actual}\033[0m"
                )
                return False
            self.passed += 1
            return True
        except Exception as e:
            print(
                f"\033[31m\n⌦ TEST FAILED\033[0m\ncode =\n\033[33m{code}\033[0m\nerror = \033[31m{e}\033[0m"
            )
            print(traceback.format_exc())
            return False

    async def test_execution(self, code: str, variable: str, expected: Any) -> bool:
        """
        Parses a string of code, wraps it in `is_async` calls and
        tests if the result of the variable in the given code is the
        expected value.
        """
        self.total += 1
        try:
            asyncifier = Asyncifier(
                add_import=False, randomized_async_function_prefix=False)
            actual = asyncifier.convert_to_async(code)
            loc = await self._execute(actual)
            if loc[variable] == expected:
                self.passed += 1
                return True
            print(
                f"\033[31m\n⌦ TEST FAILED\033[0m\ncode =\n\033[33m{code}\033[0m\033[0m\nexpected [{variable}]\t= \033[32m{expected}\033[0m\ngot\t\t= \033[31m{loc[variable]}\033[0m"
            )
            return False
        except KeyError as e:
            print(
                f"\033[31m\n⌦ TEST FAILED\033[0m\ncode =\n\033[33m{code}\033[0m\nkey error = \033[31m{e}\033[0m"
            )
            print(traceback.format_exc())
            return False
        except Exception as e:
            print(
                f"\033[31m\n⌦ TEST FAILED\033[0m\ncode =\n\033[33m{code}\033[0m\nerror = \033[31m{e}\033[0m"
            )
            print(traceback.format_exc())
            return False

    async def benchmark(self, code: str, iterations: int):
        """
        Parses a string of code, wraps it in `is_async` calls
        and then performs a timed benchmark for the given amount of iterations.
        """
        if iterations <= 0:
            raise TypeError("iterations must be >0")
        try:
            asyncifier = Asyncifier(
                add_import=False, randomized_async_function_prefix=False)
            actual = asyncifier.convert_to_async(code)

            start = time.time_ns()
            for _ in range(iterations):
                await self._execute(code)
            standard_execution_time = time.time_ns() - start

            start = time.time_ns()
            for _ in range(iterations):
                await self._execute(actual)
            modified_execution_time = time.time_ns() - start

            standard_run = round(standard_execution_time / 1e6 / iterations, 3)
            modified_run = round(modified_execution_time / 1e6 / iterations, 3)

            print(
                f"\033[34m\n» BENCHMARK\033[0m\ncode =\n\033[33m{code}\033[0m\nstandard = {standard_run}ms/run\nmodified = {modified_run}ms/run ({round(modified_run / standard_run, 1)}x)"
            )

        except Exception as e:
            print(
                f"\033[31m\n⌦ BENCHMARK FAILED\033[0m\ncode =\n\033[33m{code}\033[0m\nerror = \033[31m{e}\033[0m"
            )
            print(traceback.format_exc())

    async def _execute(self, code: str) -> Mapping[str, Any]:
        """
        Executes code and allows for top level awaits.
        Incase of async code, it awaits the code.
        Returned value is the mapping of local variables existing
        at the end of the code execution.
        """
        loc = {}
        glob = {"is_async": is_async}
        compiled = compile(
            code, "test_execution", "exec", ast.PyCF_ALLOW_TOP_LEVEL_AWAIT
        )
        result = eval(compiled, glob, loc)
        while isinstance(result, Awaitable):
            result = await result
        return loc


async def test_all():
    t = TestHandler()

    # Tests to make sure code is formatted correctly
    t.test_code("foo()", "from runner import is_async\nawait is_async(foo)")
    t.test_code(
        "print('test')", "from runner import is_async\nawait is_async(print, 'test')"
    )
    t.test_code(
        "print('test', end='')",
        "from runner import is_async\nawait is_async(print, 'test', end='')",
    )
    t.test_code(
        "foo()()", "from runner import is_async\nawait is_async(await is_async(foo))"
    )
    t.test_code(
        "[print][0]('test')",
        "from runner import is_async\nawait is_async([print][0], 'test')",
    )
    t.test_code(
        "def foo():\n\tprint('test')",
        "from runner import is_async\nasync def foo():\n\tawait is_async(print, 'test')",
    )
    t.test_code(
        "class Foo:\n\tdef bar():\n\t\t...",
        "from runner import is_async\nclass Foo:\n\tasync def bar():\n\t\t...",
    )

    # Tests for functionality. NOTE: exec is executed here. Be careful what you test
    await t.test_execution("def foo():\n\treturn 5\nx=foo()", "x", 5)
    await t.test_execution("def foo():\n\treturn 1\nx=[foo][0]()", "x", 1)
    await t.test_execution(
        "def foo():\n\treturn 1\ndef bar(yes):\n\tglobal foo\n\tif yes:\n\t\treturn foo\nx = bar(True)()",
        "x",
        1,
    )

    # Benchmarks to test how much of a performance loss is_async results in
    print("RUNNING BENCHMARKS")
    await t.benchmark("for i in range(1000000):\n\tmax(1, 5)", 10)
    await t.benchmark("def foo():\n\treturn 5\nfor i in range(100000):\n\tfoo()", 100)
    await t.benchmark("def foo():\n\treturn 5\nfor i in range(1000000):\n\tfoo()", 10)

    print(
        f"---\nPassed:\t\t{t.passed} ({round(100 * t.passed / t.total)}%)\nTotal Tests:\t{t.total}\n---"
    )


if __name__ == "__main__":
    sample = """
class Foo:
    def __init__(self):
        ...
"""
    asyncifier = Asyncifier(randomized_async_function_prefix=False)
    print(asyncifier.convert_to_async(sample))
    asyncio.run(test_all())

    # print(replace_is_async_string("await is_async(foo)"))
    # print(replace_is_async_string("await is_async(foo, 2, 3)"))
    # print(replace_is_async_string("await is_async(foo, *args)"))
    # print(replace_is_async_string("await is_async(foo, bar('test1'))"))
    # print(replace_is_async_string("await is_async(foo, bar('test2'), 3)"))
    # print(replace_is_async_string("await is_async(foo, bar(1, 2))"))
    # print(replace_is_async_string("await is_async(foo, bar(1, 2), 3)"))
    # print(
    #     replace_is_async_string(
    #         "if True: await is_async(foo, bar(1, 2), 3)\nelse: await is_async(foo)"
    #    )
    # )
    print(asyncifier.replace_is_async_string(
        "await is_async(foo, await is_async(test, 5, 3), \"hello, there\")"))
