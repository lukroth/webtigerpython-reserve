import pygame


class Label:
    def __init__(self, x, y, width, height, text, font_size=14):
        self.rect = pygame.Rect(x, y, width, height)
        self.text = text
        self.font = pygame.font.Font(None, font_size)
        self.text_color = (0, 0, 0)
        self.bg_color = None  # Transparent background by default

    def set_text(self, text):
        """Update label text."""
        self.text = text

    def draw(self, screen):
        """Draw the label."""
        if self.bg_color:
            pygame.draw.rect(screen, self.bg_color, self.rect)

        text_surface = self.font.render(self.text, True, self.text_color)
        text_rect = text_surface.get_rect(center=self.rect.center)
        screen.blit(text_surface, text_rect)
