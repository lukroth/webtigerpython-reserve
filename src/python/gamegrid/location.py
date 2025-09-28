from enum import Enum
import math
from typing import List, Optional, Union
import gamegrid
from .ggtypechecking import register_type, gg_isinstance as isinstance


@register_type
class CompassDirection(Enum):
    """Class to represent the 8 compass directions."""
    EAST = 0
    SOUTHEAST = 45
    SOUTH = 90
    SOUTHWEST = 135
    WEST = 180
    NORTHWEST = 225
    NORTH = 270
    NORTHEAST = 315

    def getDirection(self) -> int:
        """Returns the direction in degrees (0 to east, clockwise)."""
        return self.value


@register_type
class Location:
    """Class to represent the position of a cell (in cell coordinates).
    Directions are measured in degrees clockwise from the positive x-axis.
    """
    # Compass direction constants
    EAST = CompassDirection.EAST
    SOUTHEAST = CompassDirection.SOUTHEAST
    SOUTH = CompassDirection.SOUTH
    SOUTHWEST = CompassDirection.SOUTHWEST
    WEST = CompassDirection.WEST
    NORTHWEST = CompassDirection.NORTHWEST
    NORTH = CompassDirection.NORTH
    NORTHEAST = CompassDirection.NORTHEAST

    def __init__(self, *args, **kwargs):
        """Constructs a Location instance.

        Valid argument patterns:
        - No arguments: Location() -> creates Location(0, 0)
        - Single Location argument: Location(some_location) -> creates a copy
        - Two integer arguments: Location(x, y) -> creates Location from coordinates

        Raises:
            TypeError: If arguments don't match any of the valid patterns
            ValueError: If numeric arguments are not integers
        """
        if kwargs:
            raise TypeError("Location does not accept keyword arguments")

        if len(args) == 0:
            self.x = 0
            self.y = 0
        elif len(args) == 1:
            if not isinstance(args[0], Location):
                raise TypeError(
                    f"Single argument must be a {Location} instance")
            self.x = args[0].x
            self.y = args[0].y
        elif len(args) == 2:
            if not (isinstance(args[0], int) and isinstance(args[1], int)):
                raise ValueError("Coordinate arguments must be integers")
            self.x = args[0]
            self.y = args[1]
        else:
            raise TypeError(
                f"Location accepts 0, 1, or 2 arguments, got {len(args)}")

    def getX(self) -> int:
        """Gets the horizontal cell coordinate (index)."""
        return self.x

    def getY(self) -> int:
        """Gets the vertical cell coordinate (index)."""
        return self.y

    def getAdjacentLocation(self, direction: Union[float, CompassDirection], distance: int = 5, epsilon: float = None) -> 'Location':
        """Gets the adjacent location of a cell."""
        if isinstance(direction, CompassDirection):
            direction = direction.getDirection()

        if epsilon is None:
            if distance == 1:
                epsilon = 0.3
            else:
                epsilon = -0.2

        if distance < 0:
            direction = 180 + direction
            distance = -distance

        direction = direction % 360
        if direction < 0:
            direction = 360 + direction

        xNew = int(math.floor(self.x + 0.5 +
                              (distance + epsilon) * math.cos(direction / 180 * math.pi)))
        yNew = int(math.floor(self.y + 0.5 +
                              (distance + epsilon) * math.sin(direction / 180 * math.pi)))
        return Location(xNew, yNew)

    def getNeighbourLocation(self, direction: Union[float, CompassDirection]) -> 'Location':
        """Gets one of the 8 surrounding cells in given direction."""
        if isinstance(direction, CompassDirection):
            direction = direction.getDirection()
        return self.getAdjacentLocation(direction, 1, 0.3)

    def getDirectionTo(self, location: 'Location') -> float:
        """Returns the direction from the current location to the given location."""
        if self.equals(location) and location is None:
            return 0

        dx = location.x - self.x
        dy = location.y - self.y

        dir = math.atan2(dy, dx)
        dir = math.degrees(dir)
        if dir < 0:
            dir = 360 + dir

        return dir

    def getDistanceTo(self, location: Optional['Location']) -> int:
        """Returns the distance to the given location."""
        if location is None:
            return 0
        dx = location.x - self.x
        dy = location.y - self.y
        d = math.sqrt(dx * dx + dy * dy)
        return int(d + 0.5)

    def get4CompassDirectionTo(self, location: Optional['Location']) -> Optional[CompassDirection]:
        """Returns the compass direction restricted to 4 sectors."""
        if location is None:
            return None
        dir = self.getDirectionTo(location)
        if (dir > 315 and dir < 360) or (dir >= 0 and dir <= 45):
            return CompassDirection.EAST
        if dir > 45 and dir <= 135:
            return CompassDirection.SOUTH
        if dir > 135 and dir <= 225:
            return CompassDirection.WEST
        if dir > 225 and dir <= 315:
            return CompassDirection.NORTH
        return None

    def getCompassDirectionTo(self, location: Optional['Location']) -> Optional[CompassDirection]:
        """Returns the compass direction restricted to 8 sectors."""
        if location is None:
            return None
        dir = self.getDirectionTo(location)
        if (dir > 337.5 and dir < 360) or (dir >= 0 and dir <= 22.5):
            return CompassDirection.EAST
        if dir > 22.5 and dir <= 67.5:
            return CompassDirection.SOUTHEAST
        if dir > 67.5 and dir <= 112.5:
            return CompassDirection.SOUTH
        if dir > 112.5 and dir <= 157.5:
            return CompassDirection.SOUTHWEST
        if dir > 157.5 and dir <= 202.5:
            return CompassDirection.WEST
        if dir > 202.5 and dir <= 247.5:
            return CompassDirection.NORTHWEST
        if dir > 247.5 and dir <= 292.5:
            return CompassDirection.NORTH
        if dir > 292.5 and dir <= 337.5:
            return CompassDirection.NORTHEAST
        return None

    def __hash__(self) -> int:
        """Returns a hash code value for the object."""
        bits = hash(float(self.x))
        bits ^= hash(float(self.y)) * 31
        return bits

    def equals(self, obj: Optional[object]) -> bool:
        """Checks whether the coordinates are equal."""
        if obj is None:
            return False
        if obj is self:
            return True
        if not isinstance(obj, Location):
            return False
        location = obj
        return self.x == location.x and self.y == location.y

    def __eq__(self, other: object) -> bool:
        """Implements == operator."""
        return self.equals(other)

    def getNeighbourLocations(self, distance: float) -> List['Location']:
        """Returns all locations in a specified distance."""
        a = []
        ymax = int(distance + 0.5)
        for dy in range(1, ymax + 1):
            y1 = dy - 0.5
            x1 = math.sqrt(distance * distance - y1 * y1)
            xmax = int(x1 + 0.5)
            for dx in range(xmax + 1):
                a.append(Location(self.x + dx, self.y + dy))
                a.append(Location(self.x + dy, self.y - dx))
                a.append(Location(self.x - dy, self.y + dx))
                a.append(Location(self.x - dx, self.y - dy))
        return a

    def __str__(self) -> str:
        """Returns a string representation of this location."""
        return f"({self.getX()}, {self.getY()})"

    def clone(self) -> 'Location':
        """Returns a new location with duplicated coordinates."""
        return Location(self)


