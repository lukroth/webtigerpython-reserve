import bdb
import types
import dis
import inspect
import sys
from runner.runner import defaultrunner

# Mapping of type names to consistent representation
TYPE_NAME_MAP = {
    "string": "str",
    "str": "str",
    "int": "int",
    "integer": "int",
    "list": "list",
    "dict": "dict",
    "tuple": "tuple",
    "set": "set",
    "frozenset": "frozenset",
    "float": "float",
    "bool": "bool",
}

hide_dict_keys = ['__module__', '__builtins__', 'globals', 'locals', 'flags', 'modules',
                  'modules_no_ext', 'formatted_return_value', '__dict__', '__weakref__', '__doc__']

seen_objects = {}


def consistent_type_name(obj):
    type_name = type(obj).__name__
    return TYPE_NAME_MAP.get(type_name, type_name)


def is_called_in_exception_handling():
    """
    Returns True if the function is called during exception handling, False otherwise.
    """
    # Get the current exception info
    exc_info = sys.exc_info()

    # If exc_info returns a tuple where the first element is not None,
    # it indicates that there is an active exception being handled.
    return exc_info[0] is not None

# Necessary to represent complex objects without causing the debugger to hang
def is_user_module_name(modname: str) -> bool:
    # Very simple heuristic: exclude core/builtins, treat everything else as “user-ish”
    if modname in ('builtins', '__builtin__'):
        return False
    if modname.startswith('sys') or modname.startswith('importlib'):
        return False
    return True

def process_value(value, parent_key=None):
    '''
    Format the value for display in the debugger.
    If an object is already seen, return a reference to it.
    '''
    obj_id = id(value)

    if obj_id in seen_objects and isinstance(value, (list, tuple, dict, set, frozenset)):
        original_key = seen_objects[obj_id]
        return {
            'value': original_key,
            'type': "reference",
            'id': obj_id
        }

    if parent_key is not None:
        seen_objects[obj_id] = parent_key

    if isinstance(value, type) and is_user_module_name(value.__module__):
        return {
            'value': [
                {
                    "key": name,
                    "value": process_value(member, f"{parent_key}['{name}']"),
                    "type": consistent_type_name(member),
                }
                for name, member in value.__dict__.items()
                if name not in hide_dict_keys
            ],
            'type': "class",
            'id': obj_id
        }
    elif hasattr(value, '__dict__') and is_user_module_name(type(value).__module__):
        instance_attrs = {
            attr: process_value(
                getattr(value, attr), f"{parent_key}.{attr}" if parent_key else attr)
            for attr in value.__dict__ if not attr.startswith('_')
        }
        return {
            'value': instance_attrs,
            'type': "instance",
            'id': obj_id,
            'class_name': type(value).__name__
        }
    elif isinstance(value, list):
        return {
            'value': [process_value(item, f"{parent_key}[{i}]") for i, item in enumerate(value)],
            'type': "list",
            'id': obj_id
        }
    elif isinstance(value, tuple):
        return {
            'value': [process_value(item, f"{parent_key}[{i}]") for i, item in enumerate(value)],
            'type': "tuple",
            'id': obj_id
        }
    elif isinstance(value, dict):
        return {
            'value': [
                {
                    'key': safe_repr(k),
                    'key_type': consistent_type_name(k),
                    'value': process_value(v, f"{parent_key}['{k}']"),
                    'type': consistent_type_name(v)
                }
                for k, v in value.items()
            ],
            'type': "dict",
            'id': obj_id
        }
    elif isinstance(value, (set, frozenset)):
        return {
            'value': [process_value(item, f"{parent_key}[{i}]") for i, item in enumerate(value)],
            'type': consistent_type_name(value),
            'id': obj_id
        }
    elif isinstance(value, types.FunctionType):
        return {
            'value': [
                {
                    'key': safe_repr(k),
                    'value': process_value(v.default) if v.default is not inspect._empty else process_value(None),
                    'type': consistent_type_name(v.default) if v.default is not inspect._empty else "parameter"
                } for k, v in inspect.signature(value).parameters.items()
            ],
            'type': consistent_type_name(value),
            'id': obj_id,
            'key': value.__name__
        }
    else:
        return {
            'value': safe_repr(value),
            'type': consistent_type_name(value),
            'id': obj_id
        }


def referenced_names(code):
    '''
    Every variable name the given code object loads, stores or deletes.
    '''
    names = set()
    for instr in dis.get_instructions(code):
        if not instr.opname.startswith(('LOAD', 'STORE', 'DELETE')):
            continue
        if isinstance(instr.argval, tuple):
            names.update(instr.argval)
        elif isinstance(instr.argval, str):
            names.add(instr.argval)
    return names


