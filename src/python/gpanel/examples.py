"""
GPanel example codes
Some examples are taken from:
https://www.jython.ch/index.php?inhalt_links=navigation.inc.php&inhalt_mitte=gpanel/koordinatengrafik.inc.php
"""

"""
EXAMPLE 1
Draws a triangle
Gp1c.py
"""
from gpanel import *
makeGPanel(0, 20, 0, 20)
line(5, 5, 15, 5)
line(15, 5, 10, 15)
line(5, 5, 10, 15)


"""
EXAMPLE 2
Draws a yellow house with windows
Gp2b.py
"""
from gpanel import *
makeGPanel(0, 10, 0, 10)
setColor("yellow")
fillRectangle(2, 2, 8, 5)
setColor("red")
fillTriangle(2, 5, 8, 5, 5, 8)
setColor("darkblue")
lineWidth(3)
rectangle(3, 3, 4, 4) 
rectangle(6, 3, 7, 4) 


"""
EXAMPLE 3
Draws a triangle and fills it with magenta
Gp2c.py
"""
from gpanel import *
makeGPanel(-10, 10, -10, 10)
line(-6, -3, 4, 6)
line(-1, 7, 6, -5)
line(-8, 1, 7, -4)
fill(0, 0, "white", "magenta")


"""
EXAMPLE 4
Draws 100 random red dots on the screen
Gp3b.py
"""
from gpanel import *
from random import randint
makeGPanel(0, 100, 0, 100)
setColor("red")
repeat 100:
    pos(randint(0, 100), randint(0, 100))
    fillCircle(2)


"""
EXAMPLE 5
Draws a circle at the mouse position
which slowly fades out
"""
from gpanel import *
def foo(x, y):
    setColor("white", 0.1)
    fillRectangle(0, 0, 1, 1)
    setColor("black")
    move(x, y)
    fillCircle(0.1)
makeGPanel(mouseMoved=foo)