if __name__ == '__main__':
    # run tests
    import unittest
    import math

    class TestLocation(unittest.TestCase):
        def setUp(self):
            self.origin = Location()  # (0,0)
            self.loc1 = Location(3, 4)
            self.center = Location(5, 5)

        def test_compass_direction(self):
            """Test compass direction values and methods"""
            self.assertEqual(CompassDirection.EAST.getDirection(), 0)
            self.assertEqual(CompassDirection.SOUTHEAST.getDirection(), 45)
            self.assertEqual(CompassDirection.SOUTH.getDirection(), 90)
            self.assertEqual(CompassDirection.SOUTHWEST.getDirection(), 135)
            self.assertEqual(CompassDirection.WEST.getDirection(), 180)
            self.assertEqual(CompassDirection.NORTHWEST.getDirection(), 225)
            self.assertEqual(CompassDirection.NORTH.getDirection(), 270)
            self.assertEqual(CompassDirection.NORTHEAST.getDirection(), 315)

        def test_location_constructors(self):
            """Test all Location constructors"""
            # Test default constructor (0,0)
            self.assertEqual(self.origin.getX(), 0)
            self.assertEqual(self.origin.getY(), 0)

            # Test coordinate constructor
            self.assertEqual(self.loc1.getX(), 3)
            self.assertEqual(self.loc1.getY(), 4)

            # Test copy constructor
            loc_copy = Location(self.loc1)
            self.assertEqual(loc_copy.getX(), 3)
            self.assertEqual(loc_copy.getY(), 4)

        def test_adjacent_locations(self):
            """Test getAdjacentLocation with various inputs"""
            # Test with CompassDirection
            east = self.center.getAdjacentLocation(CompassDirection.EAST, 1)
            self.assertEqual(east.getX(), 6)
            self.assertEqual(east.getY(), 5)

            # Test with angle
            southeast = self.center.getAdjacentLocation(45, 1)
            self.assertEqual(southeast.getX(), 6)
            self.assertEqual(southeast.getY(), 6)

            # Test with negative distance
            west = self.center.getAdjacentLocation(0, -1)  # Should go west
            self.assertEqual(west.getX(), 4)
            self.assertEqual(west.getY(), 5)

            # Test default distance (5)
            far_east = self.center.getAdjacentLocation(CompassDirection.EAST)
            self.assertEqual(far_east.getX(), 10)
            self.assertEqual(far_east.getY(), 5)

        def test_neighbour_location(self):
            """Test getNeighbourLocation method"""
            east_neighbor = self.center.getNeighbourLocation(
                CompassDirection.EAST)
            self.assertEqual(east_neighbor.getX(), 6)
            self.assertEqual(east_neighbor.getY(), 5)

            southeast_neighbor = self.center.getNeighbourLocation(45)
            self.assertEqual(southeast_neighbor.getX(), 6)
            self.assertEqual(southeast_neighbor.getY(), 6)

        def test_direction_to(self):
            """Test getDirectionTo calculations"""
            # Test cardinal directions
            east = Location(6, 5)
            south = Location(5, 6)
            west = Location(4, 5)
            north = Location(5, 4)

            self.assertAlmostEqual(
                self.center.getDirectionTo(east), 0, places=1)
            self.assertAlmostEqual(
                self.center.getDirectionTo(south), 90, places=1)
            self.assertAlmostEqual(
                self.center.getDirectionTo(west), 180, places=1)
            self.assertAlmostEqual(
                self.center.getDirectionTo(north), 270, places=1)

        def test_distance_to(self):
            """Test getDistanceTo calculations"""
            # Test with known distances
            self.assertEqual(self.origin.getDistanceTo(
                Location(3, 4)), 5)  # 3-4-5 triangle
            self.assertEqual(self.origin.getDistanceTo(None), 0)
            self.assertEqual(self.origin.getDistanceTo(self.origin), 0)

        def test_get4compass_direction_to(self):
            """Test get4CompassDirectionTo method"""
            # Test cardinal directions
            east = Location(10, 5)  # Clearly east
            south = Location(5, 10)  # Clearly south
            west = Location(0, 5)   # Clearly west
            north = Location(5, 0)  # Clearly north

            self.assertEqual(self.center.get4CompassDirectionTo(
                east), CompassDirection.EAST)
            self.assertEqual(self.center.get4CompassDirectionTo(
                south), CompassDirection.SOUTH)
            self.assertEqual(self.center.get4CompassDirectionTo(
                west), CompassDirection.WEST)
            self.assertEqual(self.center.get4CompassDirectionTo(
                north), CompassDirection.NORTH)
            self.assertIsNone(self.center.get4CompassDirectionTo(None))

        def test_get_compass_direction_to(self):
            """Test getCompassDirectionTo method"""
            # Test all 8 directions
            positions = {
                CompassDirection.EAST: Location(10, 5),       # 0°
                CompassDirection.SOUTHEAST: Location(10, 10),  # 45°
                CompassDirection.SOUTH: Location(5, 10),      # 90°
                CompassDirection.SOUTHWEST: Location(0, 10),  # 135°
                CompassDirection.WEST: Location(0, 5),        # 180°
                CompassDirection.NORTHWEST: Location(0, 0),   # 225°
                CompassDirection.NORTH: Location(5, 0),       # 270°
                CompassDirection.NORTHEAST: Location(10, 0)   # 315°
            }

            for expected_dir, loc in positions.items():
                self.assertEqual(
                    self.center.getCompassDirectionTo(loc),
                    expected_dir,
                    f"Failed for direction {expected_dir}"
                )

        def test_equality(self):
            """Test equals method and equality comparison"""
            loc_same = Location(3, 4)
            loc_diff = Location(4, 3)

            # Test equals method
            self.assertTrue(self.loc1.equals(loc_same))
            self.assertFalse(self.loc1.equals(loc_diff))
            self.assertFalse(self.loc1.equals(None))
            self.assertTrue(self.loc1.equals(self.loc1))  # Same object

            # Test equality operator
            self.assertTrue(self.loc1 == loc_same)
            self.assertFalse(self.loc1 == loc_diff)

        def test_string_representation(self):
            """Test string conversion"""
            self.assertEqual(str(self.loc1), "(3, 4)")
            self.assertEqual(str(self.origin), "(0, 0)")

        def test_clone(self):
            """Test clone method"""
            clone = self.loc1.clone()
            self.assertEqual(clone.getX(), self.loc1.getX())
            self.assertEqual(clone.getY(), self.loc1.getY())
            self.assertIsNot(clone, self.loc1)  # Should be different objects

        def test_hash(self):
            """Test hash implementation"""
            # Same coordinates should have same hash
            loc1_copy = Location(3, 4)
            self.assertEqual(hash(self.loc1), hash(loc1_copy))

            # Different coordinates should have different hash
            loc_diff = Location(4, 3)
            self.assertNotEqual(hash(self.loc1), hash(loc_diff))

    unittest.main()
