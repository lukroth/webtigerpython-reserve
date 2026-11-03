import { expect, test } from "@playwright/test";
import { WTPPage } from "./fixtures";

/**
 * GameGrid has no prior e2e coverage at all (unlike turtle/gpanel/robotics/
 * jythonmusic), despite having real teaching examples linked from
 * python-online.ch via ?prog=. These all call doRun(), which starts an
 * actor event loop that never finishes on its own - same shape as the pygame
 * tests, so run + let the canvas settle + abort, rather than awaiting
 * execDone().
 */
test.describe("gamegrid", () => {
  let WTPpage: WTPPage;

  test.beforeEach(async ({ page }, testInfo) => {
    WTPpage = new WTPPage(page);
    await WTPpage.goto();
    await page.setViewportSize({ width: 800, height: 600 });
    testInfo.snapshotSuffix = "";
    await WTPpage.awaitPyodideReady();
  });

  async function runAndCheckNoError() {
    await WTPpage.runCode();
    await WTPpage.awaitCanvasStable(20000);
    const output = (await WTPpage.getConsoleOutput()) ?? "";
    expect(output).not.toContain("Traceback");
    await WTPpage.abortCode();
  }

  // python-online.ch/progs/gg/Gg5.py
  test("pacman-style actor grid", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

class Pacman(Actor):
     def __init__(self):
         Actor.__init__(self, "sprites/pacman.gif", 2)
     def act(self):
         self.move()
         self.tryToEat()
         self.showNextSprite()
         if self.getX() == 9:
             self.turn(90)
             self.setHorzMirror(True)
         if self.getX() == 0:
             self.turn(270)
             self.setHorzMirror(False)
     def tryToEat(self):
        self.show(0)
        actor = getOneActorAt(self.getLocation(), Pill)
        if actor != None:
            actor.hide()
            self.show(1)

class Pill(Actor):
     def __init__(self):
         Actor.__init__(self, "sprites/pill_0.gif")

makeGameGrid(10, 10, 60, Color.red, False)
paki = Pacman()
addActor(paki, Location(0, 0))
for i in range(20):
    addActor(Pill(), getRandomEmptyLocation())
show()
doRun()
`);
    await runAndCheckNoError();
  });

  // python-online.ch/progs/gg/LightsOut.py
  test("LightsOut with mouse callback", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

def pressCallback(e):
     loc = toLocationInGrid(e.getX(), e.getY())
     locs  = [0] * 5
     locs[0] = Location(loc.x, loc.y)
     locs[1] = Location(loc.x, loc.y - 1)
     locs[2] = Location(loc.x, loc.y + 1)
     locs[3] = Location(loc.x - 1, loc.y)
     locs[4] = Location(loc.x + 1, loc.y)

     for i in range(5):
         a = getOneActorAt(locs[i])
         if a != None:
              a.showNextSprite()
     refresh()
     return True

makeGameGrid(5, 5, 50, Color.black, False,
     mousePressed = pressCallback)
setTitle("LightsOut")
for i in range(5):
     for k in range(5):
          lamp = Actor("sprites/lightout.gif", 2)
          addActor(lamp, Location(i, k))
          lamp.show(1)
show()
doRun()
`);
    await runAndCheckNoError();
  });

  // Not from python-online.ch: a real-click check, since turtle's own mouse
  // pipeline turned out to be broken (see turtle_tests.spec.ts's
  // "mousePressed @local") - confirms GameGrid's separate mouse-handling
  // code actually delivers a click to the Python callback, not just that the
  // script starts cleanly.
  test("mouse click actually reaches the Python callback @local", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

def pressCallback(e):
     print("GOT CLICK", e.getX(), e.getY())
     return True

makeGameGrid(5, 5, 50, Color.black, False,
     mousePressed = pressCallback)
show()
doRun()
`);
    await WTPpage.runCode();
    await WTPpage.awaitCanvasStable(20000);
    // No explicit position: a hardcoded pixel offset assumes the 250x250
    // grid maps 1:1 onto the canvas element's own box, which doesn't hold
    // once scaling/DPI differs from this dev machine. The grid is centered
    // in its canvas, so the element's own center is an environment-
    // independent way to land inside it.
    //
    // force: true - GameGrid's doRun() keeps redrawing every frame even
    // once visually settled (awaitCanvasStable only checks pixel content,
    // not that repainting has stopped), so Playwright's own pre-click
    // stability check - a separate, stricter wait for the element's
    // bounding box to stop changing across consecutive frames - can end up
    // waiting forever in a slower/differently-timed CI run and the click
    // never actually fires (seen there as a plain timeout, not a click that
    // lands in the wrong place). We already know the canvas is ready; skip
    // Playwright re-checking that itself.
    await WTPpage.canvas.click({ force: true });
    await WTPpage.waitForOutput("GOT CLICK");
    await WTPpage.abortCode();
  });

  // python-online.ch/progs/gg/FourInARow.py
  test("FourInARow full game logic loads and runs", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

class Token(Actor):
    def __init__(self, player):
        Actor.__init__(self, "sprites/token.png", 2)
        self.player = player
        self.show(player)
        self.nb = 0
        self.setActEnabled(False)

    def act(self):
        global activeToken, isFalling, isFinished
        nextLoc = Location(self.getX(), self.getY() + 1)
        if (getOneActorAt(nextLoc) == None and self.isMoveValid()):
            if self.nb == 6:
                self.nb = 0
                self.setLocationOffset(Point(0, 0))
                self.move()
            else:
                self.setLocationOffset(Point(0, 10 * self.nb))
            self.nb = self.nb + 1
        else:
            self.setActEnabled(False)
            if check4Win(self.getLocation()):
                if self.player == 0:
                    won = "Yellow"
                else:
                    won = "Red"
                setTitle("Game Over, player " + won + " won!")
                isFinished = True
            else:
                self.player = (self.player + 1) % 2
                activeToken = Token(self.player)
                addActor(activeToken, Location(6, 0), Location.SOUTH)
                activeToken.setActEnabled(False)
            isFalling = False

def onMousePressed(e):
    global isFalling
    isFalling = True
    activeToken.setActEnabled(True)

def onMouseMoved(e):
    if isFalling:
        return
    loc = toLocationInGrid(e.getX(), e.getY())
    if not isFinished:
        activeToken.setX(loc.x)
    refresh()

def getPlayerOfTokenAt(x, y):
    loc = Location(x, y)
    if getOneActorAt(loc) == None:
        return -1
    else:
        return getOneActorAt(loc).getIdVisible()

def checkDiagonally1(col, row, nrOfTokens):
    for j in range(nrOfTokens):
        adjacentSameTokens = 0
        for i in range(nrOfTokens):
            if (col + i - j) >= 0 and (col + i - j) < 7 and (row + i - j) >= 1 \\
               and (row + i - j) < 7 \\
               and getPlayerOfTokenAt(col + i - j, row + i - j) == getPlayerOfTokenAt(col, row):
                adjacentSameTokens = adjacentSameTokens + 1
        if adjacentSameTokens >= nrOfTokens:
            return True
    return False

def checkDiagonally2(col, row, nrOfTokens):
    for j in range(nrOfTokens):
        adjacentSameTokens = 0
        for i in range(nrOfTokens):
            if (col - i + j) >= 0 and (col - i + j) < 7 \\
               and (row + i - j) >= 1 and (row + i - j) < 7 \\
               and getPlayerOfTokenAt(col - i + j, row + i - j) == getPlayerOfTokenAt(col, row):
                 adjacentSameTokens = adjacentSameTokens + 1
        if adjacentSameTokens >= nrOfTokens:
            return True
    return False

def checkHorizontally(col, row, nrOfTokens):
    adjacentSameTokens = 1
    i = 1
    while col - i >= 0 and getPlayerOfTokenAt(col - i, row) == getPlayerOfTokenAt(col, row):
        adjacentSameTokens = adjacentSameTokens + 1
        i = i + 1
    i = 1
    while col + i < 7 and getPlayerOfTokenAt(col + i, row) == getPlayerOfTokenAt(col, row):
        adjacentSameTokens = adjacentSameTokens + 1
        i = i + 1
    return adjacentSameTokens >= nrOfTokens

def checkVertically(col, row, nrOfTokens):
    adjacentSameTokens = 1
    i = 1
    while row + i < 7 and getPlayerOfTokenAt(col, row + i) == getPlayerOfTokenAt(col, row):
       adjacentSameTokens = adjacentSameTokens + 1
       i = i + 1
    return adjacentSameTokens >= nrOfTokens

def check4Win(loc):
    col = loc.x
    row = loc.y
    return (checkVertically(col, row, 4)
      or checkHorizontally(col, row, 4)
      or checkDiagonally1(col, row, 4)
      or checkDiagonally2(col, row, 4))

makeGameGrid(7, 7, 70, None, "sprites/connectbg.png", False,
     mousePressed = onMousePressed,
     mouseMoved = onMouseMoved)
setBgColor(makeColor("white"))
isFalling = False
activeToken =  Token(0)
isFinished = False
addActor(activeToken, Location(0, 0), Location.SOUTH)
setSimulationPeriod(30)
addStatusBar(30)
setTitle("Move mouse to a column and click to set the token.")
show()
doRun()
`);
    await runAndCheckNoError();
  });

  test("bundled sprite is found from a relative path", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

makeGameGrid(4, 4, 60, None, None, False)
show()
addActor(Actor("sprites/pony_1.gif"), Location(1, 1))
print("loaded")
`);
    await WTPpage.runCode();
    await WTPpage.waitForOutput("loaded");
    await WTPpage.abortCode();
  });

  test("mastermind board screenshot", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

makeGameGrid(7, 10, 60, None, "sprites/mastermindbg.png", False)
marker = Actor("sprites/rowmarker.png")
addActor(marker, Location(1, 8))
show()
print("ready")
doRun()
`);
    await WTPpage.runCode();
    await WTPpage.waitForOutput("ready");
    await WTPpage.awaitCanvasStable(20000);
    await expect(WTPpage.canvas).toHaveScreenshot("mastermind.png");
    await WTPpage.abortCode();
  });

  test("actors with several sprites screenshot", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

makeGameGrid(6, 2, 60, None, None, False)
setBgColor(Color.white)
show()
for i in range(6):
    peg = Actor("sprites/peg.png", 6)
    peg.show(i)
    addActor(peg, Location(i, 0))
addActor(Actor("sprites/marble.png"), Location(1, 1))
addActor(Actor("sprites/pony_1.gif"), Location(4, 1))
print("ready")
doRun()
`);
    await WTPpage.runCode();
    await WTPpage.waitForOutput("ready");
    await WTPpage.awaitCanvasStable(20000);
    await expect(WTPpage.canvas).toHaveScreenshot("sprites.png");
    await WTPpage.abortCode();
  });

  test("system sounds and bundled sounds by path are found", async () => {
    await WTPpage.updateEditorContent(`
from gamegrid import *

makeGameGrid(2, 2, 60, None, None, False)
show()
system = playSound(GGSound.PING)
bundled = playSound("wav/ping.wav")
print("sounds", system.runtimeMessage == "", bundled.runtimeMessage == "")
`);
    await WTPpage.runCode();
    await WTPpage.waitForOutput("sounds True True");
  });
});
