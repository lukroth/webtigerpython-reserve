# Just a placeholder for now

# from runner.runner import defaultrunner
# (Disabled for now - problems with circular imports)

def test_debug():
    defaultrunner.callback("debugger", data={"a": "b"})
