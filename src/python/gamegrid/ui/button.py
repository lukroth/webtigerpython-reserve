from typing import Callable, Optional

import pygame


class Button:
    def __init__(self, x, y, width, height, text, font_size=16, onclick: Optional[Callable] = None):
        self.rect = pygame.Rect(x, y, width, height)
        self.text = text
        self.font = pygame.font.Font(None, font_size)
        self.onclick = onclick
        self.is_pressed = False
        self.is_hovered = False
        self.enabled = True

        # Colors
        self.bg_color = (240, 240, 240)
        self.hover_color = (220, 220, 220)
        self.pressed_color = (200, 200, 200)
        self.text_color = (0, 0, 0)
        self.border_color = (128, 128, 128)
        self.disabled_color = (180, 180, 180)

    def handle_event(self, event):
        """Handle mouse events for the button."""
        if not self.enabled:
            return False

        if event.type == pygame.MOUSEMOTION:
            self.is_hovered = self.rect.collidepoint(event.pos)
        elif event.type == pygame.MOUSEBUTTONDOWN:
            if event.button == 1 and self.rect.collidepoint(event.pos):
                self.is_pressed = True
                return False  # Button press does not trigger action yet
        elif event.type == pygame.MOUSEBUTTONUP:
            if event.button == 1 and self.is_pressed:
                self.is_pressed = False
                if self.rect.collidepoint(event.pos):
                    if self.onclick:
                        self.onclick()
                    return True

        return False

    def set_text(self, text):
        """Update button text."""
        self.text = text

    def draw(self, screen):
        """Draw the button."""
        # Choose color based on state
        if not self.enabled:
            color = self.disabled_color
        elif self.is_pressed:
            color = self.pressed_color
        elif self.is_hovered:
            color = self.hover_color
        else:
            color = self.bg_color

        # Draw button background
        pygame.draw.rect(screen, color, self.rect)
        pygame.draw.rect(screen, self.border_color, self.rect, 2)

        # Draw text
        text_surface = self.font.render(self.text, True, self.text_color)
        text_rect = text_surface.get_rect(center=self.rect.center)
        screen.blit(text_surface, text_rect)
