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

    if isinstance(value, type) and value.__module__ == '__main__':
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
    elif hasattr(value, '__dict__') and type(value).__module__ == '__main__':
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
                    'value': process_value(v.default),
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
    def __init__(self, code, mode='line_by_line'):
        super().__init__()
        self.code = code
        self.lines = code.splitlines()  # Faster than getting them from the frame
        self.skip_next_line = False  # Useful to avoid running some lines twice
        self.mode = mode  # Add a mode to control behavior
        self.breakpoints = []
        self.exception = None
        self.min_stack_height = len(inspect.stack()) + 5

    def check_abort_or_switch_mode(self, response):
        if hasattr(response, 'breakpoints'):
            self.breakpoints = response.breakpoints
        else:
            self.breakpoints = []
        # Check if the debugger should abort or switch modes
        if hasattr(response, 'mode'):
            if response.mode == 'abort':
                raise DebuggerAbortException()
            elif response.mode == 'breakpoint' and self.mode != 'breakpoint':
                self.mode = 'breakpoint'
            elif response.mode == 'line_by_line' and self.mode != 'line_by_line':
                self.mode = 'line_by_line'
            elif response.mode == 'off' and self.mode != 'off':
                self.mode = 'off'

    def await_main(self, **kwargs):
        if "turtle" in self.code:
            from turtle import turtle
            turtle._dispatch_buffer()
        return defaultrunner.callback("debugger", **kwargs)

    def user_line(self, frame):
        # Called when a line is executed

        # Avoid stepping into the debugger itself
        if frame.f_code.co_filename.endswith("bdb.py"):
            self.set_next(frame)
            return
        self.exception = None
        # Extract line
        lineno = frame.f_lineno - 1
        if lineno >= 0 and lineno < len(self.lines):

            if self.mode == "off":
                return

            if self.skip_next_line:
                self.skip_next_line = False
                return

            line = self.lines[lineno]

            # Breakpoint mode: only stop at lines with "#bp" or "# bp"
            if self.mode == 'breakpoint':
                if lineno + 1 not in self.breakpoints:
                    self.set_next(frame)
                    return

            # Class initialization happens in 2 steps in python
            # But we only want one stop
            if line.startswith("class "):
                self.skip_next_line = True

            depth, function_name, variables, globalVars = print_variables(
                frame)
            response = self.await_main(data=f"Next Line {lineno}: {line}", depth=depth,
                                       functionName=function_name, variables=variables, lineno=lineno+1, type="user_line", globalVars=globalVars)

            # Check for abort or mode switching after the callback
            self.check_abort_or_switch_mode(response)

            # Using set_next(frame) prevents stepping into details of I/O or imported functions
            # But won't go above the given frame contrary to set_step()
            # I.e won't "step into" functions
            self.set_next(frame)

        else:
            self.set_quit()

    def user_return(self, frame, return_value):
        # Called when a function returns (additional stop!)
        lineno = frame.f_lineno - 1
        # Skip handling returns in breakpoint mode and during handling exceptions
        if self.mode == 'breakpoint' or self.exception is not None:
            self.set_next(frame)
            return

        formatted_return_value = process_value(return_value)
        depth, function_name, variables, globalVars = print_variables(frame)
        response = defaultrunner.callback(
            'debugger', data=f"Return from function {function_name} with value {safe_repr(return_value)}", depth=depth, functionName=function_name, variables=variables, return_value=formatted_return_value, lineno=lineno+1, type="return", globalVars=globalVars)

        # Check for abort or mode switching after the callback
        self.check_abort_or_switch_mode(response)

        self.set_return(frame)

    def user_exception(self, frame, exc_info):
        # Called when an exception is raised
        self.exception = exc_info
        # Called when an exception is raised
        if self.mode == "off":
            return
        exc_type, exc_value, _ = exc_info
        depth, function_name, variables, globalVars = print_variables(frame)
        response = defaultrunner.callback(
            'debugger', data=f"Exception {exc_type.__name__} in function {function_name}: {exc_value}", depth=depth, functionName=function_name, variables=variables, type="exception", globalVars=globalVars)

        # Check for abort or mode switching after the callback
        self.check_abort_or_switch_mode(response)

        self.set_next(frame)

    def dispatch_call(self, frame, arg):
        # Make a user call iff the function is user_defined
        # TODO change in case of multifile!
        if frame.f_globals.get('__name__') == '__main__':
            self.user_call(frame, arg)
        return self.trace_dispatch

    def user_call(self, frame, argument_list):
        # Then user_line takes over in the new context
        depth, function_name, variables, globalVars = print_variables(
            self.get_stack(frame, None)[0][-2][0])
        if depth > self.min_stack_height:
            response = self.await_main(depth=depth-1,
                                       functionName=function_name, variables=variables, type="call")
        self.set_next(frame)


def execute_code(code, filename, mode='line_by_line'):
    '''
    Execute the given code in a debugger context.
    '''
    debugger = StepDebugger(code, mode=mode)
    try:
        cmd = compile(code, filename, 'exec')
        debugger.run(cmd)
    except DebuggerAbortException:
        print("\nDebugger execution aborted by user.")
