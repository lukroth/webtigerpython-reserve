from forbiddenfruit import curse, reverse


def first_get(list):
    return list[0]


def first_set(list, value):
    list[0] = value


first = property(first_get, first_set)


def last_get(list):
    return list[-1]


def last_set(list, value):
    list[-1] = value


last = property(last_get, last_set)


def addTPListFunctions(add):
    if add:
        curse(list, "first", first)
        curse(list, "last", last)
        curse(list, "head", first)
        curse(list, "tail", last)
    else:
        if 'first' in dir(list):
            reverse(list, "first")
        if 'last' in dir(list):
            reverse(list, "last")
        if 'head' in dir(list):
            reverse(list, "head")
        if 'tail' in dir(list):
            reverse(list, "tail")
