import pygame
import requests
import pygame.image
import io
import sys

url = sys.argv[1]
response = requests.get(url)

imgbytes = io.BytesIO(response.content)
surface = pygame.image.load(imgbytes)  # -> Surface
bytes_format = "RGB"
rgb_bytes = pygame.image.tobytes(surface, bytes_format)  # -> bytes
out = f'pygame.image.frombytes({rgb_bytes}, {surface.get_size()}, "{bytes_format}")'
print(out)
