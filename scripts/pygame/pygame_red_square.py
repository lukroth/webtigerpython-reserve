import pygame
import asyncio
pygame.init()
screen = pygame.display.set_mode((0, 0))
screen.fill((255, 0, 0))
pygame.display.flip()
asyncio.sleep(10)
pygame.quit()
