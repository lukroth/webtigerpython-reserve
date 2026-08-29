Version 1.7.1

- HOTFIX: Show function arguments in debugger also when they are not used.

Version 1.7.0

- CHANGE: setLED, setRGB and posRGB are now consistent across the mbrobot libraries
- BUGFIX: GPanel dots are accurate when using the onMousePressed function
- BUGFIX: GPanel dots no longer move after a certain threshold of drawing operations because flatten() does not slightly move the canvas to the right anymore
- BUGFIX: Turtle get_pixel_color issue with background color
- BUGFIX: GPanel does not anymore throw a warning when a rectangle is rendered

Version 1.6.6

- BUGFIX: forwarding events to worker on pyodide reload

Version 1.6.5:

- BUGFIX: Filtering is_async in traceback cleaning
- BUGFIX: Collisions between rectangles not working
- BUGFIX: Duplicate key down events when restating pygame program

Version 1.6.4:

- BUGFIX: Invisible box in the top left corner of the robotic simulator playground has been removed
- BUGFIX: Speed of the mbrobots in the simulator has been adjusted to match real life ones more accurately
- LOGGING: Log error messages if tag is specidied

Version 1.6.3:

- HOTFIX: Show error tooltip inside try/catch — silently skip when no editor in layout. (or iframe integration)

Version 1.6.2:

- HOTFIX: fix freezing GUI when is used with following syntax repeat(4) :
- HOTFIX: Do not raise Error when program is cancelled

Version 1.6.1

- HOTFIX: Python execution does not hang anymore when turtle function are called with None
- HOTFIX: Python execution does not hang anymore when callback is called with function

Version 1.6.0

- Add screensize() to turtle library
- Add setup() to turtle library
- Add X11Color class to gpanel library
- Add drawPanelGrid() to gpanel library
- Add GPanel Class to gpanel library
- BUGFIX: drawgrid works with 2 args now
- Add Pillow show()
- Add Button to download matplotlib images
- BUGFIX: Playground doesn't get crushed anymore when moving microbit simulator
- BUGFIX: Turtle distance() accepts another turtle instance as argument now
- BUGFIX: Bugreport doesn't get sent when pressing enter
- BUGFIX: Color parameter has been added to turtle dot()
- Performance: Speedup handler (e.g. turtle) performance by makeing tabs only shallowreactive
- Layout stored in sessionstorage

Version 1.5.2

- BUGFIX: glowlights for the mbrobot_plusV3 works now in the simulator
- BUGFIX: Pygame asyncification error
- BUGFIX: gPanel, add labels to axes in drawgrid, fix getRandomX11Color
- BUGFIX: Made GameGrid.delay a non static method due to asyncification issues for static methods
- GPanel / GTurtle: added missing isDisposed and dispose function

Version 1.5.1

- BUGFIX: Share button does not replace repeat loop with for/while loop

Version 1.5.0

- Render Matplotlib in separate tab (was rendered in the turtle tab before)
- GameGrid: sound support added
- GameGrid: added pixel collision detection
- Send turtle screenshot to parent window if emmbedded in iframe
- BUGFIX: Robotics Simulation, different line sizes supported
- BUGFIX: Some sensors in Robotics Simulation were not working correctly

Version 1.4.2

- BUGFIX: gamegrid.delay() no longer causes programs to hang on Firefox

Version 1.4.1

- Improved cacheing

Version 1.4.0

- Turtle library switched to pixijs v8
- setTitle function added to turtle library
- Added onrelease() and sleep() method
- Updated Pyodide to version 0.29.0
- Added sound support for GameGrid and Pygame
- Update PixiJS to version 8
- Added Support for Maqueen Plus V3 in the Robotics Simulator
- Auto install missing libraries via micropip
- BUGFIX: abs() works with coordinates
- BUGFIX: pensize() returns current pen width when no arguments are passed
- BUGFIX: .screen functions no longer cause syntax errors
- BUGFIX: clearstamps() deletes all stamps when no arguments are passed
- BUGFIX: speed() works now and returns current speed when no arguments are passed
- BUGFIX: teleport() works with only x or y argument
- BUGFIX: color() returns pencolor and fillcolor when no arguments are passed
- BUGFIX: bgcolor() returns backgroundcolor when no arguments are passed
- BUGFIX: delay() correctly delays the time interval between each canvas update

Version 1.3.1

- BUGFIX: Memory leak in TurtlePixiHandler cleanUp

Version 1.3.0

- IoT Robotics 🛜
  - Oxocard (beta)
- Bluetooth Robotics
  - RootRobot ᛒ (beta)
- JythonMusic 🎵 (beta)
- Canvas Tabs (Multiple libraries with visual output can be used at once)
- Added quit Event to Pygame closing tab
- SQLite Visualisation, Database1 module.
- Deploy 2 Versions WebTigerPython / WebEduPy instead of a flag
- GameGrid (beta)
- Improvements to pygame

  - closable tab with quit event
  - set title of window

- BUGFIX: Don't highlight 'print' statements
- BUGFIX: Show error messages when code config is corrupted
- BUGFIX: gpanel animations don't flicker anymore

Version 1.2.0

- Additional Turtle Icons
- Show only relative path to working dir in error messages
- Parse robotics output, show tooltips for robotics error messages

Version 1.1.0

- User data logging ⌨️
- Consent form and error report ☠️
- Slovak Localisation 🇸🇮

Version 1.0.0

Features:

- Turtle 🐢
  - Python Turtle / gturtle
- GPanel 🎨
- Pygame (limited support) 🎮
- Debugger 🐛
  - Visualiation
  - Step by Step
  - Breakpoints
- Robotics 🤖
  - micro:bit
  - calliope
- Robotics Simulator
  - simulation of calliope 3 / micro:bit 2
  - callibot / callimk / maqueen / maqueen_plusV2 🚗
- Repeat loop 🔁
- Additional list accessors (first / last)
- Integrated Documentation 📄
  - Searchable documentation
  - ctrl + hover tooltips
  - ctrl + click jumps to function in documentation
  - Drag and drop
- Add custom libraries
- Localisation
  - English 🇬🇧
  - German 🇩🇪
  - French 🇫🇷
  - Spanish 🇪🇸
  - Italian 🇮🇹
  - Russian 🇷🇺
