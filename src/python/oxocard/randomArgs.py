import random
import string


def randbyte():
    return random.randint(0, 255)


def randcoord():
    return [random.randint(0, 240), random.randint(0, 240)]


def randfloat():
    return random.uniform(-10000, 10000)


def randangle():
    return random.uniform(0, 3.141)


def randstring():
    characters = string.ascii_letters + string.digits
    return ''.join(random.choice(characters) for _ in range(20))


def randbool():
    return random.choice([True, False])


def randalignment():
    return random.choice(['left', 'right', 'center'])


def randchar():
    return random.choice(string.ascii_letters + string.digits)


def randfont():
    return random.choice(range(9))


def randnote():
    return random.choice(['rest', 'c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'])


def randdur():
    return random.choice(['w', 'h', 'q', 'e', 's', 't'])


def randsound():
    return random.choice(range(5))


def randfloatvec():
    return [randfloat(), randfloat(), randfloat()]


def randmode():
    return random.choice(['local', 'global'])


def randsleep():
    return random.randint(0, 10)


def randscale():
    return random.uniform(0.0, 1.0)
