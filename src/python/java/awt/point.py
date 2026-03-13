from dataclasses import dataclass


@dataclass
class Point:
    x: int
    y: int

    def __getitem__(self, index: int) -> int:
        if index == 0:
            return self.x
        elif index == 1:
            return self.y
        raise IndexError("Invalid index")