def print_variables(frame):
    '''
    Iterate through the local variables in the given frame and return a dictionary of their names and values.
    '''
    propagate_mutable_objects(frame)  # Ensure mutable objects are propagated

    global seen_objects
    seen_objects = {}

    local_vars = frame.f_locals
    active_vars = referenced_names(frame.f_code)

    # Inside a function, show what the function actually declares: its
    # parameters and every name it assigns. Selecting by the names the bytecode
    # mentions used to drop some of them (see referenced_names), and selecting
    # by f_locals alone would show the mutables propagate_mutable_objects()
    # injects from outer frames. At module level there is nothing declared to
    # go on, and f_locals is f_globals, so the bytecode filter still applies.
    code = frame.f_code
    declared_vars = set(code.co_varnames + code.co_cellvars + code.co_freevars)
    in_function = frame.f_locals is not frame.f_globals

    displayed_vars = {
        var_name: value
        for var_name, value in local_vars.items()
        if (var_name in declared_vars if in_function else var_name in active_vars)
        and not var_name.startswith('_')
        and not isinstance(value, types.BuiltinMethodType)
    }

    global_displayed_vars = {
        var_name: value
        for var_name, value in frame.f_globals.items()
        if var_name in active_vars
        and not var_name.startswith('_')
        and not isinstance(value, (types.ModuleType, types.FunctionType, types.MethodType, types.BuiltinMethodType))
    }

    filtered_global_vars = {
        var_name: process_value(value, var_name)
        for var_name, value in global_displayed_vars.items()
    }

    seen_objects = {}

    filtered_vars = {
        var_name: process_value(value, var_name)
        for var_name, value in displayed_vars.items()
    }

    stack_depth = len(inspect.stack())
    function_name = frame.f_code.co_name

    return stack_depth, function_name, filtered_vars, filtered_global_vars


def safe_repr(obj):
    '''
    Return a representation of the variable that is safe for sending over to the main javascript thread.
    '''
    try:
        if isinstance(obj, (int, float, bool, type(None))):
            return obj
        elif isinstance(obj, str):
            return obj  # Return the string as-is, no additional quotes
        elif isinstance(obj, (list, dict, tuple, set, frozenset)):
            # Convert each element/item in the collection to its safe representation
            if isinstance(obj, list):
                return [safe_repr(item) for item in obj]
            elif isinstance(obj, dict):
                return {key: safe_repr(value) for key, value in obj.items()}
            elif isinstance(obj, tuple):
                # Convert tuples to a list of safe_repr items
                return [safe_repr(item) for item in obj]
            elif isinstance(obj, (set, frozenset)):
                return {safe_repr(item) for item in obj}
        else:
            return repr(obj)  # Fallback for other types
    except Exception as e:
        return f"<unrepresentable object: {e}>"


def propagate_mutable_objects(frame):
    '''
    Propagate mutable objects from higher stack frames into the current frame
    (Necessary to update mutable objects properly)
    '''
    current_locals = frame.f_locals
    current_globals = frame.f_globals

    for prev_frame_info in inspect.stack()[1:]:  # Skip the current frame
        prev_frame = prev_frame_info.frame
        for var_name, value in prev_frame.f_locals.items():
            if isinstance(value, (list, dict, set)) and var_name not in current_locals:
                # Inject the mutable object into the current frame
                current_locals[var_name] = value

# Custom exception for aborting the debugger


class DebuggerAbortException(Exception):
    def __init__(self, message="Debugger aborted by user"):
        self.message = message
        super().__init__(self.message)


