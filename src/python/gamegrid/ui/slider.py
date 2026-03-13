
import math

import pygame


class Slider:
    def __init__(self, x, y, width, height, min_val, max_val, initial_val, log_scale=False, mirror=False):
        self.rect = pygame.Rect(x, y, width, height)
        self.min_val = min_val
        self.max_val = max_val
        self.value = initial_val
        self.log_scale = log_scale
        self.mirror = mirror
        self.dragging = False

        # Handle dimensions
        self.handle_width = 12
        self.handle_height = height + 4

        # Colors
        self.track_color = (200, 200, 200)
        self.handle_color = (100, 100, 100)
        self.handle_hover_color = (80, 80, 80)
        self.border_color = (128, 128, 128)

    def handle_event(self, event):
        """Handle mouse events for the slider."""
        changed = False

        if event.type == pygame.MOUSEBUTTONDOWN:
            if event.button == 1:
                handle_rect = self._get_handle_rect()
                if handle_rect.collidepoint(event.pos) or self.rect.collidepoint(event.pos):
                    self.dragging = True
                    self._update_value_from_pos(event.pos[0])
                    changed = True

        elif event.type == pygame.MOUSEBUTTONUP:
            if event.button == 1:
                self.dragging = False

        elif event.type == pygame.MOUSEMOTION:
            if self.dragging:
                self._update_value_from_pos(event.pos[0])
                changed = True

        return changed

    def _get_handle_rect(self):
        """Get the rectangle for the slider handle."""
        # Calculate handle position based on value
        if self.log_scale:
            value_ratio = (math.log(self.value) - math.log(self.min_val)) / \
                (math.log(self.max_val) - math.log(self.min_val))
        else:
            value_ratio = (self.value - self.min_val) / \
                (self.max_val - self.min_val)
        if self.mirror:
            value_ratio = 1 - value_ratio
        handle_x = self.rect.x + value_ratio * \
            (self.rect.width - self.handle_width)
        handle_y = self.rect.y - 2
        return pygame.Rect(handle_x, handle_y, self.handle_width, self.handle_height)

    def _update_value_from_pos(self, mouse_x):
        """Update slider value based on mouse position."""
        # Calculate relative position
        rel_x = mouse_x - self.rect.x
        rel_x = max(0, min(rel_x, self.rect.width))

        # Calculate value
        value_ratio = rel_x / self.rect.width
        if self.mirror:
            value_ratio = 1 - value_ratio
        if self.log_scale:
            self.value = math.exp(
                value_ratio * (math.log(self.max_val) - math.log(self.min_val)) + math.log(self.min_val))
        else:
            self.value = self.min_val + value_ratio * \
                (self.max_val - self.min_val)
        self.value = max(self.min_val, min(self.value, self.max_val))

    def get_value(self):
        """Get current slider value."""
        return self.value

    def set_value(self, value):
        """Set slider value."""
        self.value = max(self.min_val, min(value, self.max_val))

    def draw(self, screen):
        """Draw the slider."""
        # Draw track
        pygame.draw.rect(screen, self.track_color, self.rect)
        pygame.draw.rect(screen, self.border_color, self.rect, 1)

        # Draw handle
        handle_rect = self._get_handle_rect()
        pygame.draw.rect(screen, self.handle_color, handle_rect)
        pygame.draw.rect(screen, self.border_color, handle_rect, 1)
