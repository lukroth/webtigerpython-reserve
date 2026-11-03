import pygame
import math
from typing import Dict, Optional, List
import sys

from .ggsprite import GGSprite
# from .gamegrid import GameGrid
from . import gamegrid  # avoid circular import
from .ggrectangle import GGRectangle
from .ggvector import GGVector
from .ggcollisionarea import GGCollisionArea
from .gginteractionarea import GGInteractionArea
from .ggcollisionarea import CollisionType
from .gginteractionarea import InteractionType
from .ggtypechecking import register_type
from .ggassets import resolve_asset_path

"""
A resource manager for sprites in the game. The sprite is identified via
its image path. When it is requested the first time, the image is loaded and
the image path/instance reference pair store in a Hash map. When request again,
the instance reference is retrieved from the Hash map (idea from Kevin Glass).
"""


@register_type
class GGSpriteStore:
    # The single instance of this class
    _single = None

    def __init__(self):
        # The cached sprite map, from reference to sprite instance
        self.sprites: Dict[str, GGSprite] = {}

    @classmethod
    def get(cls):
        """
        Returns the single instance of this class.
        @return The single instance of this class
        """
        if cls._single is None:
            cls._single = GGSpriteStore()
        return cls._single

    def getSprite(self, imagePath: str, isRotatable: bool = False, spriteImage=None):
        """
        Retrieves a sprite from the store.
        If isRotatable is false, only the default sprite image is stored.
        This saves a lot of memory compared to a rotatable sprite.
        If the sprite is not yet in the store, it is loaded from the given disk file.
        @param imagePath the fully qualified path to the image to use for the sprite
        @param isRotatable if true, a rotated actor's image is stored for every 360 / 60 = 6 degrees
        @return the sprite instance reference containing the accelerated image
        """

        # if we've already got the sprite in the cache
        # then just return the existing version
        # Sprites created from BufferedImages are not stored in the buffer
        # because the passed buffer should be released when the actor runs
        # out of scope
        if spriteImage is None:  # not from BufferedImage
            s = self.sprites.get(imagePath)
            if (s is not None and  # found in store
                ((not s.isRotatable() and not isRotatable) or  # old sprite not rotatable and new one not rotatable -> ok
                 s.isRotatable())):  # Old sprite is rotatable, new one rotatable or not -> ok
                return s

        sourceImage: pygame.Surface = None
        if spriteImage is not None:
            sourceImage = spriteImage
        else:
            sourceImage = pygame.image.load(resolve_asset_path(imagePath))
            if sourceImage is None:
                raise Exception("Error while loading sprite image\n" + imagePath
                                + "\nApplication will terminate.")

        w = sourceImage.get_width()
        h = sourceImage.get_height()

        # In pygame, we don't need GraphicsConfiguration, we work directly with surfaces
        bi: List[Optional[pygame.Surface]] = [
            None] * gamegrid.GameGrid.nbRotSprites
        collisionAreas: List[GGCollisionArea] = [
            None] * gamegrid.GameGrid.nbRotSprites
        interactionAreas: List[GGInteractionArea] = [
            None] * gamegrid.GameGrid.nbRotSprites

        if isRotatable:
            s = int(math.ceil(math.sqrt(w * w + h * h)))
            # Create a temporary surface with alpha channel
            biTmp = pygame.Surface((s, s), pygame.SRCALPHA)
            # Draw the source image centered in the temporary surface
            biTmp.blit(sourceImage, ((s - w) // 2, (s - h) // 2))

            for i in range(gamegrid.GameGrid.nbRotSprites):
                # Create a new surface with alpha channel
                bi[i] = pygame.Surface((s, s), pygame.SRCALPHA)

                # Calculate rotation angle in degrees
                angle = 360.0 / gamegrid.GameGrid.nbRotSprites * i

                # In pygame, we can rotate surfaces directly
                rotatedSurface = pygame.transform.rotate(
                    biTmp, -angle)  # Pygame rotates counter-clockwise

                # Center the rotated surface on our destination surface
                rotRect = rotatedSurface.get_rect(center=(s // 2, s // 2))
                bi[i].blit(rotatedSurface, rotRect)

                # Create default collision areas for all sprite images
                # image with w x h pixels is only (w-1) x (h-1) wide
                rect = GGRectangle(GGVector(0, 0),
                                   math.radians(angle), w - 1, h - 1)
                collisionAreas[i] = GGCollisionArea(
                    rect, None, None, None, CollisionType.RECTANGLE)
                interactionAreas[i] = GGInteractionArea(
                    None, None, InteractionType.IMAGE)
        else:
            # Create a new surface with alpha channel
            bi[0] = pygame.Surface((w, h), pygame.SRCALPHA)
            bi[0].blit(sourceImage, (0, 0))

            # Create default collision area
            # image with w x h pixels is only (w-1) x (h-1) wide
            rect = GGRectangle(GGVector(0, 0), 0, w - 1, h - 1)
            collisionAreas[0] = GGCollisionArea(
                rect, None, None, None, CollisionType.RECTANGLE)
            interactionAreas[0] = GGInteractionArea(
                None, None, InteractionType.IMAGE)

            for i in range(1, gamegrid.GameGrid.nbRotSprites):
                bi[i] = None
                collisionAreas[i] = GGCollisionArea(
                    None, None, None, None, CollisionType.NONE)
                interactionAreas[i] = GGInteractionArea(
                    None, None, InteractionType.NONE)

        # create a sprite, add it to the cache then return it
        sprite = GGSprite(sourceImage, bi, collisionAreas, interactionAreas)

        if spriteImage is None:
            self.sprites[imagePath] = sprite
        return sprite

    def removeFromStore(self, key: str):
        """
        Removes a sprite from the store using its key.
        @param key the key of the sprite to remove
        """
        if key in self.sprites:
            del self.sprites[key]
