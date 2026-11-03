import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

test.describe("Application", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    // this is needed to omit the platform suffix so our testing piplines work
    testInfo.snapshotSuffix = "";
  });

  /**
   * Performance test: runs a simple turtle program 100 times and checks that
   * execution stays fast and consistent, measured as p90/p50 over the samples.
   * The first few runs are discarded as warm-up.
   */
  test("100 executions @slow", async ({ page }) => {
    test.setTimeout(600000);
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *
repeat 4:
  forward(100)
  left(90)
      `);

    const WARMUP = 5;
    const SAMPLES = 100;
    const timelist: number[] = [];
    for (let i = 0; i < WARMUP + SAMPLES; i++) {
      const start = Date.now();
      await WTPpage.runCode();
      await WTPpage.execDone();
      const time = Date.now() - start;
      if (i >= WARMUP) timelist.push(time);
    }

    const sorted = [...timelist].sort((a, b) => a - b);
    const percentile = (p: number) =>
      sorted[Math.round((p / 100) * (sorted.length - 1))];
    const median = percentile(50);
    const p90 = percentile(90);
    const max = sorted[sorted.length - 1];

    // Logged so a failure shows the distribution.
    console.log(
      `100 executions: p50=${median}ms p90=${p90}ms max=${max}ms ` +
        `p90/p50=${(p90 / median).toFixed(2)}`,
    );

    expect(max).toBeLessThan(10000); // no run hangs
    expect(median).toBeLessThan(5000); // typical run stays fast
    expect(p90 / median).toBeLessThan(1.5); // and stays consistent
  });

  test("makeTurtle", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(
      "from gturtle import *\nmakeTurtle('red')",
    );
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("makeTurtle.png");
  });

  test("stars", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *
def star(s,c):
    setPenColor(c)
    setFillColor(c)
    startPath()
    repeat 5:
        forward(s)
        right(144)        
    fillPath()    

makeTurtle()
ht()
star(100, "red")
left(120)
star(150, "yellow")
left(120)
star(80, "green")
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("stars.png");
  });

  test("multipleTurtles", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

berta = Turtle()
joe = Turtle()
berta.fd(100)
jDistance = joe.distance(70, 40)
jDirection = joe.towards(70, 40)
bDistance = berta.distance(70, 40)
bDirection= berta.towards(70, 40)
joe.setheading(jDirection)
joe.fd(jDistance)
berta.setheading(bDirection)
berta.fd(bDistance)
        `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("multipleTurtles.png");
  });

  test("setPixelColorStr", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

for i in range(10):
    setX(i * 10)
    spc(makeColor("red", i / (10-1)))
    dot(10)
    print(getPixelColorStr())
    spc(getPixelColorStr())
    setY(10)
    dot(10)
    print(getPixelColorStr())
    setY(0)
from turtle import *
bgcolor("blue")
for i in range(10):
    setX(i * 10)
    print(getPixelColorStr())
    setY(10)
    print(getPixelColorStr())
    setY(0)
          `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
white
white
#ffe3e3
#ffe3e3
#ffc6c6
#ffc6c6
#ffaaaa
#ffaaaa
#ff8e8e
#ff8e8e
#ff7171
#ff7171
#ff5555
#ff5555
#ff3939
#ff3939
#ff1c1c
#ff1c1c
red
red
blue
white
#1c00e3
#ffe3e3
#3900c6
#ffc6c6
#5500aa
#ffaaaa
#71008e
#ff8e8e
#8e0071
#ff7171
#aa0055
#ff5555
#c60039
#ff3939
#e3001c
#ff1c1c
red
red

    `);
  });

  test("teleportColors", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

setPos(100, 40)
spc("peachPuff")
moveTo(100, -40)
color = getPixelColorStr()
spc("black")
setX(-100)
spc(color)
fd(100)
          `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("teleportColors.png");
  });

  test("textArc", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

pensize(5)
circle(100, 180, 2)
circle(100, 180)
setposition(0, 100)
write("hello world", True, "center", ('consolas', 16, 'normal'))
ht()
            `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("textArc.png");
  });

  test("returnFunctions", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

print(heading())
setposition(40, 20)
print(xcor(), ycor())
rt(40)
print(heading())
print(isdown())
pu()
print(isdown())
print(pencolor().colorstr)
color(23, 123, 123)
fillcolor(44, 66, 340)
print(pencolor(), fillcolor().colorstr)
print(filling())
begin_fill()
print(filling())
print(isvisible())
ht()
print(isvisible())
print(mode())
print(make_color("rainbow", 0.5).colorstr)
            `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
0.0
40.0 20.0
320.0
True
False
black
Color(red: 0.09019607843137255, green: 0.4823529411764706, blue: 0.4823529411764706) #2c42ff
False
True
True
False
standard
cyan
    `);
  });
  test("shapeStamps", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *
berta = Turtle("arrow")
berta.fillcolor("green")
berta.pencolor("red")
berta.stamp()
berta.fd(20)
berta.shape("turtle")
berta.stamp()
berta.fd(20)
berta.shape("triangle")
berta.stamp()
berta.fd(20)
berta.shape("circle")
berta.stamp()
berta.fd(20)
berta.shape("classic")
berta.clearstamp(7)
berta.color("blue")
            `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("shapeStamps.png");
  });

  test("statusText", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *
addStatusBar(40)
setStatusText("Hello World!")
            `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("statusText.png");
  });

  test("keyEvents", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

def onKeyPressed(key):
    step()
    setStatusText("Code: " + str(key))

def step():
    forward(20)
    right(90)
    dot(10)
    forward(20)
    left(90)
  
makeTurtle(keyPressed = onKeyPressed)
hideTurtle()
            `);
    await WTPpage.runCode();
    await page.waitForTimeout(1000);
    await page.keyboard.press("a");
    await page.waitForTimeout(1000);
    await page.keyboard.press("a");
    await page.waitForTimeout(1000);
    await page.keyboard.press("a");
    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("KeyEvents.png");
  });

  test("mousePressed @local", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

def onMousePressed(x, y):
    setPos(x, y)
    for i in range(6):
        fd(30).bk(30).rt(60)

makeTurtle(mousePressed = onMousePressed)
hideTurtle()
`);
    await WTPpage.runCode();
    await page.waitForTimeout(1000);
    await WTPpage.canvas.dblclick({
      position: { x: 20, y: 150 },
    });
    await page.waitForTimeout(1000);
    await WTPpage.canvas.click({
      position: { x: 150, y: 150 },
    });
    await page.waitForTimeout(1000);
    await expect(WTPpage.canvas).toHaveScreenshot("mousePressed.png");
  });

  test("enableRepaintFalse", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *
import time
makeTurtle()
hideTurtle()
enableRepaint(False)  
x = 0 
start_time = time.time()
setPos(x, 0) 
setPenColor("orange")
dot(60)
repaint()  
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.awaitCanvasStable();
    await expect(WTPpage.canvas).toHaveScreenshot("enableRepaint.png");
  });

  test("show without repaint", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

def draw_square():
    setPenColor("blue")
    setPenWidth(3)
    setPos(-30, -30) 
    for _ in range(4):
        forward(60)
        left(90)

makeTurtle()
hideTurtle()
enableRepaint(False)  

x = -100

clear()
draw_square()

x += 10
setPos(x, 0)
delay(20)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("showWithoutRepaint.png");
  });
  test("makeColor", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import makeColor

colorlist = [makeColor(0xFFFFFF),makeColor("black"),makeColor("rgb", (64,64,64)),makeColor("rgb", 64,64,64),makeColor("hsl", (0.4,0.4,0.4)),makeColor("hsl", 0.4,0.4,0.4),makeColor("hsb", (1,1,0)),makeColor("hsb", 1,1,1),makeColor("rainbow", 0.3),makeColor(0.4,0.4,0.4),makeColor(0.4,0.4,0.4,0.4),makeColor(0.4,0.4,0.4),makeColor((0.4,0.4,0.4),0.4),makeColor(1.0,0,0)]

for color in colorlist:
    print(color, color.brightness, color.alpha, color.green, color.colorstr, color.value)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
Color(red: 1.0, green: 1.0, blue: 1.0) 1.0 1.0 1.0 white 16777215
Color(red: 0.0, green: 0.0, blue: 0.0) 0.0 1.0 0.0 black 0
Color(red: 0.25098039215686274, green: 0.25098039215686274, blue: 0.25098039215686274) 0.25098039215686274 1.0 0.25098039215686274 #404040 4210752
Color(red: 0.25098039215686274, green: 0.25098039215686274, blue: 0.25098039215686274) 0.25098039215686274 1.0 0.25098039215686274 #404040 4210752
Color(red: 0.23921568627450981, green: 0.5607843137254902, blue: 0.3686274509803922) 0.5607843137254902 1.0 0.5607843137254902 #3d8f5e 4034398
Color(red: 0.23921568627450981, green: 0.5607843137254902, blue: 0.3686274509803922) 0.5607843137254902 1.0 0.5607843137254902 #3d8f5e 4034398
Color(red: 0.0, green: 0.0, blue: 0.0) 0.0 1.0 0.0 black 0
Color(red: 1.0, green: 0.0, blue: 0.0) 1.0 1.0 0.0 red 16711680
Color(red: 0.2, green: 1.0, blue: 0.0) 1.0 1.0 1.0 #33ff00 3407616
Color(red: 0.4, green: 0.4, blue: 0.4) 0.4 1.0 0.4 #666666 6710886
Color(red: 0.4, green: 0.4, blue: 0.4, alpha: 0.4) 0.4 0.4 0.4 #66666666 6710886
Color(red: 0.4, green: 0.4, blue: 0.4) 0.4 1.0 0.4 #666666 6710886
Color(red: 0.4, green: 0.4, blue: 0.4, alpha: 0.4) 0.4 0.4 0.4 #66666666 6710886
Color(red: 1.0, green: 0.0, blue: 0.0) 1.0 1.0 0.0 red 16711680
`);
  });

  test("regular label", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

text = "Happy New Year!"
label(text)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("writeLabel.png");
  });

  test("label and write with color", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

text = "Happy New Year!"

my_special_color = makeColor(120, 80, 50, 0.1)
setPenColor(my_special_color)
setPos(-190,0)
setFontSize(72)
setFont("Brush Script MT")
label(text)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("labelWriteWithColor.png");
  });

  test("pointsRounding", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

punkte = []

penUp()
repeat 6:
    forward(50)
    punkte.append(getPos())
    dot(5)
    back(50)
    right(60)

print(punkte)
          `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
[(0.0, 50.0), (43.3012702, 25.0), (43.3012702, -25.0), (0.0, -50.0), (-43.3012702, -25.0), (-43.3012702, 25.0)]
`);
  });

  test("makeColorIntVsFloat", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

color = makeColor(1.0,1.0,1.0)
setPenColor(color)
print(color)
dot(20)
delay(100)
print(getPixelColor())
penUp()
forward(100)

color = makeColor(1,1,1)
setPenColor(color)
print(color)
dot(20)
delay(100)
print(getPixelColor())
penUp()
forward(100)
          `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
Color(red: 1.0, green: 1.0, blue: 1.0)
Color(red: 1.0, green: 1.0, blue: 1.0)
Color(red: 0.00392156862745098, green: 0.00392156862745098, blue: 0.00392156862745098)
Color(red: 0.00392156862745098, green: 0.00392156862745098, blue: 0.00392156862745098)
`);
  });
  test("heading_xcor_ycor", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

repeat 10:
    left(360 / 10)
    print(heading())

setposition(100,100)
repeat 4:
    print(position())
    print(xcor(),ycor())
    print(distance(100,100))
    right(90)
    forward(150)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
36.0
72.0
108.0
144.0
180.0
216.0
252.0
288.0
324.0
0.0
(100.0, 100.0)
100.0 100.0
0.0
(100.0, -50.0)
100.0 -50.0
150.0
(-50.0, -50.0)
-50.0 -50.0
212.13203435596427
(-50.0, 100.0)
-50.0 100.0
150.0
`);
  });
  test("heading_gturtle", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

repeat 10:
    print(heading())
    left(360 / 10)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`
0.0
324.0
288.0
252.0
216.0
180.0
144.0
108.0
72.0
36.0
`);
  });
  test("error_gturtle", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`from gturtle import *

repeat 10:
    print(headin())
    left(360 / 10)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`ERROR!
  File "main.py", line 4, in <module>
    print(headin())
NameError: name 'headin' is not defined. Did you mean: 'heading'?
`);
  });
  test("various new functions", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *


setColor("blue")
print(getColor())
print(getColorStr())
setFontSize(72)
print(getTextHeight())
print(direction(10, 10))
stampTurtle()
forward(100)
penErase()
forward(100)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("variousNewFunctions.png");
    await WTPpage.checkOutput(`
Color(red: 0.0, green: 0.0, blue: 1.0)
blue
72
45.0
`);
  });

  test("dot with colors", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
import turtle

turtle.delay(500)
turtle.ht()

turtle.dot(200, "red")
turtle.dot(180, "orange")
turtle.dot(160, "yellow")
turtle.dot(140, "green")
turtle.dot(120, "blue")
turtle.dot(100, "indigo")
turtle.dot(80, "violet")
turtle.dot(60, "white")

turtle.write("GFG", align="center", font=("Verdana", 12, "bold"))

turtle.done()
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("dotColors.png");
  });

  test("turtle instance as arg for distance()", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *
t1 = Turtle()
t2 = Turtle()
t2.forward(100)
print(t1.distance(t2))
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("turtleDistance.png");
    await WTPpage.checkOutput(`
100.0
`);
  });

  test("screensize function", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

screensize(500,200, "blue")
print(screensize())
forward(100)
backward(200)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("screensize.png");
    await WTPpage.checkOutput(`
500,200
`);
  });

  test("setup function", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

setup(.1,.1)
print(screensize())
forward(100)
backward(200)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("setup.png");
    await WTPpage.checkOutput(`
80,60
`);
  });

  test("arg none", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

forward(None)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`ERROR!
  File "main.py", line 4, in <module>
    forward(None)
ValueError: Argument cannot be None
`);
  });
  test("arg func", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from turtle import *

forward(forward)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await WTPpage.checkOutput(`ERROR!
  File "main.py", line 4, in <module>
    forward(forward)
ValueError: Invalid type of argument for function
`);
  });
  test("turtle clone", async ({ page }) => {
    await WTPpage.awaitPyodideReady();
    await WTPpage.updateEditorContent(`
from gturtle import *

s = 360

makeTurtle()
setPos(-s/2, -s/2)

def drawLine(a, b):
    ax = a.getX()
    ay = a.getY()
    ah = a.heading()
    a.moveTo(b.getX(), b.getY())
    a.setPos(ax, ay)

    
# generate Turtle clone
t1 = clone() 
t1.speed(-1)
forward(s)
right(90)
t2 = clone()
t2.speed(-1)
forward(s)
right(90)
t3 = clone()
t3.speed(-1)
forward(s)
right(90)
t4 = clone()
t4.speed(-1)
forward(s)
right(90)
hideTurtle()

repeat 10:
    t1.setHeading(t1.towards(t2))
    t2.setHeading(t2.towards(t3))
    t3.setHeading(t3.towards(t4))
    t4.setHeading(t4.towards(t1))
   
    drawLine(t1, t2)
    drawLine(t2, t3)
    drawLine(t3, t4)
    drawLine(t4, t1)

    t1.forward(5)
    t2.forward(5)
    t3.forward(5)
    t4.forward(5)
      `);
    await WTPpage.runCode();
    await WTPpage.execDone();
    await expect(WTPpage.canvas).toHaveScreenshot("cloneTurtle.png");
  });
});
