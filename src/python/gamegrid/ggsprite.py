# GGSprite.py

"""
 This software is part of the JGameGrid package.
 It is Open Source Free Software, so you may
 - run the code for any purpose
 - study how the code works and adapt it to your needs
 - integrate all or parts of the code in your own programs
 - redistribute copies of the code
 - improve the code and release your improvements to the public
 However the use of the code is entirely your responsibility.

 Author: Aegidius Pluess, www.aplu.ch
"""

import pygame
import math
from pygame import Surface
from typing import List, Optional

# Assuming these are defined in other python modules
# from .gamegrid import GameGrid
from . import gamegrid  # avoid circular import
from .ggcollisionarea import GGCollisionArea
from .gginteractionarea import GGInteractionArea
from .gginteractionarea import InteractionType
from .ggcollisionarea import CollisionType
from .ggrectangle import GGRectangle
from .ggvector import GGVector
from .ggcircle import GGCircle
from .ggline import GGLine
from .ggtypechecking import register_type


@register_type
class GGSprite:
    """
    A sprite to be displayed on the screen. Note that a sprite
    contains no state information, i.e. its just the image and 
    not the location. This allows us to use a single sprite in
    lots of different places without having to store multiple 
    copies of the image.
    """

    def __init__(self, sourceImage, images: List[pygame.Surface], collisionAreas, interactionAreas):
        """
        Initialize a sprite with given image and collision/interaction areas
        """
        self.sourceImage = sourceImage
        self.images = list(images)
        self.collisionAreas = list(collisionAreas)
        self.interactionAreas = list(interactionAreas)

        if len(images) <= 1:
            self._isRotatable = False
        else:
            self._isRotatable = True

    def isRotatable(self):
        """
        Returns whether the sprite is rotatable
        """
        return self._isRotatable

    def getSourceImage(self):
        """
        Returns the original source image
        """
        return self.sourceImage

    def getCollisionAreas(self):
        """
        Returns the collision areas for all rotations
        """
        return self.collisionAreas

    def getInteractionAreas(self):
        """
        Returns the interaction areas for all rotations
        """
        return self.interactionAreas

    def setInteractionRectangle(self, center, width, height, isRotatable):
        """
        Sets rectangular interaction areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                r = GGRectangle(GGVector(center), 0, width, height)
                r.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                self.interactionAreas[i].setRectangle(r)
                self.interactionAreas[i].setCircle(None)
                self.interactionAreas[i].setInteractionType(
                    InteractionType.RECTANGLE)
        else:
            r = GGRectangle(GGVector(center), 0, width, height)
            self.interactionAreas[0].setRectangle(r)
            self.interactionAreas[0].setCircle(None)
            self.interactionAreas[0].setInteractionType(
                InteractionType.RECTANGLE)
            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.interactionAreas[i].setRectangle(None)
                self.interactionAreas[i].setCircle(None)
                self.interactionAreas[i].setInteractionType(
                    InteractionType.NONE)

    def setInteractionCircle(self, circle, isRotatable):
        """
        Sets circular interaction areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                c = circle.clone()
                c.center.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                self.interactionAreas[i].setRectangle(None)
                self.interactionAreas[i].setCircle(c)
                self.interactionAreas[i].setInteractionType(
                    InteractionType.CIRCLE)
        else:
            c = circle.clone()
            self.interactionAreas[0].setRectangle(None)
            self.interactionAreas[0].setCircle(c)
            self.interactionAreas[0].setInteractionType(InteractionType.CIRCLE)

            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.interactionAreas[i].setRectangle(None)
                self.interactionAreas[i].setCircle(None)
                self.interactionAreas[i].setInteractionType(
                    InteractionType.NONE)

    def setInteractionImage(self, isRotatable):
        """
        Sets image-based interaction areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                self.interactionAreas[i].setRectangle(None)
                self.interactionAreas[i].setCircle(None)
                self.interactionAreas[i].setInteractionType(
                    InteractionType.IMAGE)
        else:
            self.interactionAreas[0].setRectangle(None)
            self.interactionAreas[0].setCircle(None)
            self.interactionAreas[0].setInteractionType(InteractionType.IMAGE)

            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.interactionAreas[i].setRectangle(None)
                self.interactionAreas[i].setCircle(None)
                self.interactionAreas[i].setInteractionType(
                    InteractionType.NONE)

    def setCollisionRectangle(self, center, width, height, isRotatable):
        """
        Sets rectangular collision areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                r = GGRectangle(GGVector(center), 0, width, height)
                r.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                self.collisionAreas[i].setRectangle(r)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(
                    CollisionType.RECTANGLE)
        else:
            r = GGRectangle(GGVector(center), 0, width, height)
            self.collisionAreas[0].setRectangle(r)
            self.collisionAreas[0].setCircle(None)
            self.collisionAreas[0].setLine(None)
            self.collisionAreas[0].setSpot(None)
            self.collisionAreas[0].setCollisionType(CollisionType.RECTANGLE)
            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(CollisionType.NONE)

    def setCollisionCircle(self, circle, isRotatable):
        """
        Sets circular collision areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                c = circle.clone()
                c.center.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(c)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(CollisionType.CIRCLE)
        else:
            c = circle.clone()
            self.collisionAreas[0].setRectangle(None)
            self.collisionAreas[0].setCircle(c)
            self.collisionAreas[0].setLine(None)
            self.collisionAreas[0].setSpot(None)
            self.collisionAreas[0].setCollisionType(CollisionType.CIRCLE)

            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(CollisionType.NONE)

    def setCollisionLine(self, line, isRotatable):
        """
        Sets line-based collision areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                startVector = line.getStartVector()
                endVector = line.getEndVector()
                startVector.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                endVector.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(GGLine(startVector, endVector))
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(CollisionType.LINE)
        else:
            aLine = line.clone()
            self.collisionAreas[0].setRectangle(None)
            self.collisionAreas[0].setCircle(None)
            self.collisionAreas[0].setLine(aLine)
            self.collisionAreas[0].setSpot(None)
            self.collisionAreas[0].setCollisionType(CollisionType.LINE)

            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(CollisionType.NONE)

    def setCollisionSpot(self, vSpot, isRotatable):
        """
        Sets spot-based collision areas
        """
        if isRotatable:
            for i in range(gamegrid.GameGrid.nbRotSprites):
                v = vSpot.clone()
                v.rotate(math.radians(
                    360.0 / gamegrid.GameGrid.nbRotSprites * i))
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(v)
                self.collisionAreas[i].setCollisionType(CollisionType.SPOT)
        else:
            v = vSpot.clone()
            self.collisionAreas[0].setRectangle(None)
            self.collisionAreas[0].setCircle(None)
            self.collisionAreas[0].setLine(None)
            self.collisionAreas[0].setSpot(v)
            self.collisionAreas[0].setCollisionType(CollisionType.SPOT)

            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                self.collisionAreas[i].setRectangle(None)
                self.collisionAreas[i].setCircle(None)
                self.collisionAreas[i].setLine(None)
                self.collisionAreas[i].setSpot(None)
                self.collisionAreas[i].setCollisionType(CollisionType.NONE)

    def setCollisionImage(self):
        """
        Sets image-based collision areas
        """
        for i in range(gamegrid.GameGrid.nbRotSprites):
            self.collisionAreas[i].setRectangle(None)
            self.collisionAreas[i].setCircle(None)
            self.collisionAreas[i].setLine(None)
            self.collisionAreas[i].setSpot(None)
            self.collisionAreas[i].setCollisionType(CollisionType.IMAGE)

    def getWidth(self, spriteId=0):
        """
        Returns the width of the sprite with given id.
        If no id is provided, returns the width of the sprite with id = 0.

        Args:
            spriteId: the id of the sprite (default 0)

        Returns:
            The width in pixels of this sprite
        """
        # In pygame, we use Surface.get_width() instead of getWidth(null)
        return self.images[spriteId].get_width()

    def getHeight(self, spriteId=0):
        """
        Returns the height of the sprite with given id.
        If no id is provided, returns the height of the sprite with id = 0.

        Args:
            spriteId: the id of the sprite (default 0)

        Returns:
            The height in pixels of this sprite
        """
        # In pygame, we use Surface.get_height() instead of getHeight(null)
        return self.images[spriteId].get_height()

    def getImages(self) -> List[pygame.Surface]:
        """
        Returns all sprite images
        """
        return self.images

    def draw(self, g2D, x, y, rotationIndex, isHorzMirror, isVertMirror):
        """
        Draws the sprite onto the surface provided.

        Args:
            g2D: The pygame surface on which to draw the sprite
            x: The x location in pixel coordinates at which to draw the sprite
            y: The y location in pixel coordinates at which to draw the sprite
            rotationIndex: the index of the rotated image
            isHorzMirror: whether to mirror horizontally
            isVertMirror: whether to mirror vertically
        """
        # If no mirroring, just blit directly
        if not isHorzMirror and not isVertMirror:
            g2D.blit(self.images[rotationIndex], (x, y))
            return

        # If mirroring is needed, we need to create a temporary surface
        # In pygame we use pygame.transform.flip() to create a mirrored surface
        image_to_draw = pygame.transform.flip(
            self.images[rotationIndex],
            isHorzMirror,
            isVertMirror
        )

        # Calculate the correct position
        if isHorzMirror and not isVertMirror:
            draw_x = x
            draw_y = y
        elif not isHorzMirror and isVertMirror:
            draw_x = x
            draw_y = y
        elif isHorzMirror and isVertMirror:
            draw_x = x
            draw_y = y

        # Draw the mirrored image at the calculated position
        g2D.blit(image_to_draw, (draw_x, draw_y))
