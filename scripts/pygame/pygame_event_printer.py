import pygame
import asyncio
pygame.init()
screen = pygame.display.set_mode((0, 0))

while True:
    for e in pygame.event.get():
        print(e)
    await asyncio.sleep(0.1)
