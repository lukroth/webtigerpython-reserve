def isBool(var):
    return var == 'True' or var == 'False'


def castAsPrimitive(el):
    '''
    Check if el can be cast as primitive
    '''
    try:
        return int(el)
    except:
        try:
            return float(el)
        except:
            if (isBool(el)):
                return el == "True"
    return


def parseAsList(inputStr):
    '''
    check input string can be parsed as list of int / float / bool
    '''
    try:
        inputList = list(
            map(lambda x: castAsPrimitive(x.strip()), inputStr.split(',')))

        # check for list elements if they are of type int, float or bool
        for i in inputList:
            try:
                float(i)
            except:
                if (not isBool(i)):
                    return
        return inputList
    except:
        return


def parseInput(inputStr):
    '''
    Check if input can be parsed as int, float, bool or a list of the aforementioned
    '''
    castedElement = castAsPrimitive(inputStr)
    if (castedElement is not None):
        return castedElement

    parsedList = parseAsList(inputStr)
    if (parsedList):
        return parsedList

    return inputStr


def addTPInputFunctions(defaultrunner, add):
    def altInput(prompt="", type=None):
        prompt = str(prompt)
        val = defaultrunner.callback(
            "altInput", data={"prompt": prompt, "type": type})
        if val is not None:
            return val
        else:
            raise KeyboardInterrupt

    if add:
        __builtins__["input"] = lambda prompt = "": parseInput(
            altInput(prompt, "string"))
        __builtins__["inputString"] = lambda prompt = "": altInput(
            prompt, "string")
        __builtins__["inputInt"] = lambda prompt = "": int(
            altInput(prompt, 'int'))
        __builtins__["inputFloat"] = lambda prompt = "": float(
            altInput(prompt, 'float'))
        __builtins__["askYesNo"] = lambda prompt = "": altInput(
            prompt, 'bool') == 'True'
        __builtins__[
            "msgDlg"] = lambda *args: altInput(" ".join(map(str, args)), 'None')
    else:
        __builtins__["input"] = lambda prompt = "": altInput(prompt, "string")
        __builtins__.pop("inputString", None)
        __builtins__.pop("inputInt", None)
        __builtins__.pop("inputFloat", None)
        __builtins__.pop("askYesNo", None)
        __builtins__.pop("msgDlg", None)