class StepDebugger(bdb.Bdb):
    def __init__(self, code_map, mode='line_by_line'):
        super().__init__()
        self.code_map = code_map
        self.lines_map = {fname: src.splitlines() for fname, src in code_map.items()}
        self.skip_next_line = False  # Useful to avoid running some lines twice
        self.mode = mode  # Add a mode to control behavior
        self.breakpoints = {}
        self.exception = None
        self.min_stack_height = len(inspect.stack()) + 5

    def check_abort_or_switch_mode(self, response):
        if hasattr(response, "to_py"):
            response = response.to_py()
        self.breakpoints = response.get('breakpoints', {})
        # Check if the debugger should abort or switch modes
        mode = response.get('mode', "")
        if mode == 'abort':
            raise DebuggerAbortException()
        elif mode == 'breakpoint':
            self.mode = 'breakpoint'
        elif mode == 'line_by_line':
            self.mode = 'line_by_line'
        elif mode == 'off':
            self.mode = 'off'

    def await_main(self, **kwargs):
        if "turtle" in defaultrunner.imports or "gturtle" in defaultrunner.imports:
            from turtle import turtle
            turtle._dispatch_buffer()
        response = defaultrunner.callback("debugger", **kwargs)
        self.check_abort_or_switch_mode(response)
        return response

    def user_line(self, frame):
        # Called when a line is executed

        # Avoid stepping into the debugger itself / not user generated files
        if frame.f_code.co_filename.endswith("bdb.py") or not self.is_user_frame(frame):
            self.set_next(frame)
            return

        self.exception = None
        # Extract line
        filename = self.get_trimmed_filename(frame)
        lineno = frame.f_lineno

        # Get the correct source lines for this file
        lines = self.lines_map.get(filename)
        
        if not (0 < lineno <= len(lines)):
            self.set_quit()
            return

        if self.mode == "off":
            return

        if self.skip_next_line:
            self.skip_next_line = False
            return

        line = lines[lineno-1]
        if self.mode == 'breakpoint':
            if lineno not in self.breakpoints.get(self.get_trimmed_filename(frame), []):
                self.set_next(frame)
                return
            
        # Class initialization happens in 2 steps in python
        # But we only want one stop
        if line.lstrip().startswith("class "):
            self.skip_next_line = True

        depth, function_name, variables, globalVars = print_variables(
            frame)
        self.await_main(data=f"User line {lineno}",
                        depth=depth, 
                        functionName=function_name, 
                        filename=self.get_trimmed_filename(frame), 
                        variables=variables, 
                        lineno=lineno, 
                        type="user_line", 
                        globalVars=globalVars)

        # Check for abort or mode switching after the callback

        # Using set_next(frame) prevents stepping into details of I/O or imported functions
        # But won't go above the given frame contrary to set_step()
        # I.e won't "step into" functions
        self.set_next(frame)

    def user_return(self, frame, return_value):
        if not self.is_user_frame(frame):
            self.set_next(frame)
            return

        # Called when a function returns (additional stop!)
        lineno = frame.f_lineno
        # Skip handling returns in breakpoint mode and during handling exceptions
        if self.mode == 'breakpoint' or self.exception is not None:
            self.set_next(frame)
            return

        formatted_return_value = process_value(return_value)
        depth, function_name, variables, globalVars = print_variables(frame)
        self.await_main(
            data=f"Return from function {function_name} with value {safe_repr(return_value)}", 
            depth=depth, 
            functionName=function_name, 
            filename=self.get_trimmed_filename(frame), 
            variables=variables, 
            return_value=formatted_return_value, 
            lineno=lineno, 
            type="return", 
            globalVars=globalVars)

        self.set_return(frame)

    def user_exception(self, frame, exc_info):
        # Called when an exception is raised
        self.exception = exc_info
        # Called when an exception is raised
        if self.mode == "off":
            return
        exc_type, exc_value, _ = exc_info
        depth, function_name, variables, globalVars = print_variables(frame)
        self.await_main(
            data=f"Exception {exc_type.__name__} in function {function_name}: {exc_value}", 
            depth=depth, 
            functionName=function_name, 
            filename=self.get_trimmed_filename(frame), 
            lineno = frame.f_lineno,
            variables=variables, 
            type="exception", 
            globalVars=globalVars)

        # Check for abort or mode switching after the callback

        self.set_next(frame)
    
    @staticmethod
    def get_trimmed_filename(frame: types.FrameType):
        filename = frame.f_code.co_filename
        import os
        cwd = os.getcwd()
        if filename.startswith(cwd + os.sep):
            new_filename = filename[len(cwd) + 1:]
        else:
            new_filename = filename
        return new_filename

    def is_user_frame(self, frame):
        import os
        filename = self.get_trimmed_filename(frame)

        return filename in self.lines_map.keys()

    def dispatch_call(self, frame, arg):
        # Make a user call if the function is user_defined
        if self.is_user_frame(frame):
            self.user_call(frame, arg)
        return self.trace_dispatch

    def user_call(self, frame, argument_list):
        # Then user_line takes over in the new context
        depth, function_name, variables, globalVars = print_variables(
            self.get_stack(frame, None)[0][-2][0])
        if function_name == "exec_module":
            self.set_next(frame)
            return
        if depth > self.min_stack_height and self.is_user_frame(frame):
            self.await_main(data=f"User call {function_name}",
                            depth=depth-1,
                            functionName=function_name, 
                            variables=variables, 
                            type="call", 
                            filename=self.get_trimmed_filename(frame))
        self.set_next(frame)


def execute_code(code_map, filename, mode='line_by_line'):
    '''
    Execute the given code in a debugger context.
    '''
    debugger = StepDebugger(code_map, mode=mode)
    try:
        cmd = compile(code_map[filename], filename, 'exec')
        debugger.run(cmd)
    except DebuggerAbortException:
        print("\nDebugger execution aborted by user.")
