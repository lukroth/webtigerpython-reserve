import asyncio
import time
from datetime import datetime
from enum import Enum
from math import exp, inf
from typing import Any, Callable, Dict, List, Optional, Tuple

import gamegrid
import pygame
from java.awt import Color, Font, Point
from java.awt.color import makeColor
from java.awt.event import (KeyEvent, KeyListener, MouseEvent, MouseListener,
                            MouseMotionListener)
from pygame import SRCALPHA, Surface
from runner import NoAsyncify, defaultrunner, is_async, kill_task, run_as_task
from soundsystem import SoundPlayer

# We'll assume these are implemented in separate files
from .actor import Actor
from .ggactlistener import GGActListener
from .ggactorcollisionlistener import GGActorCollisionListener
from .ggbackground import GGBackground
from .ggcircle import GGCircle
from .ggcollisionarea import CollisionType, GGCollisionArea
from .ggkeyrepeatlistener import GGKeyRepeatListener
from .ggline import GGLine
from .ggmaze import GGMaze
from .ggmouse import GGMouse
from .ggmouselistener import GGMouseListener
# from .ggtilemap import GGTileMap
from .ggpanel import GGPanel
from .ggrectangle import GGRectangle
from .ggsound import GGSound
from .ggtypechecking import register_type
from .ggvector import GGVector
from .location import Location
from .textactor import TextActor
from .ui import *


