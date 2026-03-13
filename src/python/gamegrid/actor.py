import math
from dataclasses import dataclass
from typing import Callable, Dict, List, Optional, Tuple, Type, Union

import gamegrid
import gamegrid.actor
import pygame
from java.awt import Color, Point

from .ggcircle import GGCircle
from .ggcollisionarea import CollisionType, GGCollisionArea
from .gginteractionarea import GGInteractionArea, InteractionType
from .ggline import GGLine
from .ggmouse import GGMouse
from .ggmouselistener import GGMouseListener
from .ggmousetouchlistener import GGMouseTouchListener
from .ggrectangle import GGRectangle
from .ggsprite import GGSprite
from .ggspritestore import GGSpriteStore
from .ggtypechecking import gg_isinstance as isinstance
from .ggtypechecking import register_type
from .ggvector import GGVector
from .location import Location


@register_type
class Actor:
    """
    Class that holds sprite icons that plays the role of an actor in the game's game grid.
    The actor's image may only be positioned in the center of cells.
    """

    def __init__(self, *args):
        """
        Multiple constructors implemented through argument checking
        """
        self.gameGrid = None
        self.nbCycles = 0
        self.gridLimit = 2500  # Pixel number limit from small to big window
        self.location = Location(0, 0)
        self.startLocation = Location(0, 0)
        self.sprites = []
        self.direction = 0
        self.rotationIndex = 0
        self.startDirection = 0
        self.imageWidths = []
        self.imageHeights = []
        self.bufferedImages = []
        self.borderListener = self
        self.actorCollisionListener = self
        self.tileCollisionListener = self
        self._isRotatable = False
        self.stepCountStart = 1
        self.stepCount = 1
        self.idVisible = 0
        self.idVisibleStart = 0
        self.collisionActors = []
        self.collisionTiles = []
        self.actorSimCount = 0
        self.tileSimCount = 0
        self._isHorzMirror = False
        self._isVertMirror = False
        self._isActEnabled = True
        self._isActorCollisionEnabled = True
        self._isTileCollisionEnabled = True
        self.locationOffset = (0, 0)
        self.onTopOnly = False
        self._isRemoved = False
        self.xDouble = 0.0
        self.yDouble = 0.0

        # Mouse-related attributes
        self.mouseAdapter = None
        self.mouseTouchListener = None
        self.mouseMask = 0
        self.isMouseTouchEnabled = True
        self.onTopOnly = False
        self.isMouseLPressRegistered = False
        self.isMouseRPressRegistered = False

        if len(args) == 0:
            # Constructor for Actor with no sprite image
            self._init(False, None, 0, None)
            self.idVisible = -1
        elif len(args) == 1:
            if isinstance(args[0], str):
                # Constructor for unrotatable actor with one sprite
                imagePaths = [args[0]]
                self._init(False, imagePaths, 1, None)
            elif isinstance(args[0], pygame.Surface):
                # Constructor for unrotatable actor with one sprite from surface
                self._init(False, [""], 1, [args[0]])
            elif isinstance(args[0], list) and all(isinstance(x, pygame.Surface) for x in args[0]):
                # Constructor for unrotatable actor with multiple sprites from surfaces
                self._init(False, [""], len(args[0]), args[0])
            elif isinstance(args[0], list) and all(isinstance(x, str) for x in args[0]):
                # Constructor for unrotatable actor with multiple sprites from paths
                self._init(False, args[0], len(args[0]), None)
        elif len(args) == 2:
            if isinstance(args[0], bool) and isinstance(args[1], str):
                # Constructor for rotatable/unrotatable actor with one sprite
                imagePaths = [args[1]]
                self._init(args[0], imagePaths, 1, None)
            elif isinstance(args[0], str) and isinstance(args[1], int):
                # Constructor for unrotatable actor with multiple sprites
                imagePaths = [args[0]]
                self._init(False, imagePaths, args[1], None)
            elif isinstance(args[0], bool) and isinstance(args[1], pygame.Surface):
                # Constructor for rotatable/unrotatable actor with one sprite from surface
                self._init(args[0], [""], 1, [args[1]])
        elif len(args) == 3:
            if isinstance(args[0], bool) and isinstance(args[1], str) and isinstance(args[2], int):
                # Constructor for rotatable actor with multiple sprites
                imagePaths = [args[1]]
                self._init(args[0], imagePaths, args[2], None)
            elif (isinstance(args[0], bool) and isinstance(args[1], str) and
                  isinstance(args[2], list) and all(isinstance(x, pygame.Surface) for x in args[2])):
                # Constructor for rotatable actor with multiple sprites from surfaces
                self._init(args[0], [""], len(args[2]), args[2])

    def _init(self, isRotatable: bool, imagePaths: List[str] | None, nbSprites: int,
              spriteImages: Optional[List[pygame.Surface]]):
        """Initialize the actor with given parameters"""
        if nbSprites < 0:
            nbSprites = 0
        self.nbCycles = 0
        self.nbSprites = nbSprites

        if nbSprites > 0:
            assert (imagePaths is not None)
            self.sprites: List[GGSprite | None] = [None] * nbSprites
            self.bufferedImages: List[List[pygame.Surface | None] | None] = [
                None] * nbSprites
            self.imageHeights = [0] * nbSprites
            self.imageWidths = [0] * nbSprites

            for i in range(nbSprites):
                path = ""
                if nbSprites == 1:
                    path = imagePaths[0]
                else:
                    if len(imagePaths) == 1:  # automatic generation of filenames
                        index = imagePaths[0].rfind('.')
                        if index != -1:
                            path = (f"{imagePaths[0][:index]}_{i}"
                                    f"{imagePaths[0][index:]}")
                        else:
                            path = f"{imagePaths[0]}_{i}"
                    else:
                        path = imagePaths[i]

                if spriteImages is None:
                    self.sprites[i] = GGSpriteStore.get().getSprite(
                        path, isRotatable, None)
                else:
                    self.sprites[i] = GGSpriteStore.get().getSprite(
                        path, isRotatable, spriteImages[i])

                si = self.sprites[i]
                assert si is not None
                self.bufferedImages[i] = list(si.getImages())
                self.imageHeights[i] = si.getHeight()
                self.imageWidths[i] = si.getWidth()

            self._isRotatable = isRotatable

        self.initStepCount()

        # Empty implementations of callback methods
        self.borderListener = self
        self.actorCollisionListener = self
        self.tileCollisionListener = self

    def setLocationOffset(
        self,
        x: Union[int, Tuple[int, int], Point],
        y: Optional[int] = None
    ) -> None:
        """Set pixel offset relative to current location.

        Can be called as either:
            setLocationOffset((x, y))  # Using tuple/Point
            setLocationOffset(x, y)    # Using separate coordinates

        Args:
            offset: Either a Point/tuple with (x,y) or the x coordinate
            y: If offset is x coordinate, this is the y coordinate
        """
        if y is not None:
            # Called with separate x,y coordinates
            self.locationOffset = (int(x), int(y))  # type: ignore
        elif isinstance(x, tuple) and len(x) == 2:  # type: ignore
            # Called with tuple
            self.locationOffset = tuple(x)  # type: ignore
        elif isinstance(x, Point):
            # Called with Point or tuple
            self.locationOffset = (int(x.x), int(x.y))  # type: ignore
        else:
            raise TypeError("Invalid arguments for setLocationOffset")

    def getLocationOffset(self) -> Tuple[int, int]:
        """Returns the pixel offset"""
        return self.locationOffset

    def setGameGrid(self, gameGrid):
        """Set the game grid reference"""
        self.gameGrid = gameGrid

    def getBackground(self):
        """Returns the GGBackground reference of the actor's game grid"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.gameGrid.getBg()

    def setX(self, x: int):
        """Assigns a new current horizontal cell coordinate"""
        self.location.x = x
        self._notifyBorder()

    def setY(self, y: int):
        """Assigns a new current vertical cell coordinate"""
        self.location.y = y
        self._notifyBorder()

    def setLocation(self, location: Location):
        """Assigns a new current location"""
        if location is None:
            raise ValueError("Location should not be None")
        self.location.x = location.x
        self.location.y = location.y
        self._notifyBorder()

    def setPixelLocation(self, imageCenter: Point):
        """Moves the center of the actor to the given pixel coordinates"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        cellLoc = self.gameGrid.toLocationInGrid(imageCenter)
        cellCenter = self.gameGrid.toPoint(cellLoc)
        offset = Point(imageCenter.x - cellCenter.x,
                       imageCenter.y - cellCenter.y)
        self.setLocation(cellLoc)
        self.setLocationOffset(offset)

    def _notifyBorder(self):
        """Notify border listeners if actor is at border"""
        if (self.gameGrid is not None and
                self.gameGrid.isAtBorder(self.location)):
            self.borderListener.nearBorder(self, self.location.clone())

    def getX(self) -> int:
        """Returns the current horizontal coordinate"""
        return self.location.x

    def getY(self) -> int:
        """Returns the current vertical coordinate"""
        return self.location.y

    def getLocation(self) -> Location:
        """Returns the current location"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.location.clone()

    def initStart(self):
        assert (self.gameGrid is not None)

        """Initialize start values"""
        if self._isRemoved:
            self._isRemoved = False
            self.idVisible = 0
            self.idVisibleStart = 0
        else:
            self.idVisibleStart = self.idVisible

        self.startLocation = self.location.clone()
        self.startDirection = self.direction
        pt: Point = self.gameGrid.toPoint(self.startLocation)
        self.xDouble = pt.x
        self.yDouble = pt.y

        # Register postponed mouse listener
        if self.mouseMask < 0:
            self.gameGrid.addMouseListener(self.mouseAdapter, -self.mouseMask)

    def getLocationStart(self) -> Location:
        """Returns the start location"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.startLocation.clone()

    def getXStart(self) -> int:
        """Returns the x-coordinate of the start location"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.startLocation.x

    def getYStart(self) -> int:
        """Returns the y-coordinate of the start location"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.startLocation.y

    def getDirectionStart(self) -> float:
        """Returns the start direction"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.startDirection

    def setDirection(self, direction):
        assert self.gameGrid is not None

        """Sets the moving direction"""
        if isinstance(direction, (int, float)):
            direction = direction % 360
            if direction < 0:
                direction = 360 + direction
            self.direction = direction
            if self._isRotatable:
                self.rotationIndex = int((self.gameGrid.nbRotSprites *
                                          direction / 360.0 + 0.5)) % self.gameGrid.nbRotSprites
        else:  # CompassDirection
            self.setDirection(direction.getDirection())

    def getRotationIndex(self) -> int:
        """Returns the current rotation index for rotatable actors"""
        return self.rotationIndex

    def getDirection(self) -> float:
        """Gets the current direction"""
        return self.direction

    def getIntDirection(self) -> int:
        """Gets the current direction rounded to the next integer"""
        return round(self.direction)

    def draw(self, g2D, id: int):
        """Draw the actor"""
        if self.gameGrid is None:
            return

        cellSize = self.gameGrid.getCellSize()
        if cellSize > 0:
            ulx = (self.locationOffset[0] + cellSize // 2 +
                   self.location.x * cellSize - self.imageWidths[id] // 2 +
                   (1 if cellSize == 1 else 0))
            uly = (self.locationOffset[1] + cellSize // 2 +
                   self.location.y * cellSize - self.imageHeights[id] // 2 +
                   (1 if cellSize == 1 else 0))

            si = self.sprites[id]
            assert si is not None
            si.draw(g2D, ulx, uly, self.rotationIndex,
                    self._isHorzMirror, self._isVertMirror)

    def getNextMoveLocation(self) -> Location:
        """Returns the target location of the next move()"""
        if (self.getNbHorzCells() * self.getNbVertCells() <= self.gridLimit):
            return self.location.getNeighbourLocation(self.direction)
        else:
            return self.location.getAdjacentLocation(self.direction)

    def move(self, distance: Optional[int] = None) -> None:
        """Move the actor in the current direction.

        Args:
            distance: Optional distance to move. If None, moves one step based on grid size.
        """
        if distance is None:
            # Original no-parameter move() logic
            if self.getNbHorzCells() * self.getNbVertCells() <= self.gridLimit:
                self.setLocation(
                    self.location.getNeighbourLocation(self.direction))
            else:
                self.setLocation(
                    self.location.getAdjacentLocation(self.direction))
        else:
            # Original move(distance) logic
            self.setLocation(self.location.getAdjacentLocation(
                self.direction, distance))

    def getNbHorzCells(self) -> int:
        """Returns number of cells in horizontal direction"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.gameGrid.getNbHorzCells()

    def getNbVertCells(self) -> int:
        """Returns number of cells in vertical direction"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.gameGrid.getNbVertCells()

    def turn(self, angle: float):
        """Turns the moving direction by the given angle"""
        assert self.gameGrid is not None
        self.direction = (self.direction + angle) % 360
        if self.direction < 0:
            self.direction = 360 + self.direction
        if self._isRotatable:
            inc = 360.0 / self.gameGrid.nbRotSprites
            self.rotationIndex = int(
                self.direction / inc) % self.gameGrid.nbRotSprites

    @staticmethod
    def xrot(x: float, y: float, da: float) -> float:
        """Returns x-coordinate of vector x, y rotated by angle da"""
        return x * math.cos(da) - y * math.sin(da)

    @staticmethod
    def yrot(x: float, y: float, da: float) -> float:
        """Returns y-coordinate of vector x, y rotated by angle da"""
        return y * math.cos(da) + x * math.sin(da)

    def act(self):
        """Empty method called in every simulation iteration"""
        pass

    def reset(self):
        """
        Empty method called when the actor is added to the game grid, 
        the reset button is clicked or doReset() is called.
        Override to get your own notification. Perform your initialization code
        here better than in the constructor, where many of the actor's method
        are still invalid. This method is called before the first act() cycling."""
        pass

    def addBorderListener(self, listener):
        """Registers a GGBorderListener"""
        self.borderListener = listener

    def getBorderListener(self):
        """Returns the current border listener"""
        return self.borderListener

    def nearBorder(self, actor, location: Location):
        """Empty implementation of BorderListener"""
        pass

    def isInGrid(self) -> bool:
        """Returns true if the actor's location is inside the grid"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.gameGrid.isInGrid(self.location)

    def isNearBorder(self) -> bool:
        """Returns true if the current location is on a border"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.gameGrid.isAtBorder(self.location)

    def isMoveValid(self) -> bool:
        """Returns true if the next move will be inside the grid"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        return self.gameGrid.isInGrid(self.location.getNeighbourLocation(self.direction))

    def removeSelf(self):
        """Removes the actor from the scene"""
        if self.gameGrid is not None:
            self.gameGrid.removeActor(self)

    def getStepCount(self) -> int:
        """Returns the current step count"""
        return self.stepCount

    def initStepCount(self):
        """Initialize step count"""
        self.stepCount = self.stepCountStart

    def decreaseStepCount(self):
        """Decrease step count"""
        self.stepCount -= 1

    def setSlowDown(self, factor: int):
        """Slows down the calling of act() by the given factor"""
        if factor < 1:
            factor = 1
        self.stepCountStart = factor
        self.stepCount = factor

    def getSlowDown(self) -> int:
        """Returns the current slow down factor"""
        return self.stepCountStart

    def getIdVisibleStart(self) -> int:
        """Returns the id of the initially visible sprite"""
        return self.idVisibleStart

    def show(self, sprite_id: Optional[int] = None) -> None:
        """Show a sprite of the actor.

        Args:
            sprite_id: Optional ID of sprite to show. If None, shows sprite with ID 0.
        """
        if self._isRemoved or self.nbSprites == 0:
            return

        if sprite_id is None:
            self.idVisible = 0
        elif 0 <= sprite_id < self.nbSprites:
            self.idVisible = sprite_id

    def hide(self):
        """Turns off the visibility of this actor"""
        self.idVisible = -1

    def getIdVisible(self) -> int:
        """Returns the id of the visible sprite"""
        return self.idVisible

    def isVisible(self) -> bool:
        """Returns true if the actor is visible"""
        if self.gameGrid is None:
            return False
        return self.idVisible != -1

    def addCollisionActor(self, partner):
        """Registers a partner actor as collision candidate"""
        self.collisionActors.append(partner)

    def collide(self, *args) -> int:
        """Empty implementation of collision listeners"""
        return 0  # Default implementation for both actor and tile collisions

    def addCollisionActors(self, partners: Union[List['Actor'], Tuple['Actor', ...]]) -> None:
        """Register multiple actors as collision candidates.

        Args:
            partners: List or tuple of actors to register as collision candidates.
        """
        if not isinstance(partners, (list, tuple)):
            raise TypeError("partners must be a list or tuple of actors")

        for actor in partners:
            if not isinstance(actor, (Actor, gamegrid.actor.Actor)):
                raise TypeError(f"Expected Actor instance, got {type(actor)}")
            self.collisionActors.append(actor)

    def getCollisionActors(self) -> list:
        """Returns the list of collision candidates"""
        return self.collisionActors

    def addCollisionTile(self, location: Location):
        """Registers a tile location as collision candidate"""
        self.collisionTiles.append(location)

    def addCollisionTiles(
        self,
        locations: Union[List[Location], Tuple[Location, ...]]
    ) -> None:
        """Register multiple tile locations as collision candidates.

        Args:
            locations: List or tuple of Location objects to register
        """
        if not isinstance(locations, (list, tuple)):
            raise TypeError("locations must be a list or tuple")

        for loc in locations:
            if not isinstance(loc, Location):
                raise TypeError(f"Expected Location instance, got {type(loc)}")
            self.collisionTiles.append(loc)

    def getCollisionTiles(self) -> list:
        """Returns the list of collision tile locations"""
        return self.collisionTiles

    def _notifyActorCollision(self, collisionPartner):
        """Notify actor collision"""
        if self.actorCollisionListener is not None:
            self.actorSimCount = self.actorCollisionListener.collide(
                self, collisionPartner)

    def _notifyTileCollision(self, location: Location):
        """Notify tile collision"""
        if self.tileCollisionListener is not None:
            self.tileSimCount = self.tileCollisionListener.collide(
                self, location)

    def addActorCollisionListener(self, listener):
        """Registers a collision listener for actor collisions"""
        self.actorCollisionListener = listener

    def addTileCollisionListener(self, listener):
        """Registers a collision listener for tile collisions"""
        self.tileCollisionListener = listener

    def decreaseActorSimCount(self):
        """Decrease actor simulation count"""
        if self.actorSimCount > 0:
            self.actorSimCount -= 1

    def isActorCollisionRearmed(self) -> bool:
        """Check if actor collision is rearmed"""
        return self.actorSimCount == 0

    def decreaseTileSimCount(self):
        """Decrease tile simulation count"""
        if self.tileSimCount > 0:
            self.tileSimCount -= 1

    def isTileCollisionRearmed(self) -> bool:
        """Check if tile collision is rearmed"""
        return self.tileSimCount == 0

    def setHorzMirror(self, enable: bool):
        """Enable/disable horizontal mirroring"""
        self._isHorzMirror = enable

    def setVertMirror(self, enable: bool):
        """Enable/disable vertical mirroring"""
        self._isVertMirror = enable

    def isHorzMirror(self) -> bool:
        """Returns horizontal mirroring state"""
        return self._isHorzMirror

    def isVertMirror(self) -> bool:
        """Returns vertical mirroring state"""
        return self._isVertMirror

    def setActEnabled(self, enable: bool):
        """Enable/disable act() invocation"""
        self._isActEnabled = enable

    def isActEnabled(self) -> bool:
        """Returns if act() is enabled"""
        return self._isActEnabled

    def setActorCollisionEnabled(self, enable: bool):
        """Enable/disable actor collision detection"""
        self._isActorCollisionEnabled = enable

    def isActorCollisionEnabled(self) -> bool:
        """Returns if actor collision detection is enabled"""
        return self._isActorCollisionEnabled

    def setTileCollisionEnabled(self, enable: bool):
        """Enable/disable tile collision detection"""
        self._isTileCollisionEnabled = enable

    def isTileCollisionEnabled(self) -> bool:
        """Returns if tile collision detection is enabled"""
        return self._isTileCollisionEnabled

    def getCollisionActorsInRange(self, radius: float, clazz,
                                  spriteId: int) -> list:
        """Returns collision candidates within given radius"""
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")

        tmp = []
        for a in self.collisionActors:
            if clazz is None or isinstance(a, clazz):
                area = a.getCurrentCollisionArea(spriteId)
                rect = area.getRectangle()
                circle = area.getCircle()

                pt = self.gameGrid.toPoint(self.location)
                if rect is not None:  # Collision detection by rectangle
                    rangeCircle = GGCircle(GGVector(pt[0], pt[1]), radius)
                    if rect.isIntersecting(rangeCircle):
                        tmp.append(a)

                if circle is not None:  # Collision detection by circle
                    rangeCircle = GGCircle(GGVector(pt[0], pt[1]), radius)
                    if rangeCircle.isIntersecting(circle):
                        tmp.append(a)

        return tmp

    def getNeighbours(
        self,
        distance: float,
        class_filter: Optional[Type] = None
    ) -> List['Actor']:
        """Get neighboring actors within specified distance.

        Args:
            distance: Distance to search for neighbors.
            class_filter: Optional class to filter neighbors by type.

        Returns:
            List of neighboring actors matching the criteria.
        """
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")

        actors = []
        for loc in self.location.getNeighbourLocations(distance):
            found = self.gameGrid.getActorsAt(loc, class_filter)
            actors.extend(found)
        return actors

    def isRotatable(self) -> bool:
        """Returns whether the actor is rotatable"""
        return self._isRotatable

    def getCurrentCollisionArea(self, spriteId: int) -> GGCollisionArea:
        """Returns the current collision area for the given sprite ID"""
        si = self.sprites[spriteId]
        assert si is not None
        return si.getCollisionAreas()[self.rotationIndex].clone()

    def getCurrentCollisionRectangle(self, spriteId: int) -> GGRectangle | None:
        """Returns the current collision rectangle for the given sprite ID"""
        assert self.gameGrid is not None

        collisionRectangle = self.getCurrentCollisionArea(
            spriteId).getRectangle()

        if collisionRectangle is None:
            return None

        rect = collisionRectangle.clone()
        if self._isHorzMirror:
            vertexes = rect.getVertexes()
            for i in range(4):
                vertexes[i].x = -vertexes[i].x
            rect = GGRectangle(vertexes)

        if self._isVertMirror:
            vertexes = rect.getVertexes()
            for i in range(4):
                vertexes[i].y = -vertexes[i].y
            rect = GGRectangle(vertexes)

        pt = self.gameGrid.toPoint(self.location)
        rect.translate(GGVector(pt[0], pt[1]))
        return rect

    def getCurrentCollisionCircle(self, spriteId: int) -> GGCircle | None:
        """Returns the current collision circle for the given sprite ID"""
        assert self.gameGrid is not None
        collisionCircle = self.getCurrentCollisionArea(spriteId).getCircle()
        if collisionCircle is None:
            return None

        circle = collisionCircle.clone()
        if self._isHorzMirror:
            circle.center.x = -circle.center.x
        if self._isVertMirror:
            circle.center.y = -circle.center.y

        pt = self.gameGrid.toPoint(self.location)
        circle.translate(GGVector(pt[0], pt[1]))
        return circle

    def getCurrentCollisionLine(self, spriteId: int) -> GGLine | None:
        """Returns the current collision line for the given sprite ID"""
        assert self.gameGrid is not None
        collisionLine = self.getCurrentCollisionArea(spriteId).getLine()
        if collisionLine is None:
            return None
        line = collisionLine.clone()
        if self._isHorzMirror:
            vertexes = line.getVertexes()
            for i in range(2):
                vertexes[i].x = -vertexes[i].x
            line = GGLine(vertexes)
        if self._isVertMirror:
            vertexes = line.getVertexes()
            for i in range(2):
                vertexes[i].y = -vertexes[i].y
            line = GGLine(vertexes)
        pt = self.gameGrid.toPoint(self.location)
        line.translate(GGVector(pt[0], pt[1]))
        return line

    def getCurrentCollisionSpot(self, spriteId: int) -> GGVector | None:
        """Returns the current collision spot for the given sprite ID"""
        assert self.gameGrid is not None
        collisionSpot = self.getCurrentCollisionArea(spriteId).getSpot()
        if collisionSpot is None:
            return None
        spot = collisionSpot.clone()
        if self._isHorzMirror:
            spot.x = -spot.x
        if self._isVertMirror:
            spot.y = -spot.y
        pt = self.gameGrid.toPoint(self.location)
        spot = spot.add(GGVector(pt[0], pt[1]))
        return spot

    def getCurrentCollisionType(self, spriteId: int) -> CollisionType:
        """Returns the current collision type for the given sprite ID"""
        return self.getCurrentCollisionArea(spriteId).getCollisionType()

    def getCurrentImageCenter(self, spriteId: int) -> GGVector:
        """Returns the current image center for the given sprite ID"""
        assert self.gameGrid is not None
        pt = self.gameGrid.toPoint(self.location)
        return GGVector(pt[0], pt[1])

    def getCurrentImageDirection(self, spriteId: int) -> float:
        """Returns the current image direction in degrees"""
        return self.direction

    def setCollisionRectangle(
        self,
        center: Union[Point, Tuple[int, int]],
        width: int,
        height: int,
        sprite_id: int = 0
    ) -> None:
        """Set collision rectangle for sprite detection.

        Args:
            center: Center point of rectangle (relative to image center)
            width: Width of rectangle in pixels
            height: Height of rectangle in pixels
            sprite_id: Optional sprite ID to set collision for (defaults to 0)
        """

        if sprite_id < 0 or sprite_id >= self.nbSprites:
            raise ValueError(f"Invalid sprite_id {sprite_id}")

        if isinstance(center, tuple):
            center = Point(*center)  # type: ignore

        si = self.sprites[sprite_id]
        assert si is not None
        si.setCollisionRectangle(
            center, width, height, self._isRotatable)

    def setCollisionCircle(
        self,
        center: Union[Point, Tuple[int, int]],
        radius: int,
        spriteId: int = 0
    ) -> None:
        """Sets the collision circle for sprite detection.

        Args:
            center: Circle center point relative to image center
            radius: Radius of the circle in pixels
            spriteId: Optional sprite ID (defaults to 0)
        """

        if spriteId < 0 or spriteId >= self.nbSprites:
            raise ValueError(f"Invalid spriteId {spriteId}")

        if isinstance(center, tuple):
            center = Point(*center)  # type: ignore

        circle = GGCircle(GGVector(center.x, center.y), radius)  # type: ignore
        si = self.sprites[spriteId]
        assert si is not None
        si.setCollisionCircle(circle, self._isRotatable)

    def setCollisionLine(
        self,
        startPoint: Union[Point, Tuple[int, int]],
        endPoint: Union[Point, Tuple[int, int]],
        spriteId: int = 0
    ) -> None:
        """Sets the collision line for sprite detection.

        Args:
            startPoint: Start point of line relative to image center
            endPoint: End point of line relative to image center
            spriteId: Optional sprite ID (defaults to 0)
        """
        if spriteId < 0 or spriteId >= self.nbSprites:
            raise ValueError(f"Invalid spriteId {spriteId}")

        if isinstance(startPoint, tuple):
            startPoint = Point(*startPoint)  # type: ignore

        if isinstance(endPoint, tuple):
            endPoint = Point(*endPoint)  # type: ignore

        line = GGLine(
            GGVector(startPoint.x, startPoint.y),  # type: ignore
            GGVector(endPoint.x, endPoint.y)  # type: ignore
        )
        si = self.sprites[spriteId]
        assert si is not None
        si.setCollisionLine(line, self._isRotatable)

    def setCollisionImage(self, spriteId: int = 0):
        """Sets collision detection on non-transparent pixels of the image"""
        si = self.sprites[spriteId]
        assert si is not None
        si.setCollisionImage()

    def showNextSprite(self):
        """Shows the next sprite in sequence"""
        self.idVisible += 1
        if self.idVisible == self.nbSprites:
            self.idVisible = 0
        self.show(self.idVisible)

    def showPreviousSprite(self):
        """Shows the previous sprite in sequence"""
        if self.idVisible == -1:
            return
        self.idVisible -= 1
        if self.idVisible == -1:
            self.idVisible = self.nbSprites - 1
        self.show(self.idVisible)

    def getCurrentImage(self, spriteId: int | None) -> pygame.Surface:
        """Returns the currently visible sprite image"""
        if spriteId is None:
            assert self.bufferedImages is not None
            rotationList = self.bufferedImages[self.idVisible]
            assert rotationList is not None
            rotatedImage = rotationList[self.rotationIndex]
            assert rotatedImage is not None
            return rotatedImage
        else:
            sprite = self.sprites[spriteId]
            assert sprite is not None
            return sprite.getSourceImage()

    def getImage(self, spriteId: int = 0) -> pygame.Surface:
        """Returns the original sprite image"""
        si = self.sprites[spriteId]
        assert si is not None
        return si.getSourceImage()

    def getPixelColor(self, pt: Tuple[int, int]) -> Color:
        """Returns the color of the current sprite at given pixel position"""
        assert self.bufferedImages is not None
        visibleRotationList = self.bufferedImages[self.idVisible]
        assert visibleRotationList is not None
        rotatedImage = visibleRotationList[self.rotationIndex]
        assert rotatedImage is not None
        color = rotatedImage.get_at(pt)
        color = Color(color.r, color.g, color.b, color.a)
        return color

    def getWidth(self, spriteId: int) -> int:
        """Returns the width of the sprite"""
        si = self.sprites[spriteId]
        assert si is not None
        return si.getSourceImage().get_width()

    def getHeight(self, spriteId: int) -> int:
        """Returns the height of the sprite"""
        si = self.sprites[spriteId]
        assert si is not None
        return si.getSourceImage().get_height()

    @staticmethod
    def getRotatedPosition(position: GGVector, center: Tuple[int, int],
                           angle: float) -> GGVector:
        """Returns a rotated position vector"""
        c = GGVector(center[0], center[1])
        v = position.sub(c)
        theta = math.atan2(v.y, v.x)
        rho = math.sqrt(v.x * v.x + v.y * v.y)
        v = GGVector(rho * math.cos(theta + math.radians(angle)),
                     rho * math.sin(theta + math.radians(angle)))
        return v.add(c)

    def rotate(
        self,
        center: Union[Location, Point, Tuple[int, int]],
        angle: float
    ) -> None:
        """Rotates the actor around a center point by a given angle.

        The rotated location is approximate due to the grid resolution.
        For precise rotations in sequence, use getRotatedPosition() with
        a global center and position.

        Args:
            center: Rotation center point. Can be:
                - Location object
                - Point object
                - Tuple of (x, y) coordinates
            angle: Rotation angle in degrees clockwise (0 to east)

        Raises:
            TypeError: If center is not a Location, Point or (x,y) tuple
            RuntimeError: If actor is not part of a game grid
        """
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")

        # Convert center to point coordinates
        if isinstance(center, Location):
            centerPoint = self.gameGrid.toPoint(center)
        elif isinstance(center, Point):
            centerPoint = (center.x, center.y)  # type: ignore
        elif isinstance(center, tuple) and len(center) == 2:  # type: ignore
            centerPoint = center
        else:
            raise TypeError("center must be Location, Point or (x,y) tuple")

        # Get rotated position
        v = self.getRotatedPosition(
            GGVector(self.gameGrid.toPoint(self.getLocation())),
            centerPoint,  # type: ignore
            angle
        )

        # Update actor position
        self.setLocation(
            self.gameGrid.toLocation(
                int(v.x + 0.5),
                int(v.y + 0.5)
            )
        )

        # Update direction
        self.setDirection(self.getDirection() + angle)

    def getCurrentInteractionArea(self, spriteId: int) -> GGInteractionArea:
        """Returns the current interaction area for the given sprite ID"""
        si = self.sprites[spriteId]
        assert si is not None
        return si.getInteractionAreas()[self.rotationIndex].clone()

    def getCurrentInteractionType(self, spriteId: int) -> InteractionType:
        """Returns the current interaction type for the given sprite ID"""
        if spriteId < 0:
            return InteractionType.NONE
        return self.getCurrentInteractionArea(spriteId).getInteractionType()

    def getCurrentInteractionRectangle(self, spriteId: int) -> GGRectangle | None:
        """Returns the current interaction rectangle for the given sprite ID"""
        assert self.gameGrid is not None
        interactionRectangle = self.getCurrentInteractionArea(
            spriteId).getRectangle()
        if interactionRectangle is None:
            return None
        rect = interactionRectangle.clone()
        if self._isHorzMirror:
            vertexes = rect.getVertexes()
            for i in range(4):
                vertexes[i].x = -vertexes[i].x
            rect = GGRectangle(vertexes)

        if self._isVertMirror:
            vertexes = rect.getVertexes()
            for i in range(4):
                vertexes[i].y = -vertexes[i].y
            rect = GGRectangle(vertexes)
        pt = self.gameGrid.toPoint(self.location)
        rect.translate(GGVector(pt.x, pt.y))
        return rect

    def getCurrentInteractionCircle(self, spriteId: int) -> GGCircle | None:
        """Returns the current interaction circle for the given sprite ID"""
        assert self.gameGrid is not None
        interactionCircle = self.getCurrentInteractionArea(
            spriteId).getCircle()
        if interactionCircle is None:
            return None
        circle = interactionCircle.clone()
        if self._isHorzMirror:
            circle.center.x = -circle.center.x
        if self._isVertMirror:
            circle.center.y = -circle.center.y

        pt = self.gameGrid.toPoint(self.location)
        circle.translate(GGVector(pt.x, pt.y))
        return circle

    def setRemoved(self):
        """Mark the actor as removed from the scene"""
        self._isRemoved = True
        self.idVisible = -1

    def isRemoved(self) -> bool:
        """Returns true if the actor is removed from the scene"""
        return self._isRemoved

    def displace(self, ds: float):
        """Displaces the actor by given distance in current direction"""
        self.xDouble += ds * math.cos(math.radians(self.getDirection()))
        self.yDouble += ds * math.sin(math.radians(self.getDirection()))
        self.setToDoubleLocation(self.xDouble, self.yDouble)

    def getDisplacePosition(self) -> Tuple[float, float]:
        """Returns the current displacement position"""
        return (self.xDouble, self.yDouble)

    def setDisplacePosition(self, displacePosition: Tuple[float, float]):
        """Sets the current displacement position"""
        self.xDouble = displacePosition[0]
        self.yDouble = displacePosition[1]
        self.setToDoubleLocation(self.xDouble, self.yDouble)

    def setToDoubleLocation(self, x: float, y: float):
        """Helper method to set location based on double coordinates"""
        assert self.gameGrid is not None
        xRound = int(x + 0.5) if x >= 0 else int(x - 0.5)
        yRound = int(y + 0.5) if self.yDouble >= 0 else int(y - 0.5)
        loc = self.gameGrid.toLocation(xRound, yRound)
        center = self.gameGrid.toPoint(loc)
        offset = (xRound - center[0], yRound - center[1])
        self.setLocation(loc)
        self.setLocationOffset(offset)

    # Inner class for handling mouse events
    class MyGGMouseAdapter(GGMouseListener):
        """Helper class for handling mouse touch events on actors."""

        def __init__(self, actor: 'Actor', isMove: bool, isEnter: bool, isLeave: bool):
            self.actor = actor
            self.isMove = isMove
            self.isEnter = isEnter
            self.isLeave = isLeave
            self.wasInside = False
            self.isPressed = False
            self.oldPt = Point(0, 0)

        def mouseEvent(self, mouse: GGMouse) -> bool:
            """Handle mouse events for the actor."""
            if (self.actor.gameGrid is None or
                not self.actor.isMouseTouchEnabled or
                    self.actor.idVisible < 0):
                return False

            pt = Point(mouse.getX(), mouse.getY())

            v = GGVector(pt.x, pt.y)
            v = v.sub(
                GGVector(self.actor.locationOffset[0], self.actor.locationOffset[1]))
            pix = Point(0, 0)
            intersects = False
            idVisible = self.actor.idVisible

            interaction_type = self.actor.getCurrentInteractionType(idVisible)

            if interaction_type == InteractionType.RECTANGLE:
                rect = self.actor.getCurrentInteractionRectangle(idVisible)
                if rect is not None:
                    intersects = rect.isIntersecting(
                        v, self.actor.isRotatable())

            elif interaction_type == InteractionType.CIRCLE:
                circle = self.actor.getCurrentInteractionCircle(idVisible)
                if circle is not None:
                    intersects = circle.isIntersecting(v)

            elif interaction_type == InteractionType.IMAGE:
                intersects = v.isIntersecting(
                    self.actor.getCurrentImageCenter(idVisible),
                    self.actor.getCurrentImageDirection(idVisible),
                    self.actor.getCurrentImage(idVisible),
                    self.actor.isRotatable(),
                    pix)

            evt = mouse.getEvent()

            # If mouse moves outside the image after being pressed inside,
            # a mouse release must be reported anyway. But reports pix = None.
            isRelease = (self.isPressed and
                         ((evt & GGMouse.lRelease) != 0 or (evt & GGMouse.rRelease) != 0))

            if self.actor.mouseTouchListener is not None and isRelease:
                release_pix = pix if intersects else Point(-1, -1)
                self.actor.mouseTouchListener(
                    self.actor,
                    GGMouse.create(self, evt, pt.x, pt.y),
                    release_pix
                )
                self.isPressed = False
                return False

            isInside = False

            if intersects:
                if self.actor.onTopOnly:
                    # Check if this actor is on top
                    touched_actors = self.actor.gameGrid.getTouchedActors(None)
                    nb_touched = len(touched_actors)

                    if nb_touched > 1:  # Check if on top
                        if self.actor.gameGrid is None:  # Already removed
                            return False
                        # Find touched actor that is painted last (on top)
                        paint_list = self.actor.gameGrid.getPaintOrderList()
                        max_index = -1
                        for touched in touched_actors:
                            try:
                                i = paint_list.index(touched)
                                if i > max_index:
                                    max_index = i
                            except ValueError:
                                continue

                        if max_index >= 0 and paint_list[max_index] != self.actor:
                            return False  # We are not on top

                self.oldPt.x = pt.x
                self.oldPt.y = pt.y
                isInside = True

                if (evt & GGMouse.move) != 0:
                    if self.isMove and self.actor.mouseTouchListener is not None:
                        self.actor.mouseTouchListener(
                            self.actor,
                            GGMouse.create(self, GGMouse.move, pt.x, pt.y),
                            pix
                        )
                else:
                    if self.actor.mouseTouchListener is not None:
                        if (((evt & GGMouse.lPress) != 0 or (evt & GGMouse.rPress) != 0) and
                                intersects):
                            self.isPressed = True

                        if (evt & GGMouse.lRelease) != 0 or (evt & GGMouse.rRelease) != 0:
                            return False  # Release events are reported above

                        if (((evt & GGMouse.lDrag) != 0 or (evt & GGMouse.rDrag) != 0) and
                                not self.isPressed):
                            return False

                        if ((evt & GGMouse.lPress) != 0 and
                                not self.actor.isMouseLPressRegistered):
                            return False  # Press not registered

                        if ((evt & GGMouse.rPress) != 0 and
                                not self.actor.isMouseRPressRegistered):
                            return False  # Press not registered

                        self.actor.mouseTouchListener(
                            self.actor,
                            GGMouse.create(self, evt, pt.x, pt.y),
                            pix
                        )

            # Handle enter event
            if isInside and not self.wasInside:
                if self.isEnter and self.actor.mouseTouchListener is not None:
                    self.actor.mouseTouchListener(
                        self.actor,
                        GGMouse.create(self, GGMouse.enter, pt.x, pt.y),
                        pix
                    )

            # Handle leave event
            if not isInside and self.wasInside:
                if self.isLeave and self.actor.mouseTouchListener is not None:
                    self.actor.mouseTouchListener(
                        self.actor,
                        GGMouse.create(self, GGMouse.leave, pt.x, pt.y),
                        Point(self.oldPt.x, self.oldPt.y)
                    )

            self.wasInside = isInside
            return False

    def addMouseTouchListener(self, listener: GGMouseTouchListener | Callable, mouseEventMask: int, onTopOnly: bool = False):
        """
        Add a GGMouseTouchListener to get notifications when the mouse
        interacts with the mouse touch area.

        Args:
            listener: The GGMouseTouchListener to register, or a callable that accepts the same parameters as mouseTouched.
            The latter version is a Jython feature with seemingly little documentation, but is used in many GameGrid examples.
            [QUOTE] Python functions can be directly passed to Java methods that take a single method interface (such as Callable or Runnable) [END QUOTE]
            https://www.jython.org/jython-old-sites/latest.html#jython-2-5-2-release-notes
            mouseEventMask: An OR-combination of constants defined in class GGMouse
            onTopOnly: If true, enable mouse touch event for the actor at top only
        """
        if isinstance(listener, GGMouseTouchListener):
            self.mouseTouchListener = listener.mouseTouched  # type: ignore
        elif callable(listener):
            self.mouseTouchListener = listener
        else:
            raise TypeError(
                "listener must be GGMouseTouchListener or callable")
        self.mouseMask = mouseEventMask
        self.onTopOnly = onTopOnly

        isMove = False
        isEnter = False
        isLeave = False

        if (self.mouseMask & GGMouse.move) != 0:
            isMove = True

        # Transform enter into move
        if (self.mouseMask & GGMouse.enter) != 0:
            self.mouseMask = self.mouseMask | GGMouse.move
            self.mouseMask = self.mouseMask & ~GGMouse.enter  # Remove enter
            isEnter = True

        # Transform leave into move
        if (self.mouseMask & GGMouse.leave) != 0:
            self.mouseMask = self.mouseMask | GGMouse.move
            self.mouseMask = self.mouseMask & ~GGMouse.leave  # Remove leave
            isLeave = True

        self.mouseAdapter = self.MyGGMouseAdapter(
            self, isMove, isEnter, isLeave)

        if (self.mouseMask & GGMouse.lPress) != 0:  # LPress registered
            self.isMouseLPressRegistered = True
        else:
            self.isMouseLPressRegistered = False

        if (self.mouseMask & GGMouse.rPress) != 0:  # RPress registered
            self.isMouseRPressRegistered = True
        else:
            self.isMouseRPressRegistered = False

        # We need the press event anyway
        self.mouseMask = self.mouseMask | GGMouse.lPress | GGMouse.rPress

        if self.gameGrid is not None:
            self.gameGrid.addMouseListener(self.mouseAdapter, self.mouseMask)
        else:
            self.mouseMask = -self.mouseMask  # Postpone addMouseListener

    def setMouseTouchRectangle(self, *args):
        """
        Selects the rectangle relative to the sprite image for mouse touch detection.

        Can be called as:
        - setMouseTouchRectangle(spriteId, center, width, height)
        - setMouseTouchRectangle(center, width, height) - applies to all sprites
        """
        if len(args) == 4:
            # setMouseTouchRectangle(spriteId, center, width, height)
            spriteId, center, width, height = args
            si = self.sprites[spriteId]
            assert si is not None
            si.setInteractionRectangle(center, width, height, self.isRotatable)
        elif len(args) == 3:
            # setMouseTouchRectangle(center, width, height) - for all sprites
            center, width, height = args
            for i in range(self.nbSprites):
                self.setMouseTouchRectangle(i, center, width, height)
        else:
            raise ValueError("Invalid arguments for setMouseTouchRectangle")

    def setMouseTouchCircle(self, *args):
        """
        Selects the circle relative to the sprite image for mouse touch detection.

        Can be called as:
        - setMouseTouchCircle(spriteId, center, radius)
        - setMouseTouchCircle(center, radius) - applies to all sprites
        """
        if len(args) == 3:
            # setMouseTouchCircle(spriteId, center, radius)
            spriteId, center, radius = args
            circle = GGCircle(GGVector(center.x, center.y), radius)
            si = self.sprites[spriteId]
            assert si is not None
            si.setInteractionCircle(circle, self.isRotatable)
        elif len(args) == 2:
            # setMouseTouchCircle(center, radius) - for all sprites
            center, radius = args
            for i in range(self.nbSprites):
                self.setMouseTouchCircle(i, center, radius)
        else:
            raise ValueError("Invalid arguments for setMouseTouchCircle")

    def setMouseTouchImage(self, spriteId: Optional[int] = None):
        """
        Selects the non-transparent pixels of the sprite image for mouse touch detection.
        This is the default detection type.

        Args:
            spriteId: Optional sprite ID. If None, applies to all sprites.
        """
        if spriteId is not None:
            si = self.sprites[spriteId]
            assert si is not None
            si.setInteractionImage(self.isRotatable)
        else:
            # Apply to all sprites
            for i in range(self.nbSprites):
                self.setMouseTouchImage(i)

    def setMouseTouchEnabled(self, enable: bool):
        """
        Enable/disable the detection of mouse interactions.

        Args:
            enable: If true, mouse interactions will be notified
        """
        self.isMouseTouchEnabled = enable

    def getMouseTouchListener(self):
        """Returns the registered mouse touch listener."""
        return self.mouseTouchListener

    def getMouseListener(self):
        """Returns the mouse adapter."""
        return self.mouseAdapter

    def getPixelLocation(self) -> Point:
        """
        Returns the location of the actor center in pixel coordinates taking
        into account the current location offset.

        Returns:
            The pixel coordinates with respect to the game grid window
        """
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")

        pt = self.gameGrid.toPoint(self.getLocation())
        return Point(
            pt[0] + self.getLocationOffset()[0],
            pt[1] + self.getLocationOffset()[1]
        )

    def setOnTop(self):
        """
        Sets the actor at the first place in the scene of actor class.
        Consequently the actor act() method will be called first and the actor image
        will be drawn on top of all other actor images for this class.
        """
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        self.gameGrid.setActorOnTop(self)

    def setOnBottom(self):
        """
        Sets the actor at the last place in the scene of the actor class.
        Consequently the actor act() method will be called last and the actor image
        will be drawn on the bottom of all other actor images for this class.
        """
        if self.gameGrid is None:
            raise RuntimeError("Actor not part of game grid")
        self.gameGrid.setActorOnBottom(self)

    def getNbCycles(self) -> int:
        """
        Returns the number of simulation cycles since last reset.

        Returns:
            The number of simulation cycles
        """
        return self.nbCycles

    # TODO make this a static method without breaking asyncification
    def delay(time: int):
        """
        Delay execution for the given amount of time.

        Args:
            time: The delay time (in ms)
        """
        import time as time_module
        time_module.sleep(time / 1000.0)

    def getScaledImage(self, *args):
        """
        Returns the sprite image scaled by the given factor and rotated to the given angle.

        Can be called as:
        - getScaledImage(spriteId, factor, angle)
        - getScaledImage(factor, angle) - uses spriteId = 0

        Args:
            spriteId: Optional sprite ID (if not provided, uses 0)
            factor: The zoom factor (>1 zoom-in, <1 zoom-out)
            angle: The rotation angle (in degrees clockwise, 0 to east)

        Returns:
            The transformed image
        """
        if len(args) == 3:
            spriteId, factor, angle = args
        elif len(args) == 2:
            spriteId = 0
            factor, angle = args
        else:
            raise ValueError("Invalid arguments for getScaledImage")

        # TODO: Implement image scaling and rotation
        # This would require implementing GGBitmap.getScaledImage equivalent
        # For now, return the original image
        return self.getImage(spriteId)

    def getNbSprites(self) -> int:
        """
        Returns the number of sprites.

        Returns:
            The number of sprites
        """
        return self.nbSprites
