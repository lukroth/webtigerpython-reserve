"""
This software is part of the JGameGrid package.
It is Open Source Free Software, so you may
- run the code for any purpose
- study how the code works and adapt it to your needs
- integrate all or parts of the code in your own programs
- redistribute copies of the code
- improve the code and release your improvements to the public
However the use of the code is entirely your responsibility.

Author: Carol Hamer from the book 'Creating Mobile Games'
        adapted by Aegidius Pluess, www.aplu.ch
        translated to Python by Joël Lindegger
"""

import random

from .location import Location


class GGMaze:
    """
    This class creates a random maze in a two-dimensional grid of cells.
    The maze has one entry and one exit cell and one pass (no cycles).
    For details about the algorithm used to create the maze, please consult the
    book 'Creating Mobile Games' by Carol Hamer, from where the code is
    copied with acknowledgment to the autor.
    """

    def __init__(self, width, height):
        """
        Creates a new random maze with given number of horizontal an vertical cells.
        @param width the number of horizontal cells (must be odd)
        @param height the number of vertical cells (must be odd)
        """
        self.width = width
        self.height = height

        self.myRandom = random.Random()

        # data for which squares are filled and which are blank.
        # 0 = black
        # 1 = white
        # values higher than 1 are used during the maze creation
        # algorithm.
        # 2 = the square could possibly be appended to the maze this round.
        # 3 = the square will be white but is not close enough to be appended to the maze this round.
        self.mySquares = [[0 for _ in range(height)] for _ in range(width)]

        # initialize all of the squares to white except a lattice
        # framework of black squares.
        for i in range(1, width - 1):
            for j in range(1, height - 1):
                if ((i & 0x1) != 0) or ((j & 0x1) != 0):
                    self.mySquares[i][j] = 1

        # the entrance to the maze is at (0,1).
        self.mySquares[0][1] = 1
        self.createMaze()
        self.mySquares[width - 1][height - 2] = 1  # Exit cell

    def createMaze(self):
        # create an initial framework of black squares.
        for i in range(1, len(self.mySquares) - 1):
            for j in range(1, len(self.mySquares[i]) - 1):
                if ((i + j) & 0x1) != 0:
                    self.mySquares[i][j] = 0

        # initialize the squares that will be white and act
        # as vertices: set the value to 3 which means the
        # square has not been connected to the maze tree.
        for i in range(1, len(self.mySquares) - 1, 2):
            for j in range(1, len(self.mySquares[i]) - 1, 2):
                self.mySquares[i][j] = 3

        # Then those squares that can be selected to be open
        # (white) paths are given the value of 2.
        # We randomly select the square where the tree of maze
        # paths will begin.  The maze is generated starting from
        # this initial square and branches out from here in all
        # directions to fill the maze grid.
        possibleSquares = []
        startSquare = [0, 0]
        startSquare[0] = self.getRandomInt(len(self.mySquares) // 2) * 2 + 1
        startSquare[1] = self.getRandomInt(len(self.mySquares[0]) // 2) * 2 + 1
        self.mySquares[startSquare[0]][startSquare[1]] = 2
        possibleSquares.append(startSquare)

        # Here we loop to select squares one by one to append to
        # the maze pathway tree.
        while len(possibleSquares) > 0:
            # the next square to be joined on is selected randomly.
            chosenIndex = self.getRandomInt(len(possibleSquares))
            chosenSquare = possibleSquares[chosenIndex]
            # we set the chosen square to white and then
            # remove it from the list of possibleSquares (i.e. squares
            # that can possibly be added to the maze), and we link
            # the new square to the maze.
            self.mySquares[chosenSquare[0]][chosenSquare[1]] = 1
            possibleSquares.pop(chosenIndex)
            self.link(chosenSquare, possibleSquares)

        # now that the maze has been completely generated, we
        # throw away the objects that were created during the
        # maze creation algorithm and reclaim the memory.
        possibleSquares = None

    def link(self, chosenSquare, possibleSquares):
        """
        internal to createMaze.  Checks the four squares surrounding 
        the chosen square.  Of those that are already connected to 
        the maze, one is randomly selected to be joined to the 
        current square (to attach the current square to the 
        growing maze).  Those squares that were not previously in 
        a position to be joined to the maze are added to the list 
        of "possible" squares (that could be chosen to be attached 
        to the maze in the next round).
        """
        linkCount = 0
        i = chosenSquare[0]
        j = chosenSquare[1]
        links = [0] * 8

        if i >= 3:
            if self.mySquares[i - 2][j] == 1:
                links[2 * linkCount] = i - 1
                links[2 * linkCount + 1] = j
                linkCount += 1
            elif self.mySquares[i - 2][j] == 3:
                self.mySquares[i - 2][j] = 2
                newSquare = [0, 0]
                newSquare[0] = i - 2
                newSquare[1] = j
                possibleSquares.append(newSquare)

        if j + 3 <= len(self.mySquares[i]):
            if self.mySquares[i][j + 2] == 3:
                self.mySquares[i][j + 2] = 2
                newSquare = [0, 0]
                newSquare[0] = i
                newSquare[1] = j + 2
                possibleSquares.append(newSquare)
            elif self.mySquares[i][j + 2] == 1:
                links[2 * linkCount] = i
                links[2 * linkCount + 1] = j + 1
                linkCount += 1

        if j >= 3:
            if self.mySquares[i][j - 2] == 3:
                self.mySquares[i][j - 2] = 2
                newSquare = [0, 0]
                newSquare[0] = i
                newSquare[1] = j - 2
                possibleSquares.append(newSquare)
            elif self.mySquares[i][j - 2] == 1:
                links[2 * linkCount] = i
                links[2 * linkCount + 1] = j - 1
                linkCount += 1

        if i + 3 <= len(self.mySquares):
            if self.mySquares[i + 2][j] == 3:
                self.mySquares[i + 2][j] = 2
                newSquare = [0, 0]
                newSquare[0] = i + 2
                newSquare[1] = j
                possibleSquares.append(newSquare)
            elif self.mySquares[i + 2][j] == 1:
                links[2 * linkCount] = i + 1
                links[2 * linkCount + 1] = j
                linkCount += 1

        if linkCount > 0:
            linkChoice = self.getRandomInt(linkCount)
            linkX = links[2 * linkChoice]
            linkY = links[2 * linkChoice + 1]
            self.mySquares[linkX][linkY] = 1
            removeSquare = [linkX, linkY]
            if removeSquare in possibleSquares:
                possibleSquares.remove(removeSquare)

    def getRandomInt(self, upper):
        """
        a randomization utility. 
        @param upper the upper bound for the random int.
        @return a random non-negative int less than the bound upper.
        """
        retVal = self.myRandom.randint(0, 2**31 - 1) % upper
        if retVal < 0:
            retVal += upper
        return retVal

    def getStartLocation(self):
        """
        Returns the location of the entry cell.
        @return the location of the cell where to enter into the maze
        """
        return Location(0, 1)

    def getExitLocation(self):
        """
        Returns the location of the exit cell.
        @return the location of the cell where to leave the maze
        """
        return Location(self.width - 1, self.height - 2)

    def isWall(self, location):
        """
        Returns true, if the cell with given cell location is a wall
        @param location the location of the requested cell
        @return true, if the cell is a wall; false, if it is a gangway
        """
        return True if self.mySquares[location.x][location.y] == 0 else False