@register_type
class GameGrid:
    """
    Main GameGrid class that provides the game environment.
    """

    class ClosingMode(Enum):
        """
        Modes to determine what happens when the title bar close button is hit.
        """
        TerminateOnClose = 1  # Terminates application
        AskOnClose = 2        # Shows confirmation dialog before terminating
        DisposeOnClose = 3    # Stops game thread, hides window
        NothingOnClose = 4    # Disables close button action

    # Color constants
    TRANSPARENT = Color(0, 0, 0, 0)
    BLACK = Color.BLACK
    BLUE = Color.BLUE
    CYAN = Color.CYAN
    DARKGRAY = Color.DARK_GRAY
    GRAY = Color.GRAY
    GREEN = Color.GREEN
    LIGHTGRAY = Color.LIGHT_GRAY
    MAGENTA = Color.MAGENTA
    PINK = Color.PINK
    RED = Color.RED
    WHITE = Color.WHITE
    YELLOW = Color.YELLOW

    # Navigation bar constants
    NAVIGATION_BAR_HEIGHT = 60
    BUTTON_WIDTH = 80
    BUTTON_HEIGHT = 30
    SLIDER_WIDTH = 150
    SLIDER_HEIGHT = 20

    nbRotSprites = 60
    myInstance = None

    def __init__(self, *args, **kwargs):
        """
        Initialize the GameGrid with various constructor patterns.

        This constructor supports all variations of the Java GameGrid constructors
        by checking the types and number of arguments provided.
        """
        # Default values
        nbHorzCells = 10
        nbVertCells = 10
        cellSize = 60
        gridColor = None
        bgImagePath = None
        isNavigation = True
        nbRotSprites = 60
        undecorated = False

        # Process arguments based on their count and types
        argc = len(args)

        if argc == 0:
            # Default constructor - GameGrid()
            nbHorzCells = 10
            nbVertCells = 10
            cellSize = 20  # In default constructor, cell size is 20px not 60px
            gridColor = None
            isNavigation = False

        elif argc == 1 and isinstance(args[0], bool):
            # GameGrid(boolean isNavigation)
            nbHorzCells = 10
            nbVertCells = 10
            cellSize = 60
            gridColor = (255, 0, 0)  # Color.red
            isNavigation = args[0]

        elif argc == 2 and all(isinstance(arg, int) for arg in args):
            # GameGrid(int nbHorzCells, int nbVertCells)
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = 1
            gridColor = None
            isNavigation = False

        elif argc == 3 and all(isinstance(arg, int) for arg in args):
            # GameGrid(int nbHorzCells, int nbVertCells, int cellSize)
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = args[2]
            gridColor = None
            isNavigation = True

        elif argc == 4:
            # Multiple possible constructors with 4 arguments
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = args[2]

            if isinstance(args[3], bool):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, boolean isNavigation)
                isNavigation = args[3]
            elif isinstance(args[3], (Color, tuple, type(None))):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor)
                gridColor = args[3]
            elif isinstance(args[3], str):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, String bgImagePath)
                bgImagePath = args[3]

        elif argc == 5:
            # Multiple possible constructors with 5 arguments
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = args[2]

            if isinstance(args[3], (Color, tuple, type(None))) and isinstance(args[4], bool):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor, boolean isNavigation)
                gridColor = args[3]
                isNavigation = args[4]
            elif isinstance(args[3], (Color, tuple, type(None))) and isinstance(args[4], str):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor, String bgImagePath)
                gridColor = args[3]
                bgImagePath = args[4]

        elif argc == 6:
            # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor, String bgImagePath, boolean isNavigation)
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = args[2]
            gridColor = args[3]
            bgImagePath = args[4]
            isNavigation = args[5]

        elif argc == 7:
            # Two possible constructors with 7 arguments
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = args[2]
            gridColor = args[3]
            bgImagePath = args[4]
            isNavigation = args[5]

            if isinstance(args[6], bool):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor, String bgImagePath, boolean isNavigation, boolean undecorated)
                undecorated = args[6]
            elif isinstance(args[6], int):
                # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor, String bgImagePath, boolean isNavigation, int nbRotSprites)
                nbRotSprites = args[6]

        elif argc == 8:
            # GameGrid(int nbHorzCells, int nbVertCells, int cellSize, Color gridColor, String bgImagePath, boolean isNavigation, int nbRotSprites, boolean undecorated)
            nbHorzCells = args[0]
            nbVertCells = args[1]
            cellSize = args[2]
            gridColor = args[3]
            bgImagePath = args[4]
            isNavigation = args[5]
            nbRotSprites = args[6]
            undecorated = args[7]

        # Use existing initialization from original translation
        pygame.init()
        pygame.display.init()
        pygame.key.set_repeat(500, 200)
        # Initialize instance variables
        self._disposed = False
        self._nbHorzCells = nbHorzCells
        self._nbVertCells = nbVertCells
        self._cellSize = cellSize
        self._gridColor = gridColor
        self._bgImagePath = bgImagePath
        self._bgImagePosX = 0
        self._bgImagePosY = 0
        self._bgColor = GameGrid.BLACK
        self._simulationPeriod = 200
        self.isRefreshEnabled = True
        self.simulationPeriodNanos = self.simulationPeriod * 1_000_000
        self.nbRotSprites = nbRotSprites
        self._keyPressed = None
        self._keyReleased = None
        self._keyRepeated = None
        self._mousePressed = None
        self._mouseReleased = None
        self._mouseDragged = None
        self._mouseMoved = None
        self._mouseEvent = None
        self._isNavigation = isNavigation

        # Navigation bar components - custom UI elements
        self.navigationBarHeight = self.NAVIGATION_BAR_HEIGHT if isNavigation else 0
        self.nav_buttons = {}
        self.period_slider = None
        self.period_label = None

        # Scene management
        self.sceneList = []
        self.classList = []
        self.actOrder = []
        self.paintOrder = []

        # Listeners
        self.actListeners = []
        self.addActListener(self)

        self.keyListeners = []
        self.keyRepeatListeners = []
        self.keyRepeatHandler = self.KeyRepeatHandler(self)
        self.addKeyListener(self.keyRepeatHandler)
        self._keyRepeatPeriod = 100  # Default key repeat period in milliseconds
        self.ggMouseListeners = []
        self.ggMouseEventMasks = []  # Masks for mouse events
        self.javaMouseListeners = []
        self.resetListeners = []

        # Game state
        self.isGameThreadRunning = True
        self.isRunning = False
        self.isPaused = False
        self.isSingleStep = False
        self.isActEnabled = True

        # Set up display dimensions
        self.adjustDimensions()

        # Initialize pygame display
        self.screen = None
        pygame.display.set_caption("GameGrid")

        # Background handling
        self.gPanel = GGPanel(self)

        # Initialize other components
        self.tileMap = None
        self.nbCycles = 0

        # Start game thread
        self._game_loop_task = run_as_task(self._gameLoop)
        GameGrid.myInstance = self

        self.isMouseEnabled = False

        self.initFrame(nbHorzCells, nbVertCells, cellSize, gridColor,
                       bgImagePath, isNavigation, nbRotSprites, undecorated)

        # set properties from kwargs if provided
        for key, value in kwargs.items():
            if hasattr(self, key):
                setattr(self, key, value)

        gamegrid.g = self

    def initFrame(self, nbHorzCells, nbVertCells, cellSize, gridColor,
                  bgImagePath, isNavigation, nbRotSprites, undecorated):
        """Initialize the game window frame."""
        self.screen = pygame.display.set_mode(
            (nbHorzCells * cellSize, nbVertCells * cellSize + self.navigationBarHeight))
        pygame.display.set_caption("GameGrid")

        # Initialize custom navigation bar
        if isNavigation:
            self.setupNavigationBar()

    def setupNavigationBar(self):
        """Setup the navigation bar with custom buttons and slider."""
        if not self._isNavigation:
            return

        # Calculate positions for navigation elements
        nav_y = self.nbVertCells * self.cellSize + 15  # 15px padding from game area
        button_spacing = 10
        current_x = 10

        # Step button
        self.nav_buttons['step'] = Button(
            current_x, nav_y, self.BUTTON_WIDTH, self.BUTTON_HEIGHT, 'Step', onclick=self.doStep)
        current_x += self.BUTTON_WIDTH + button_spacing

        # Run/Pause button
        def run_pause_onclick():
            if self.isRunning:
                self.doPause()
            else:
                self.doRun()
        self.nav_buttons['run_pause'] = Button(
            current_x, nav_y, self.BUTTON_WIDTH, self.BUTTON_HEIGHT, 'Run', onclick=run_pause_onclick)
        current_x += self.BUTTON_WIDTH + button_spacing

        # Reset button
        self.nav_buttons['reset'] = Button(
            current_x, nav_y, self.BUTTON_WIDTH, self.BUTTON_HEIGHT, 'Reset', onclick=self.doReset)
        current_x += self.BUTTON_WIDTH + button_spacing * 2

        # Period label
        self.period_label = Label(
            current_x, nav_y, 100, self.BUTTON_HEIGHT,
            f'Period: {self._simulationPeriod}ms')
        current_x += 110

        # Period slider
        self.period_slider = Slider(
            current_x, nav_y + 5, self.SLIDER_WIDTH, self.SLIDER_HEIGHT,
            1, 1000, self._simulationPeriod, log_scale=True, mirror=True)

    def getBgImagePath(self):
        """
        Returns to path to the background image file.
        @return Path to image file
        """
        return self._bgImagePath

    def setBgImagePath(self, bgImagePath):
        """
        Sets the path to the background image file.
        @param bgImagePath the path to the image file; if null, no background
        image is assumed
        """
        self._bgImagePath = bgImagePath
        if self.gPanel is not None:
            self.gPanel.dispose()
        self.gPanel = GGPanel(self)

    bgImagePath = property(getBgImagePath, setBgImagePath)

    def getBgImagePosX(self):
        """
        Returns the x-coordinate of the upper left vertex of the background image
        with respect to the playground pixel coordinates.
        @return the ULX of the background image
        """
        return self._bgImagePosX

    def setBgImagePosX(self, x):
        """
        Sets the x-coordinate of the upper left vertex of the background image
        with respect to the playground pixel coordinates.
        The background is redrawn by calling GGBackground.clear().
        @param x the ULX of the background image
        """
        self._bgImagePosX = x
        self.gPanel.clear()

    bgImagePosX = property(getBgImagePosX, setBgImagePosX)

    def getBgImagePosY(self):
        """
        Returns the y-coordinate of the upper left vertex of the background image
        with respect to the playground pixel coordinates.
        @return the ULY of the background image
        """
        return self._bgImagePosY

    def setBgImagePosY(self, y):
        """
        Sets the y-coordinate of the upper left vertex of the background image
        with respect to the playground pixel coordinates.
        The background is redrawn by calling GGBackground.clear().
        @param y the ULY of the background image
        """
        self._bgImagePosY = y
        self.gPanel.clear()

    bgImagePosY = property(getBgImagePosY, setBgImagePosY)

    def getBgImagePos(self):
        """
        Returns the x-y-coordinates of the upper left vertex of the background image
        with respect to the playground pixel coordinates.
        @return the ULX/ULY of the background image
        """
        return Point(self._bgImagePosX, self._bgImagePosY)

    def setBgImagePos(self, point):
        """
        Sets the x-y-coordinate of the upper left vertex of the background image
        with respect to the playground pixel coordinates.
        The background is redrawn by calling GGBackground.clear().
        @param point the ULX/ULY of the background image
        """
        self._bgImagePosX = point.x
        self._bgImagePosY = point.y
        self.gPanel.clear()

    bgImagePos = property(getBgImagePos, setBgImagePos)

    def getBgColor(self):
        """
        Returns the color of the background.
        @return the background color
        """
        return self._bgColor

    def setBgColor(self, *args):
        """
        Sets the color of the background.
        The background is automatically redrawn using the given color.
        @param color the background color. Alpha channel ignored
        OR
        @param r the red value of the color RGB
        @param g the green value of the color RGB
        @param b the blue value of the color RGB
        """
        if len(args) == 1:
            color = args[0]
            self._bgColor = Color(
                color.getRed(), color.getGreen(), color.getBlue())
        elif len(args) == 3:
            r, g, b = args
            self._bgColor = Color(r, g, b)
        self.gPanel.clear()

    bgColor = property(getBgColor, setBgColor)

    def setPreferredSize(self, dimension):
        # TODO: possibly pass hints to the main thread
        pass

    def getNbHorzCells(self):
        """
        Returns the horizontal number of cells.
        @return the number of cells in horizontal direction
        """
        return self._nbHorzCells

    def setNbHorzCells(self, nbHorzCells):
        """
        Sets the horizontal number of cells.
        @param nbHorzCells the number of cells in horizontal direction
        """
        self._nbHorzCells = nbHorzCells
        self.adjustDimensions()
        self.setPreferredSize((self.nbHorzPix, self.nbVertPix))
        if self.gPanel is not None:
            self.gPanel.dispose()
        self.gPanel = GGPanel(self)

    nbHorzCells = property(getNbHorzCells, setNbHorzCells)

    def getNbVertCells(self):
        """
        Returns the vertical number of cells.
        @return the number of cells in horizontal direction
        """
        return self._nbVertCells

    def setNbVertCells(self, nbVertCells):
        """
        Sets the vertical number of cells.
        @param nbVertCells the number of cells in vertical direction
        """
        self._nbVertCells = nbVertCells
        self.adjustDimensions()
        self.setPreferredSize((self.nbHorzPix, self.nbVertPix))
        if self.gPanel is not None:
            self.gPanel.dispose()
        self.gPanel = GGPanel(self)

    nbVertCells = property(getNbVertCells, setNbVertCells)

    def getGridColor(self):
        """
        Returns the color of the grid.
        @return the grid color; null, if no grid is defined
        """
        return self._gridColor

    def setGridColor(self, color):
        """
        Sets the color of the grid and reconstructs the background.
        @param color the grid color; null, if no grid is desired
        """
        self._gridColor = color
        if self.gPanel is not None:
            self.gPanel.dispose()
        self.gPanel = GGPanel(self)

    gridColor = property(getGridColor, setGridColor)

    def getNbHorzPix(self):
        """
        Returns the horizontal number of pixels of the playground.
        @return the number of pixels of the playground in horizontal direction.
        """
        return self.nbHorzPix

    def getNbVertPix(self):
        """
        Returns the vertical number of pixels of the playground.
        @return the number of pixels of the playground in vertical direction.
        """
        return self.nbVertPix

    def getPgWidth(self):
        """
        Returns the width (horizontal size) of the playground in pixel units.
        The number of pixels in the horizontal direction is width + 1.
        @return the horizontal size of the playground in pixel units.
        """
        return self.pgWidth

    def getPgHeight(self):
        """
        Returns the height (vertical size) of the playground in pixel units.
        The number of pixels in the vertical direction is height + 1.
        @return the vertical size of the playground in pixel units.
        """
        return self.pgHeight

    def getWidth(self):
        """
        Returns the width of the playground in pixel units.
        The number of pixels in the horizontal direction is width + 1.
        @return the horizontal size of the playground in pixel units.
        """
        return self.pgWidth

    def getHeight(self):
        """
        Returns the height of the playground in pixel units.
        The number of pixels in the vertical direction is height + 1.
        @return the vertical size of the playground in pixel units.
        """
        return self.pgHeight

    def getCellSize(self):
        """
        Returns the size of a cell (in pixels).
        @return the size of a cell
        """
        return self._cellSize

    def setCellSize(self, cellSize):
        """
        Sets the size of a cell. Cells are squares.
        @param cellSize the length of the cell side in pixel units.
        """
        self._cellSize = cellSize
        self.adjustDimensions()
        self.setPreferredSize((self.nbHorzPix, self.nbVertPix))
        if self.gPanel is not None:
            self.gPanel.dispose()
        self.gPanel = GGPanel(self)

    cellSize = property(getCellSize, setCellSize)

    def adjustDimensions(self):
        """Adjust the dimensions of the game grid."""
        self.pgWidth = self.nbHorzCells * self.cellSize
        self.pgHeight = self.nbVertCells * self.cellSize
        self.nbHorzPix = self.pgWidth + 1
        self.nbVertPix = self.pgHeight + 1

    def getBg(self) -> GGBackground:
        """
        Returns the background of the game grid.
        @return the background object
        """
        return self.gPanel

    bg = property(getBg)

    def getPanel(self) -> GGPanel:
        """
        Returns the panel of the game grid.
        @return the panel object
        """
        return self.gPanel

    panel = property(getPanel)

    async def _gameLoop(self):
        """Main game loop running in separate thread."""
        last_simulation_time = None
        time_since_last_simulation = None
        time_remaining_until_next_simulation = None
        while self.isGameThreadRunning:
            self.handleEvents()
            acted = False
            if self.isRunning:
                if self.isActEnabled and \
                        (
                            (not last_simulation_time or time_remaining_until_next_simulation <= 0)
                            or self.isSingleStep
                        ):
                    last_simulation_time = time.time()
                    await is_async(self.actAll)
                    acted = True
                if self.isSingleStep:
                    self.isRunning = False
                    self.isSingleStep = False
            else:
                self.isPaused = True
            if not acted:
                # If no act was performed, we still need to refresh the display because of possible events or user code
                # refreshing is usually included in the act method
                await is_async(self.refresh)
            time_since_last_simulation = time.time(
            ) - last_simulation_time if last_simulation_time else None
            time_remaining_until_next_simulation = self.simulationPeriodNanos / \
                1_000_000_000 - time_since_last_simulation if time_since_last_simulation else inf
            if time_remaining_until_next_simulation and time_remaining_until_next_simulation > 0:
                await asyncio.sleep(min(1/60, time_remaining_until_next_simulation))

    def addActor(self, actor: Actor, location: Location, direction: float = 0.0,
                 doRefresh: bool = True):
        """Add an actor to the game grid."""
        # Check for duplicates
        if actor in self.getActors():
            raise Exception("Actor already added to game grid")

        actor.setGameGrid(self)
        actor.setX(location.x)
        actor.setY(location.y)
        actor.setDirection(direction)
        actor.initStart()
        actor.reset()

        # Scene handling
        actorClass = actor.__class__
        classIndex = -1
        for i, cls in enumerate(self.classList):
            if cls == actorClass:
                classIndex = i
                break

        if classIndex == -1:
            scene = [actor]
            self.sceneList.append(scene)
            self.classList.append(actorClass)
            self.actOrder.append(len(self.actOrder))
            self.paintOrder.append(len(self.paintOrder))
        else:
            self.sceneList[classIndex].append(actor)

        if doRefresh:
            self.refresh()

    def addActorNoRefresh(self, actor: Actor, location: Location,
                          direction: float = 0.0):
        """Add an actor to the game grid without refreshing."""
        self.addActor(actor, location, direction, doRefresh=False)

    def refresh(self):
        """Refresh the game display."""
        if not self.isRefreshEnabled:
            return

        self._act(False)

    def act(self):
        """Placeholder for the act method.
        This method should be overridden in subclasses to implement specific behavior."""
        pass

    def _act(self, doAct: bool):
        """Execute one game cycle."""
        if doAct:
            self.nbCycles += 1

            # Call act() for all registered listeners
            for listener in self.actListeners:
                with NoAsyncify():  # disable asyncification for act method to avoid overheads
                    listener.act()

            # Act for all actors in proper order
            for i in reversed(range(len(self.actOrder))):
                sceneIndex = self.actOrder[i]
                actors = self.sceneList[sceneIndex]
                for k in reversed(range(len(actors))):
                    actor = actors[k]
                    if actor.isActEnabled():
                        actor.decreaseStepCount()
                        if actor.getStepCount() == 0:
                            actor.decreaseActorSimCount()
                            if self.tileMap:
                                actor.decreaseTileSimCount()
                            with NoAsyncify():  # disable asyncification for act method to avoid overheads
                                actor.act()
                                actor.nbCycles += 1
                                if actor.isActorCollisionEnabled():
                                    collisionActors = actor.getCollisionActors()
                                    if collisionActors:
                                        self.checkActorCollision(actor, collisionActors)
                                actor.initStepCount()

        # Rendering
        self.screen.fill(self.bgColor)

        # Draw background
        if self.gPanel:
            bg_image = self.gPanel.getBackgroundImage()
            if bg_image and self.screen:
                self.screen.blit(bg_image, (0, 0))

        # Draw tilemap if exists
        if self.tileMap and self.screen:
            self.tileMap.draw(self.screen)

        # Draw all actors in proper order
        if self.screen:
            for i in range(len(self.paintOrder)):
                sceneIndex = self.paintOrder[i]
                scene = self.sceneList[sceneIndex]
                for actor in scene:
                    idVisible = actor.getIdVisible()
                    if idVisible >= 0:
                        actor.draw(self.screen, idVisible)

        # Draw navigation bar
        if self._isNavigation:
            # Draw separator line
            pygame.draw.line(self.screen, (128, 128, 128),
                             (0, self.pgHeight), (self.pgWidth, self.pgHeight), 2)
            # Draw navigation bar background
            nav_rect = pygame.Rect(
                0, self.pgHeight, self.pgWidth, self.navigationBarHeight)
            pygame.draw.rect(self.screen, (240, 240, 240), nav_rect)

            # Draw custom UI elements
            if self.nav_buttons:
                for button in self.nav_buttons.values():
                    button.draw(self.screen)
            if self.period_label:
                self.period_label.draw(self.screen)
            if self.period_slider:
                self.period_slider.draw(self.screen)

        if self.screen:
            pygame.display.flip()

    def getRandomLocation(self) -> Location:
        """Return a random location within the game grid."""
        import random
        x = int(self.nbHorzCells * random.random())
        y = int(self.nbVertCells * random.random())
        return Location(x, y)

    def getRandomDirection(self) -> float:
        """Return a random direction 0..360 degrees."""
        import random
        return 360 * random.random()

    def getRandomEmptyLocation(self) -> Optional[Location]:
        """Return an empty random location or None if no empty location exists."""
        location = self.getRandomLocation()
        x = location.x
        y = location.y

        for i in range(self.nbHorzCells):
            for k in range(self.nbVertCells):
                loc = self.getTorusLocation(Location(x + i, y + k))
                if not self.getActorsAt(loc):
                    return loc
        return None

    def getTorusLocation(self, loc: Location) -> Location:
        """Get location wrapped around grid borders."""
        return Location(loc.x % self.nbHorzCells, loc.y % self.nbVertCells)

    def isInGrid(self, location: Location) -> bool:
        """Return true if the location is within the grid."""
        isHorz = (location.x >= 0 and location.x < self.nbHorzCells)
        isVert = (location.y >= 0 and location.y < self.nbVertCells)
        return isHorz and isVert

    def isAtBorder(self, location: Location) -> bool:
        """Return true if the location is at the grid border."""
        isHorz = (location.x == 0 or location.x == self.nbHorzCells - 1)
        isVert = (location.y == 0 or location.y == self.nbVertCells - 1)
        return isHorz or isVert

    def toPoint(self, location: Location) -> Point:
        """Convert grid location to pixel coordinates."""
        x = self.cellSize // 2 + location.x * self.cellSize
        y = self.cellSize // 2 + location.y * self.cellSize
        return Point(x, y)

    def toLocation(self, x: int | Point, y: Optional[int] = None) -> Location:
        """Convert pixel coordinates to grid location."""
        # Adjust y coordinate to account for navigation bar if coordinates are in window space
        if isinstance(x, Point):
            assert y is None
            y = x.y
            x = x.x

        if y >= self.pgHeight:  # If y is beyond the game area, it might be in navigation bar
            y = self.pgHeight - 1  # Clamp to bottom of game area

        if x < 0:
            xCell = ((x + 1) // self.cellSize) - 1
        else:
            xCell = x // self.cellSize
        if y < 0:
            yCell = ((y + 1) // self.cellSize) - 1
        else:
            yCell = y // self.cellSize
        return Location(xCell, yCell)

    def toLocationInGrid(self, x: int | Point, y: int | None = None) -> Location:
        """Convert pixel coordinates to grid location, constrained to grid bounds."""
        if isinstance(x, Point):
            y = x.y
            x = x.x
        assert isinstance(x, int) and (y is None or isinstance(y, int))
        if x < 0:
            x = 0
        if x > self.pgWidth - 1:
            x = self.pgWidth - 1
        if y < 0:
            y = 0
        if y > self.pgHeight - 1:
            y = self.pgHeight - 1
        return self.toLocation(x, y)

    def getActors(self, clazz: type | None = None) -> List[Actor]:
        """Get all actors of given class (or all actors if class is None)."""
        if clazz is None:
            actors = [
                actor for scene in self.sceneList for actor in scene
            ]
        else:
            actors = [
                actor for scene in self.sceneList for actor in scene if isinstance(actor, clazz)
            ]
        return actors

    def getActorsAt(self, location: Location, clazz: type | None = None) -> List[Actor]:
        """Get all actors at given location, optionally filtered by class."""
        actors = []
        for actor in self.getActors():
            if actor.getLocation() == location:
                if clazz is None or isinstance(actor, clazz):
                    actors.append(actor)
        return actors

    def removeActor(self, actor: Actor) -> bool:
        """Remove an actor from the game grid."""
        if actor is None or actor.isRemoved():
            return False

        actor.setRemoved()

        # Find scene index for actor's class
        sceneIndex = -1
        for i, cls in enumerate(self.classList):
            if cls == actor.__class__:
                sceneIndex = i
                break

        if sceneIndex == -1:
            return False

        # Remove actor from scene
        rc = actor in self.sceneList[sceneIndex]
        if rc:
            self.sceneList[sceneIndex].remove(actor)

        # Following code is disabled, the Java version seems broken (but does not cause issues, because in Java the if-statement is never True)
        # If scene is empty, remove scene completely
        # if not self.sceneList[sceneIndex]:
        #    self.sceneList.pop(sceneIndex)
        #    self.classList.pop(sceneIndex)
        #    self.actOrder.pop(sceneIndex)
        #    self.paintOrder.pop(sceneIndex)

        return rc

    def setSimulationPeriod(self, millisec: int):
        """Set the period of the simulation loop."""
        if millisec < 0:
            millisec = 0
        self._simulationPeriod = millisec
        self.simulationPeriodNanos = self.simulationPeriod * 1_000_000
        if self.period_slider and self.period_label:
            self.period_slider.set_value(millisec)
            self.period_label.set_text(f'Period: {millisec}ms')

    def getSimulationPeriod(self) -> int:
        """Get the current simulation period."""
        return self._simulationPeriod

    simulationPeriod = property(getSimulationPeriod, setSimulationPeriod)

    def setPaintOrder(self, *classes):
        """Set the paint order of objects in the game grid."""
        def permutate(lst, classes):
            for k in range(len(classes) - 1, -1, -1):
                sceneIndex = -1
                for i, cls in enumerate(self.classList):
                    if cls == classes[k]:
                        sceneIndex = i
                        break
                if sceneIndex != -1:
                    tmp = []
                    lst.remove(sceneIndex)
                    for i in lst:
                        tmp.append(i)
                    tmp.append(sceneIndex)
                    lst.clear()
                    for i in tmp:
                        lst.append(i)

        permutate(self.paintOrder, classes)

    def setActOrder(self, *classes):
        """Set the act order of objects in the game grid."""
        def permutate(lst, classes):
            for k in range(len(classes) - 1, -1, -1):
                sceneIndex = -1
                for i, cls in enumerate(self.classList):
                    if cls == classes[k]:
                        sceneIndex = i
                        break
                if sceneIndex != -1:
                    tmp = []
                    lst.remove(sceneIndex)
                    for i in lst:
                        tmp.append(i)
                    tmp.append(sceneIndex)
                    lst.clear()
                    for i in tmp:
                        lst.append(i)

        permutate(self.actOrder, classes)

    def doRun(self, changeLabelOnly: bool = False):
        """Start the simulation cycling."""
        run_pause_button = self.nav_buttons.get('run_pause')
        if run_pause_button:
            run_pause_button.set_text('Pause')
        if not changeLabelOnly:
            if self.isRunning:
                return
            self.isPaused = False
            self.isSingleStep = False
            self.isRunning = True

    def doPause(self, changeLabelOnly: bool = False):
        """Pause the simulation cycling."""
        run_pause_button = self.nav_buttons.get('run_pause')
        if run_pause_button:
            run_pause_button.set_text('Run')
        if not changeLabelOnly:
            if not self.isRunning:
                return
            self.isRunning = False
            # The original intent of the following bit was likely
            # to block until the main game loop actually starts pausing.
            # Unclear why this is necessarily needed, and might cause deadlocks if calling doPause() inside act()?
            # Commented out to keep UI responsive. Revisit in case consistency issues arise with doPause()
            # nb = 0
            # while not self.isPaused and nb < 10:
            #    time.sleep(0.1)
            #    nb += 1

    def doStep(self, changeLabelOnly: bool = False):
        """Run one simulation step."""
        if not changeLabelOnly:
            self.doPause()
            self.isSingleStep = True
            self.isRunning = True

    def doReset(self, changeLabelOnly: bool = False):
        """Reset the game grid to initial state."""
        if not changeLabelOnly:
            if self.isRunning:
                self.doPause()

            for listener in self.resetListeners:
                if hasattr(listener, 'reset'):
                    listener.reset()
                else:
                    listener()

            for i in self.actOrder:
                scene = self.sceneList[i]
                for actor in scene:
                    actor.setLocation(actor.getLocationStart())
                    cell_center = self.toPoint(actor.getLocationStart())
                    actor.setPixelLocation(cell_center)
                    actor.setDirection(actor.getDirectionStart())
                    actor.show(actor.getIdVisibleStart())
                    actor.setHorzMirror(False)
                    actor.setVertMirror(False)
                    actor.setActorCollisionEnabled(True)
                    actor.nbCycles = 0
                    self.nbCycles = 0
                    actor.reset()

            self.reset()
            self.refresh()

    def checkActorCollision(self, actor: Actor, collisionActors: List[Actor]) -> None:
        """Check for collisions of actor 'a' with a list of other actors."""
        if not actor.isActorCollisionRearmed():
            return
        for a in collisionActors:
            if self.isActorColliding(actor, a):
                actor._notifyActorCollision(a)

    def isActorColliding(self, a1: Actor, a2: Actor) -> bool:
        """Check if two actors are colliding."""
        id1 = a1.getIdVisible()
        id2 = a2.getIdVisible()

        if id1 == -1 or id2 == -1:  # Not both visible
            return False

        rect1 = a1.getCurrentCollisionRectangle(id1)
        rect2 = a2.getCurrentCollisionRectangle(id2)
        circle1 = a1.getCurrentCollisionCircle(id1)
        circle2 = a2.getCurrentCollisionCircle(id2)
        line1 = a1.getCurrentCollisionLine(id1)
        line2 = a2.getCurrentCollisionLine(id2)
        spot1 = a1.getCurrentCollisionSpot(id1)
        spot2 = a2.getCurrentCollisionSpot(id2)
        type1 = a1.getCurrentCollisionType(id1)
        type2 = a2.getCurrentCollisionType(id2)

        if type1 == CollisionType.CIRCLE and type2 == CollisionType.CIRCLE:
            assert circle1 is not None and circle2 is not None
            return circle1.isIntersecting(circle2)

        if type1 == CollisionType.CIRCLE and type2 == CollisionType.RECTANGLE:
            assert circle1 is not None
            return circle1.isIntersecting(rect2)

        if type1 == CollisionType.RECTANGLE and type2 == CollisionType.CIRCLE:
            assert circle2 is not None
            return circle2.isIntersecting(rect1)

        if type1 == CollisionType.RECTANGLE and type2 == CollisionType.RECTANGLE:
            assert rect1 is not None and rect2 is not None
            if a1.isRotatable() or a2.isRotatable():  # use advanced collision detection (SAT)
                # For better efficiency we check first if the rectangles are far away
                circumradius1 = rect1.getCircumradius()
                circumradius2 = rect2.getCircumradius()
                v1 = GGVector(self.toPoint(a1.getLocation()).x,
                              self.toPoint(a1.getLocation()).y)
                v2 = GGVector(self.toPoint(a2.getLocation()).x,
                              self.toPoint(a2.getLocation()).y)
                distance = v1.sub(v2).magnitude()
                if distance > circumradius1 + circumradius2:
                    return False
                else:
                    return rect1.isIntersecting(rect2)
            else:  # Use standard collision detection with java.awt.Rectangle
                assert rect1 is not None and rect2 is not None
                return rect1.isIntersecting(rect2)

        if type1 == CollisionType.RECTANGLE and type2 == CollisionType.SPOT:
            assert rect1 is not None and spot2 is not None
            return rect1.isIntersecting(spot2, a1.isRotatable())

        if type1 == CollisionType.SPOT and type2 == CollisionType.RECTANGLE:
            assert rect2 is not None and spot1 is not None
            return rect2.isIntersecting(spot1, a2.isRotatable())

        if type1 == CollisionType.CIRCLE and type2 == CollisionType.SPOT:
            assert circle1 is not None and spot2 is not None
            return circle1.isIntersecting(spot2)

        if type1 == CollisionType.SPOT and type2 == CollisionType.CIRCLE:
            assert circle2 is not None and spot1 is not None
            return circle2.isIntersecting(spot1)

        if type1 == CollisionType.SPOT and type2 == CollisionType.SPOT:
            c1 = GGCircle(spot1, 1)
            c2 = GGCircle(spot2, 1)
            return c1.isIntersecting(c2)

        if type1 == CollisionType.SPOT and type2 == CollisionType.IMAGE:
            currentImage2 = a2.getCurrentImage(id2)
            assert spot1 is not None and currentImage2 is not None
            return spot1.isIntersecting(
                a2.getCurrentImageCenter(
                    id2), a2.getCurrentImageDirection(id2),
                currentImage2, a2.isRotatable())

        if type1 == CollisionType.IMAGE and type2 == CollisionType.SPOT:
            currentImage1 = a1.getCurrentImage(id1)
            assert spot2 is not None and currentImage1 is not None
            return spot2.isIntersecting(
                a1.getCurrentImageCenter(
                    id1), a1.getCurrentImageDirection(id1),
                currentImage1, a1.isRotatable())

        if type1 == CollisionType.CIRCLE and type2 == CollisionType.IMAGE:
            currentImage2 = a2.getCurrentImage(id2)
            assert circle1 is not None and currentImage2 is not None
            return circle1.isIntersecting(
                a2.getCurrentImageCenter(
                    id2), a2.getCurrentImageDirection(id2),
                currentImage2, a2.isRotatable())

        if type1 == CollisionType.IMAGE and type2 == CollisionType.CIRCLE:
            currentImage1 = a1.getCurrentImage(id1)
            assert circle2 is not None and currentImage1 is not None
            return circle2.isIntersecting(
                a1.getCurrentImageCenter(
                    id1), a1.getCurrentImageDirection(id1),
                currentImage1, a1.isRotatable())

        if type1 == CollisionType.RECTANGLE and type2 == CollisionType.LINE:
            assert rect1 is not None and line2 is not None
            return rect1.isIntersecting(line2)

        if type1 == CollisionType.LINE and type2 == CollisionType.RECTANGLE:
            assert rect2 is not None and line1 is not None
            return rect2.isIntersecting(line1)

        if type1 == CollisionType.CIRCLE and type2 == CollisionType.LINE:
            assert line2 is not None and circle1 is not None
            return line2.isIntersecting(circle1)

        if type1 == CollisionType.LINE and type2 == CollisionType.CIRCLE:
            assert line1 is not None and circle2 is not None
            return line1.isIntersecting(circle2)

        if type1 == CollisionType.LINE and type2 == CollisionType.LINE:
            assert line1 is not None and line2 is not None
            return line1.isIntersecting(line2)

        if type1 == CollisionType.LINE and type2 == CollisionType.SPOT:
            assert line1 is not None and spot2 is not None
            return line1.isIntersecting(spot2, 1E-6)

        if type1 == CollisionType.SPOT and type2 == CollisionType.LINE:
            assert line2 is not None and spot1 is not None
            return line2.isIntersecting(spot1, 1E-6)

        if type1 == CollisionType.LINE and type2 == CollisionType.IMAGE:
            assert line1 is not None and a2.getCurrentImage(id2) is not None
            return line1.isIntersecting(
                a2.getCurrentImageCenter(
                    id2), a2.getCurrentImageDirection(id2),
                a2.getCurrentImage(id2), a2.isRotatable())

        if type1 == CollisionType.IMAGE and type2 == CollisionType.LINE:
            assert line2 is not None and a1.getCurrentImage(id1) is not None
            return line2.isIntersecting(
                a1.getCurrentImageCenter(
                    id1), a1.getCurrentImageDirection(id1),
                a1.getCurrentImage(id1), a1.isRotatable())

        return False

    def reset(self):
        """
        Empty method called when the reset button is hit or doReset() is called.
        Override to get your own notification.
        """
        pass

    def handleEvents(self):
        """Handle all pygame events."""
        for event in pygame.event.get():
            if event.type == pygame.QUIT:
                self.quit()
            elif event.type == pygame.KEYDOWN:
                self.handleKeyDown(event)
            elif event.type == pygame.KEYUP:
                self.handleKeyUp(event)
            elif event.type == pygame.MOUSEBUTTONDOWN:
                self.handleMouseDown(event)
            elif event.type == pygame.MOUSEBUTTONUP:
                self.handleMouseUp(event)
            elif event.type == pygame.MOUSEMOTION:
                self.handleMouseMotion(event)

            # Handle custom UI events
            self.handleCustomUIEvents(event)

    def handleCustomUIEvents(self, event):
        """Handle events for custom UI elements."""
        if not self._isNavigation:
            return

        # Handle button events
        for button_name, button in self.nav_buttons.items():
            button.handle_event(event)

        # Handle slider events
        if self.period_slider and self.period_slider.handle_event(event):
            new_period = int(self.period_slider.get_value())
            self.setSimulationPeriod(new_period)

    def handleKeyDown(self, event: pygame.event.Event):
        """Handle key press events."""
        java_event = KeyEvent.fromPygameEvent(event)
        self.keyCode = java_event.getKeyCode()
        self.keyCodePressed = self.keyCode
        self.keyChar = java_event.getKeyChar()
        self.keyModifiers = java_event.getModifiers()
        self.gotKey = True

        # Notify key listeners
        listeners = [listener.keyPressed for listener in self.keyListeners if hasattr(
            listener, 'keyPressed')]
        if self._keyPressed:
            listeners.append(self._keyPressed)

        for listener in listeners:
            if listener(java_event):
                return

    def handleKeyUp(self, event: pygame.event.Event):
        """Handle key release events."""
        java_event = KeyEvent.fromPygameEvent(event)
        self.keyCodePressed = None

        # Notify key listeners
        listeners = [listener.keyReleased for listener in self.keyListeners if hasattr(
            listener, 'keyReleased')]
        if self._keyReleased:
            listeners.append(self._keyReleased)

        for listener in listeners:
            if listener(java_event):
                return

    def handleMouseDown(self, event: pygame.event.Event):
        """Handle mouse button press events."""
        if not self.isMouseEnabled:
            return

        pos = event.pos

        # Check if click is in navigation bar area
        if self._isNavigation and pos[1] >= self.pgHeight:
            return  # Let custom UI handle navigation bar clicks

        button = event.button

        if button == pygame.BUTTON_LEFT:  # Left click
            self.ggNotifyMouseEvent(pos, GGMouse.lPress)
        elif button in (pygame.BUTTON_RIGHT, pygame.BUTTON_MIDDLE):  # Right click
            self.ggNotifyMouseEvent(pos, GGMouse.rPress)

        java_event = MouseEvent.fromPygameEvent(event)
        listeners = [listener.mousePressed for listener in self.javaMouseListeners if hasattr(
            listener, 'mousePressed')]
        if self._mousePressed:
            listeners.append(self._mousePressed)

        for listener in listeners:
            if listener(java_event):
                return

    def handleMouseUp(self, event: pygame.event.Event):
        """Handle mouse button release events."""
        if not self.isMouseEnabled:
            return

        pos = event.pos

        # Check if click is in navigation bar area
        if self._isNavigation and pos[1] >= self.pgHeight:
            return  # Let custom UI handle navigation bar clicks

        button = event.button

        if button == pygame.BUTTON_LEFT:  # Left click
            self.ggNotifyMouseEvent(pos, GGMouse.lRelease)
        elif button in (pygame.BUTTON_RIGHT, pygame.BUTTON_MIDDLE):  # Right click
            self.ggNotifyMouseEvent(pos, GGMouse.rRelease)

        java_event = MouseEvent.fromPygameEvent(event)
        listeners = [listener.mouseReleased for listener in self.javaMouseListeners if hasattr(
            listener, 'mouseReleased')]
        if self._mouseReleased:
            listeners.append(self._mouseReleased)

        for listener in listeners:
            if listener(java_event):
                return

    def handleMouseMotion(self, event: pygame.event.Event):
        """Handle mouse motion events."""
        if not self.isMouseEnabled:
            return

        pos = event.pos

        # Check if motion is in navigation bar area
        if self._isNavigation and pos[1] >= self.pgHeight:
            return  # Let custom UI handle navigation bar events

        buttons = event.buttons

        if buttons[0]:  # Left button
            self.ggNotifyMouseEvent(pos, GGMouse.lDrag)
            drag = True
        elif buttons[1] or buttons[2]:  # Right button
            self.ggNotifyMouseEvent(pos, GGMouse.rDrag)
            drag = True
        else:
            self.ggNotifyMouseEvent(pos, GGMouse.move)
            drag = False

        java_event = MouseEvent.fromPygameEvent(event)
        if drag:
            listeners = [listener.mouseDragged for listener in self.javaMouseListeners if hasattr(
                listener, 'mouseDragged')]
            if self._mouseDragged:
                listeners.append(self._mouseDragged)
        else:
            listeners = [listener.mouseMoved for listener in self.javaMouseListeners if hasattr(
                listener, 'mouseMoved')]
            if self._mouseMoved:
                listeners.append(self._mouseMoved)

        for listener in listeners:
            if listener(java_event):
                return

    def ggNotifyMouseEvent(self, pos, mask):
        """Notify all mouse listeners of an event."""
        for listener, eventMask in zip(self.ggMouseListeners, self.ggMouseEventMasks):
            if eventMask & mask:
                mouse = GGMouse.create(listener, mask, pos[0], pos[1])
                if listener.mouseEvent(mouse):
                    return

    def addKeyListener(self, listener: 'KeyListener'):
        """Add a keyboard event listener."""
        if not hasattr(self, 'keyListeners'):
            self.keyListeners = []
        self.keyListeners.append(listener)

    def removeKeyListener(self, listener: 'KeyListener'):
        """Remove a keyboard event listener."""
        if hasattr(self, 'keyListeners'):
            self.keyListeners.remove(listener)

    def setKeyPressedHandler(self, handler):
        """Set the key pressed handler."""
        self._keyPressed = handler

    def getKeyPressedHandler(self):
        """Get the key pressed handler."""
        return self._keyPressed

    keyPressed = property(getKeyPressedHandler, setKeyPressedHandler)

    def setKeyReleasedHandler(self, handler):
        """Set the key released handler."""
        self._keyReleased = handler

    def getKeyReleasedHandler(self):
        """Get the key released handler."""
        return self._keyReleased

    keyReleased = property(getKeyReleasedHandler, setKeyReleasedHandler)

    def setMouseEnabled(self, enabled):
        """Enable or disable mouse events."""
        self.isMouseEnabled = enabled

    def isKeyPressed(self, keyCode):
        """Check if a specific key is currently pressed."""
        keyCodesPressed = pygame.key.get_pressed()
        return keyCodesPressed[keyCode]

    def addMouseListener(self, listener: GGMouseListener | MouseListener, mouseEventMask: int | None = None):
        """
        If mouseEventMasks is provided, a GGMouseListener is expected.
        Otherwise, a MouseListener is expected. 

        In the case of a GGMouseListener:
        Adds a GGMouseListener to get notifications from mouse events.
        More than one GGMouseListener may be registered. 
        They are called in the order they are added.
        Only the events defined as OR-combination in the specified mask are notified.
        If the mouse was disabled, it is enabled now.

        In the case of a MouseListener:
        Adds a MouseListener to get notifications from mouse events.
        More than one MouseListener may be registered. 
        They are called in the order they are added.
        The mouse is enabled if it was not enabled before.
        """
        if isinstance(listener, GGMouseListener):
            if mouseEventMask is None:
                raise ValueError(
                    "mouseEventMask must be provided for GGMouseListener")
            self.ggMouseListeners.append(listener)
            self.ggMouseEventMasks.append(mouseEventMask)

        elif isinstance(listener, MouseListener):
            if mouseEventMask is not None:
                raise ValueError(
                    "mouseEventMask must not be provided for MouseListener")
            self.javaMouseListeners.append(listener)

        else:
            raise ValueError(
                "Listener must be GGMouseListener or MouseListener")

        self._updateMouseEnabled()

    def removeMouseListener(self, listener: GGMouseListener | MouseListener):
        if isinstance(listener, GGMouseListener):
            if listener in self.ggMouseListeners:
                index = self.ggMouseListeners.index(listener)
                self.ggMouseListeners.pop(index)
                self.ggMouseEventMasks.pop(index)

        elif isinstance(listener, MouseListener):
            if listener in self.javaMouseListeners:
                self.javaMouseListeners.remove(listener)

        else:
            raise ValueError(
                "Listener must be GGMouseListener or MouseListener")

        if not self.ggMouseListeners and not self.javaMouseListeners:
            self.isMouseEnabled = False

    def setMousePressedHandler(self, handler):
        self._mousePressed = handler
        self._updateMouseEnabled()

    def getMousePressedHandler(self):
        return self._mousePressed

    mousePressed = property(getMousePressedHandler, setMousePressedHandler)

    def setMouseReleasedHandler(self, handler):
        self._mouseReleased = handler
        self._updateMouseEnabled()

    def getMouseReleasedHandler(self):
        return self._mouseReleased

    mouseReleased = property(getMouseReleasedHandler, setMouseReleasedHandler)

    def setMouseDraggedHandler(self, handler):
        self._mouseDragged = handler
        self._updateMouseEnabled()

    def getMouseDraggedHandler(self):
        return self._mouseDragged

    mouseDragged = property(getMouseDraggedHandler, setMouseDraggedHandler)

    def setMouseMovedHandler(self, handler):
        self._mouseMoved = handler
        self._updateMouseEnabled()

    def getMouseMovedHandler(self):
        return self._mouseMoved

    mouseMoved = property(getMouseMovedHandler, setMouseMovedHandler)

    def setMouseEventHandler(self, handler):
        """
        Set the mouse event handler.
        This handler is called for all mouse events.
        """
        self._mouseEvent = handler
        self._updateMouseEnabled()

    def getMouseEventHandler(self):
        """Get the mouse event handler."""
        return self._mouseEvent

    mouseEvent = property(getMouseEventHandler, setMouseEventHandler)

    def _updateMouseEnabled(self):
        """
        Update the mouse enabled state based on registered listeners.
        If there are no listeners, mouse events are disabled.
        """
        self.isMouseEnabled = bool(
            self.ggMouseListeners or
            self.javaMouseListeners or
            self._mousePressed or
            self._mouseReleased or
            self._mouseDragged or
            self._mouseMoved or
            self._mouseEvent
        )

    def setActorOnTop(self, actor: 'Actor'):
        """
        Puts the given actor at last place in the corresponding scene list,
        in order to act first and to be drawn on top of other actors
        of the same class.
        """
        scene = self.getScene(actor.__class__)
        if scene is None:
            return

        index = scene.index(actor)
        scene.append(actor)
        scene.pop(index)

    def setActorOnBottom(self, actor: 'Actor'):
        """
        Puts the given actor at first place in the corresponding scene list,
        in order to act last and to be drawn on the bottom of other actors
        of the same class.
        """
        scene = self.getScene(actor.__class__)
        if scene is None:
            return

        index = scene.index(actor)
        scene.insert(0, actor)
        scene.pop(index + 1)

    def shiftSceneOrder(self, actors: List['Actor'], forward: bool) -> Optional['Actor']:
        """
        Shifts the actors of the given actor list in the corresponding
        scene list forward or backward.
        """
        if not actors:
            return None

        tmp = []
        tmp_indexes = []
        scene = self.getScene(actors[0].__class__)
        if scene is None:
            return None

        # Copy concerned actors and their indices
        for i, actor in enumerate(scene):
            if actor in actors:
                tmp.append(actor)
                tmp_indexes.append(i)

        size = len(tmp)

        # Roll list tmp (but not tmp_indexes)
        if forward:
            last = tmp[-1]
            for i in range(size - 2, -1, -1):
                tmp[i + 1] = tmp[i]
            tmp[0] = last
        else:
            first = tmp[0]
            for i in range(1, size):
                tmp[i - 1] = tmp[i]
            tmp[size - 1] = first

        # Copy list back in scene list
        for i in range(size):
            scene[tmp_indexes[i]] = tmp[i]

        return tmp[size - 1]

    def reverseSceneOrder(self, actors: List['Actor']) -> Optional['Actor']:
        """
        Reverses the order of the given actor list in the corresponding scene list.
        """
        if not actors:
            return None

        tmp = []
        tmp_indexes = []
        scene = self.getScene(actors[0].__class__)
        if scene is None:
            return None

        # Copy concerned actors and their indices
        for i, actor in enumerate(scene):
            if actor in actors:
                tmp.append(actor)
                tmp_indexes.append(i)

        size = len(tmp)
        tmp1 = tmp[::-1]  # Reverse list

        # Copy list back in scene list
        for i in range(size):
            scene[tmp_indexes[i]] = tmp1[i]

        return tmp1[size - 1]

    def setSceneOrder(self, actors: List['Actor']):
        """
        Sets the act and paint order of the actors in the given list by
        rearranging their scene list to the order in the given list.
        """
        if not actors:
            return

        tmp = []
        tmp_indexes = []
        scene = self.getScene(actors[0].__class__)
        if scene is None:
            return

        # Copy indices of concerned actors
        for i, actor in enumerate(scene):
            if actor in actors and actor not in tmp:
                tmp.append(actor)
                tmp_indexes.append(i)

        # Copy actor list back in scene list
        for i, actor in enumerate(actors):
            scene[tmp_indexes[i]] = actor

    def getScene(self, clazz: type) -> Optional[List['Actor']]:
        """Get the scene for the given class."""
        scene_index = -1
        tmp = self.classList.copy()

        # Search the scene index
        for i, cls in enumerate(tmp):
            if cls == clazz:
                scene_index = i
                break

        if scene_index == -1:  # class not found
            return None
        return self.sceneList[scene_index]

    # Key handling methods
    def addKeyRepeatListener(self, listener: GGKeyRepeatListener | Callable):
        """
        Adds a GGKeyRepeatListener with default period (20 ms).
        listener: The GGKeyRepeatListener to register, or a callable that accepts the same parameters as keyRepeated.
        The latter version is a Jython feature with seemingly little documentation, but is used in many GameGrid examples.
        [QUOTE] Python functions can be directly passed to Java methods that take a single method interface (such as Callable or Runnable) [END QUOTE]
        https://www.jython.org/jython-old-sites/latest.html#jython-2-5-2-release-notes
        """
        if isinstance(listener, GGKeyRepeatListener):
            self.keyRepeatListeners.append(listener.keyRepeated)
        elif callable(listener):
            self.keyRepeatListeners.append(listener)
        else:
            raise TypeError("Listener must be GGKeyRepeatListener or callable")
        self.keyRepeatHandler.startThread()

    def removeKeyRepeatListener(self, listener: GGKeyRepeatListener | Callable):
        """Removes a previously registered GGKeyRepeatListener."""
        if isinstance(listener, GGKeyRepeatListener):
            listener = listener.keyRepeated
        self.keyRepeatListeners.remove(listener)
        if not self.keyRepeatListeners and not self._keyRepeated:
            self.keyRepeatHandler.stopThread()

    def setKeyRepeatedHandler(self, handler):
        """Set the key repeated handler."""
        self._keyRepeated = handler
        self.keyRepeatHandler.startThread()
        if not self.keyRepeatListeners and not self._keyRepeated:
            self.keyRepeatHandler.stopThread()

    def getKeyRepeatedHandler(self):
        """Get the key repeated handler."""
        return self._keyRepeated

    keyRepeated = property(getKeyRepeatedHandler, setKeyRepeatedHandler)

    def setKeyRepeatPeriod(self, keyRepeatPeriod: int) -> int:
        """Sets the time between two successive key repeat events."""
        period = self._keyRepeatPeriod
        self._keyRepeatPeriod = keyRepeatPeriod
        return period

    keyRepeatPeriod = property(None, setKeyRepeatPeriod)

    def getPressedKeyCodes(self) -> List[int]:
        """Returns a list of the key codes of all keys currently pressed."""
        return self.keyRepeatHandler.getPressedKeyCodes()

    def actAll(self):
        """Execute one complete simulation cycle"""
        self._act(True)

    def addActListener(self, listener):
        """Register an act listener"""
        self.actListeners.append(listener)

    def createTileMap(self, nbHorzTiles:int, nbVertTiles:int, tileWidth:int, tileHeight:int):
        """Create a tile map with the given dimensions."""
        raise NotImplementedError("Tile map functionality is not implemented yet.")

    def addNavigationListener(self, listener):
        """Register a navigation listener"""
        if hasattr(self, 'frame'):
            self.navigationListener = listener

    def getIsNavigation(self):
        """Get navigation bar enabled state."""
        return self._isNavigation

    def setIsNavigation(self, isNavigation):
        """Set navigation bar enabled state."""
        self._isNavigation = isNavigation
        old_height = self.navigationBarHeight
        self.navigationBarHeight = self.NAVIGATION_BAR_HEIGHT if isNavigation else 0

        # Recreate screen if navigation state changed
        if (old_height == 0) != (self.navigationBarHeight == 0):
            if self.screen:
                self.screen = pygame.display.set_mode(
                    (self.nbHorzCells * self.cellSize,
                     self.nbVertCells * self.cellSize + self.navigationBarHeight))

            if isNavigation and not self.nav_buttons:
                self.setupNavigationBar()
            elif not isNavigation:
                self.nav_buttons = {}
                self.period_slider = None
                self.period_label = None

    isNavigation = property(getIsNavigation, setIsNavigation)

    def addResetListener(self, listener):
        """Register a reset listener"""
        self.resetListeners.append(listener)

    def addExitListener(self, listener):
        """Register an exit listener"""
        if hasattr(self, 'frame'):
            self.exitListener = listener

    def addWindowStateListener(self, listener):
        """Register a window state listener"""
        if hasattr(self, 'frame'):
            self.windowStateListener = listener

    def kbhit(self):
        """Check if a key was pressed since last getKeyChar() or getKeyCode()"""
        time.sleep(0.001)
        return self.gotKey

    def getKeyChar(self):
        """Get the character of the last key pressed"""
        if self.gotKey:
            self.gotKey = False
            return self.keyChar
        else:
            return None

    def getKeyCharWait(self):
        """Wait for a key press and return its character"""
        ch = None
        while ch is None and not self.isDisposed():
            ch = self.getKeyChar()
            time.sleep(0.01)
        if self.isDisposed():
            return None
        return ch

    def getKeyCode(self):
        """Get the code of the last key pressed"""
        if self.gotKey:
            self.gotKey = False
            return self.keyCode
        else:
            return None

    def getKeyCodeWait(self):
        """Wait for a key press and return its code"""
        code = None
        while code is None and not self.isDisposed():
            code = self.getKeyCode()
            time.sleep(0.01)
        if self.isDisposed():
            return None
        return code

    def getKeyModifiers(self):
        """Get the modifiers of the last key press"""
        return self.keyModifiers

    def getKeyModifiersText(self):
        """Get the modifier text of the last key press"""
        return self.keyModifiersText


    def getNumberOfActorsAt(self, location, clazz=None):
        """Get number of actors at location"""
        return len(self.getActorsAt(location, clazz))

    def getNumberOfActors(self, clazz=None):
        """Get number of actors of class"""
        return len(self.getActors(clazz))

    def isEmpty(self, location):
        """Check if location has no actors"""
        return len(self.getActorsAt(location)) == 0

    def getOccupiedLocations(self):
        """Get all locations with actors"""
        locations = []
        for x in range(self.nbHorzCells):
            for y in range(self.nbVertCells):
                location = Location(x, y)
                if self.getActorsAt(location):
                    locations.append(location)
        return locations

    def getEmptyLocations(self):
        """Get all locations without actors"""
        locations = []
        for x in range(self.nbHorzCells):
            for y in range(self.nbVertCells):
                location = Location(x, y)
                if not self.getActorsAt(location):
                    locations.append(location)
        return locations

    def getOneActorAt(self, location, clazz=None):
        """Get topmost actor at location"""
        actors = self.getActorsAt(location, clazz)
        if not actors:
            return None
        return actors[-1]

    def getOneActor(self, clazz=None):
        """Get topmost actor of class"""
        actors = self.getActors(clazz)
        if not actors:
            return None
        return actors[-1]

    def removeAllActors(self):
        """Remove all actors"""
        actors = self.getActors()
        count = 0
        for actor in actors:
            if self.removeActor(actor):
                count += 1
        return count

    def removeActors(self, clazz=None):
        """Remove all actors of class"""
        if clazz is None:
            return self.removeAllActors()

        actors = self.getActors(clazz)
        count = 0
        for actor in actors:
            if self.removeActor(actor):
                count += 1
        return count

    def removeActorsAt(self, location, clazz=None):
        """Remove all actors at location"""
        actors = self.getActorsAt(location, clazz)
        count = 0
        for actor in actors:
            if self.removeActor(actor):
                count += 1
        return count

    def getPaintOrderList(self, clazz=None):
        """Get actors in paint order"""
        actors = []
        for i in range(len(self.paintOrder)):
            scene_index = self.paintOrder[i]
            scene = self.sceneList[scene_index].copy()
            for actor in scene:
                if clazz is None or isinstance(actor, clazz):
                    actors.append(actor)
        return actors

    def setActEnabled(self, enable):
        """Enable/disable simulation cycle"""
        self.isActEnabled = enable

    def stopGameThread(self):
        """Stop the game thread"""
        self.isGameThreadRunning = False

    def show(self):
        """Show the game window"""
        width = self.nbHorzCells * self.cellSize
        height = self.nbVertCells * self.cellSize + self.navigationBarHeight
        self.screen = pygame.display.set_mode((width, height))
        self._act(False)

    def hide(self):
        """Hide the game window"""
        pass

    def setTitle(self, text):
        """Set window title"""
        pygame.display.set_caption(text)

    def isShown(self):
        """Check if window is visible"""
        return pygame.display.get_active()

    def isDisposed(self):
        """Check if window is disposed"""
        return self._disposed

    def setPosition(self, ulx, uly):
        """Set window position
        Not supported in WebTigerPython
        """
        pass

    def getPosition(self):
        """Get window position"""
        info = pygame.display.get_window_position()
        return (info[0], info[1])

    def isUndecorated(self):
        """Check if window is undecorated"""
        surf = pygame.display.get_surface()
        if surf is None:
            return False
        return surf.get_flags() & pygame.NOFRAME

    def addStatusBar(self, height):
        """Add status bar to window"""
        self.statusBarHeight = height
        self.statusText = ""
        self.statusFont = None
        self.statusColor = None
        self.isStatusBarVisible = True

    def setStatusText(self, text, font=None, color=None):
        """Set status bar text"""
        self.statusText = text
        self.statusFont = font
        self.statusColor = color

    def showStatusBar(self, show):
        """Show/hide status bar"""
        self.isStatusBarVisible = show

    def getAreaSize(self):
        """Get size of window"""
        surface = pygame.display.get_surface()
        if not surface:
            return (0, 0)
        return surface.get_size()

    def getMouseLocation(self):
        """Get cell location under mouse pointer"""
        pos = pygame.mouse.get_pos()
        if pos is None:
            return None
        return self.toLocationInGrid(pos[0], pos[1])
    
    def dispose(self):
        self._disposed = True
        defaultrunner.callback("closeTab", data=["gamegrid"])

    def quit(self):
        """Dispose window and resources"""
        if self.isDisposed():
            return
        self._disposed = True
        self.isActEnabled = False
        self.doPause()
        self.stopGameThread()
        self.hide()
        pygame.quit()

    @staticmethod
    def disposeAll():
        """Dispose all GameGrid instances"""
        if GameGrid.myInstance:
            GameGrid.myInstance.dispose()
            GameGrid.myInstance = None

    def playSound(self, sound: GGSound | str) -> SoundPlayer:
        sound_path = sound if isinstance(sound, str) else sound.getPath()
        player = SoundPlayer(sound_path)
        player.setVolume(1000)
        player.play()
        return player

    def playLoop(self, sound: GGSound | str) -> SoundPlayer:
        sound_path = sound if isinstance(sound, str) else sound.getPath()
        player = SoundPlayer(sound_path)
        player.setVolume(1000)
        player.playLoop()
        return player

    def getDiagonalLocations(self, location, up):
        """Get locations on diagonal line through location."""
        sign = 1 if up else -1
        diag_locs = []
        for i in range(self.nbHorzCells + 1):
            loc = Location(i, sign * i + (location.y - sign * location.x))
            if (loc.x >= 0 and loc.x < self.nbHorzCells and
                    loc.y >= 0 and loc.y < self.nbVertCells):
                diag_locs.append(loc)
        return diag_locs

    def getLineLocations(self, loc1, loc2, interjacent):
        """Get locations on line between loc1 and loc2."""
        line_locs = []

        # Special case: vertical line
        if loc1.x == loc2.x:
            if interjacent:
                if loc1 == loc2:
                    return line_locs
                for y in range(min(loc1.y, loc2.y) + 1, max(loc1.y, loc2.y)):
                    loc = Location(loc1.x, y)
                    if self.isInGrid(loc):
                        line_locs.append(loc)
            else:
                if loc1 == loc2:
                    line_locs.append(loc1)
                    return line_locs
                for y in range(self.nbVertCells):
                    line_locs.append(Location(loc1.x, y))
            return line_locs

        # Ensure loc1.x < loc2.x
        if loc1.x > loc2.x:
            loc1, loc2 = loc2, loc1

        # Find points on line
        if interjacent:
            for x in range(loc1.x + 1, loc2.x):
                inc = (loc2.y - loc1.y) / (loc2.x - loc1.x)
                y = loc1.y + (x - loc1.x) * inc
                epsilon = 1e-6
                if abs(y - int(y)) < epsilon:
                    loc = Location(x, int(y))
                    if self.isInGrid(loc):
                        line_locs.append(loc)
        else:
            for x in range(self.nbHorzCells):
                inc = (loc2.y - loc1.y) / (loc2.x - loc1.x)
                y = loc1.y + (x - loc1.x) * inc
                epsilon = 1e-6
                if abs(y - int(y)) < epsilon:
                    loc = Location(x, int(y))
                    if self.isInGrid(loc):
                        line_locs.append(loc)

        return line_locs

    def isTileColliding(self, a, location):
        """Check if the given actor and the tile at the given location are colliding."""
        if self.tileMap is None:
            return False

        id = a.getIdVisible()
        if id == -1:  # Not visible
            return False

        if not self.tileMap.isTileCollisionEnabled(location):
            return False

        rect1 = a.getCurrentCollisionRectangle(id)
        rect2 = self.tileMap.getCurrentCollisionRectangle(location)
        circle1 = a.getCurrentCollisionCircle(id)
        circle2 = self.tileMap.getCurrentCollisionCircle(location)
        line1 = a.getCurrentCollisionLine(id)
        line2 = self.tileMap.getCurrentCollisionLine(location)
        spot1 = a.getCurrentCollisionSpot(id)
        spot2 = self.tileMap.getCurrentCollisionSpot(location)
        type1 = a.getCurrentCollisionType(id)
        type2 = self.tileMap.getCurrentCollisionType(location)

        # CIRCLE vs CIRCLE
        if type1 == CollisionType.CIRCLE and type2 == CollisionType.CIRCLE:
            return circle1.isIntersecting(circle2)

        # CIRCLE vs RECTANGLE
        if type1 == CollisionType.CIRCLE and type2 == CollisionType.RECTANGLE:
            return circle1.isIntersecting(rect2)

        # RECTANGLE vs CIRCLE
        if type1 == CollisionType.RECTANGLE and type2 == CollisionType.CIRCLE:
            return circle2.isIntersecting(rect1)

        # RECTANGLE vs RECTANGLE
        if type1 == CollisionType.RECTANGLE and type2 == CollisionType.RECTANGLE:
            if a.isRotatable():  # Use advanced collision detection (SAT)
                # For better efficiency check if rectangles are far away first
                circumradius1 = rect1.getCircumradius()
                circumradius2 = rect2.getCircumradius()
                v1 = GGVector(*self.toPoint(a.getLocation()))
                v2 = GGVector(*self.tileMap.getCenter(location))
                distance = v1.sub(v2).magnitude()
                if distance > circumradius1 + circumradius2:
                    return False
                else:
                    return rect1.isIntersecting(rect2)
            else:
                return rect1.isIntersecting(rect2)


        # Add other collision checks as needed...
        return False

    def checkTileCollision(self, actor, collisionTiles):
        """Check for collision between actor and tiles."""
        # Use copy to avoid concurrency
        tmp = collisionTiles.copy()

        if actor.isTileCollisionRearmed():
            for loc in tmp:
                if self.isTileColliding(actor, loc):
                    actor.notifyTileCollision(loc)

    def getTouchedActors(self, clazz=None):
        """Get actors touched by mouse"""
        pos = pygame.mouse.get_pos()
        touched_actors = []
        if pos is None:
            return touched_actors

        actors = self.getActors(clazz)
        for actor in actors:
            v = GGVector(pos[0], pos[1])
            v = v.sub(GGVector(*actor.getLocationOffset()))
            id_visible = actor.getIdVisible()
            if id_visible == -1:
                continue

            intersects = False
            interaction_type = actor.getCurrentInteractionType(id_visible)

            if interaction_type == CollisionType.IMAGE:
                intersects = v.isIntersecting(
                    actor.getCurrentImageCenter(id_visible),
                    actor.getCurrentImageDirection(id_visible),
                    actor.getCurrentImage(id_visible),
                    actor.isRotatable())
            elif interaction_type == CollisionType.RECTANGLE:
                intersects = actor.getCurrentInteractionRectangle(id_visible).isIntersecting(
                    v, actor.isRotatable())
            elif interaction_type == CollisionType.CIRCLE:
                intersects = actor.getCurrentInteractionCircle(
                    id_visible).isIntersecting(v)

            if intersects:
                touched_actors.append(actor)

        return touched_actors

    def getMouseTouchTop(self, clazz=None):
        """Get topmost actor touched by mouse"""
        touched_actors = self.getTouchedActors(clazz)
        max_index = -1
        top_actor = None

        for actor in touched_actors:
            if actor.getMouseTouchListener() is not None:
                index = self.getPaintOrderList(clazz).index(actor)
                if index > max_index:
                    max_index = index
                    top_actor = actor

        return top_actor

    def setDoubleClickDelay(self, delay):
        """Set the double-click delay time"""
        if delay == 0:
            self.doubleClickTime = 0
        else:
            if delay < 0:
                # Get system double-click setting
                self.doubleClickTime = pygame.mouse.get_double_click_time()
            else:
                self.doubleClickTime = delay

            # Create timer for double-click detection
            self.doubleClickTimer = pygame.time.set_timer(
                pygame.USEREVENT, self.doubleClickTime)

    def getDoubleClickDelay(self):
        """Get the current double-click delay"""
        return self.doubleClickTime

    doubleClickDelay = property(getDoubleClickDelay, setDoubleClickDelay)

    # TODO make this a static method without breaking asyncification
    def delay(self, delay_time_ms):
        """
        Blocking delay for a specified time in milliseconds.
        We rely on the Asyncifier to opportunistically replace this with an async sleep when possible.
        """
        time.sleep(delay_time_ms/1000)

    class KeyRepeatHandler(KeyListener):
        """Helper class for key repeat handling."""

        def __init__(self, game_grid):
            self.game_grid = game_grid
            self.pressedKeyCodes = []
            self.isRepeatThreadRunning = False
            self._repeat_task = None

        def getPressedKeyCodes(self):
            """Get list of currently pressed keys."""
            return self.pressedKeyCodes.copy()

        def startThread(self):
            """Start key repeat thread."""
            if not self.isRepeatThreadRunning:
                self.isRepeatThreadRunning = True
                self._repeat_task = run_as_task(self.run)

        def stopThread(self):
            """Stop key repeat thread."""
            self.isRepeatThreadRunning = False
            if self._repeat_task:
                kill_task(self._repeat_task)
                self._repeat_task = None

        def keyPressed(self, evt: 'KeyEvent'):
            """Handle key press event."""
            code = evt.keyCode
            if code not in self.pressedKeyCodes:
                self.pressedKeyCodes.append(code)
            return False

        def keyReleased(self, evt: 'KeyEvent'):
            """Handle key release event."""
            code = evt.keyCode
            if code in self.pressedKeyCodes:
                self.pressedKeyCodes.remove(code)
            return False

        async def run(self):
            """Main thread loop."""
            while self.isRepeatThreadRunning:
                # Notify all key repeat listeners
                listeners = list(self.game_grid.keyRepeatListeners)
                if self.game_grid._keyRepeated:  # Check if a key repeated handler is set
                    listeners.append(self.game_grid._keyRepeated)

                for listener in listeners:
                    for code in self.pressedKeyCodes:
                        listener(code)

                await asyncio.sleep(self.game_grid._keyRepeatPeriod / 1000)

    class ModelessOptionPane:
        """Class for creating a modeless dialog without controls."""

        def __init__(self, parent, x, y, size, isModal=False):
            self.dialog = pygame.Surface((size.width, size.height))
            self.pos = (x, y)
            self.size = size
            self.text = ""
            self.visible = True

        def setText(self, text):
            self.text = text

        def setVisible(self, visible):
            self.visible = visible

        def getDialog(self):
            return self

        def dispose(self):
            self.visible = False

    class MyProperties:
        """Class for handling property files."""

        def __init__(self, verbose=False):
            self.properties = {}
            self.verbose = verbose

        def search(self):
            """Search for property file."""
            try:
                with open("gamegrid.properties", "r") as f:
                    for line in f:
                        if line.strip() and not line.startswith("#"):
                            key, value = line.split("=", 1)
                            self.properties[key.strip()] = value.strip()
                return True
            except:
                return False

        def getStringValue(self, key):
            """Get string value from properties."""
            return self.properties.get(key)

        def getIntArray(self, key, size):
            """Get integer array from properties."""
            value = self.getStringValue(key)
            if value is None:
                return None
            try:
                values = [int(x.strip()) for x in value.split(",")]
                if len(values) == size:
                    return values
            except:
                pass
            return None
