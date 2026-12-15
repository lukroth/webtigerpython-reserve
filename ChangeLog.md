Version 1.9.2

- HOTFIX: The micro:bit and Calliope simulators no longer go blank with a 504 after the simulator host changes its IP addresses
- HOTFIX: Messages without a kind no longer log "Cannot read properties of undefined (reading 'includes')" in the console

Version 1.9.1

- HOTFIX: Packages are installed on demand, GPanel runs and the debugger works again when the app is embedded in an iframe
- HOTFIX: The publish job no longer commits the Electron installers to the mirror
- HOTFIX: Old share links (#?code=...) open the shared program again instead of a garbled or empty one
- HOTFIX: A program can be run again after an error raised inside a library like Pillow, instead of failing with "Python Execution Failed" in WebEduPy
- HOTFIX: With load_python=false, pressing run waits until Python is fully loaded and then runs the program, instead of failing with "Python not loaded yet"
- HOTFIX: In Firefox, connecting the shared file system no longer hangs forever now and then, which left the program unable to run until the page was reloaded

Version 1.9.0

- Add experimental ESP32 (MicroPython) device support, only shown after calling experimental() in the browser console
- BUGFIX: Sprites from the bundled sprite folder, like sprites/pony_1.gif, were not found by GameGrid
- Add toWindowX(), toWindowY(), toWindowWidth(), toWindowHeight() to GPanel to convert pixels to user coordinates
- Add toUserX(), toUserY(), toUserWidth(), toUserHeight() to GPanel to convert user coordinates to pixels
- CHANGE: Images in a GPanel without a given size are now drawn at the TigerJython size, as the default GPanel window is 600 pixels wide
- CHANGE: The app can be embedded in the Safe Exam Browser on iPad, as the server now sends Cross-Origin-Resource-Policy: cross-origin
- BUGFIX: GameGrid could not find its system sounds (GGSound) or the bundled sounds given by path, like wav/ping.wav

Version 1.8.1

- HOTFIX: The spinner next to the disconnect button no longer spins forever for the micro:bit and Calliope
- HOTFIX: The repeat loop works again in the debugger
- HOTFIX: The Docker image builds again; the turtle renderer package no longer triggers a build during install

Version 1.8.0

- Add contributors section to the info page
- Rework licenses section in the info page
- Add setStartPosition() to the robotContext library for the robotic simulator
- Add setStartDirection() to the robotContext library for the robotic simulator
- Add enableTrace() to the robotContext library for the robotic simulator
- Add enableRotCenter() to the robotContext library for the robotic simulator
- Add useBackground() to the robotContext library for the robotic simulator
- Add useObstacle() to the robotContext library for the robotic simulator
- Add setBeamAreaColor() to the robotContext library for the robotic simulator
- Add setProximityCircleColor() to the robotContext library for the robotic simulator
- Add setMeshTriangleColor() to the robotContext library for the robotic simulator
- Add eraseBeamArea() to the robotContext library for the robotic simulator
- Add iframe control for the debugger'
- Add drums to JythonMusic
- BUGFIX: Cursor was invisible over the turtle canvas while turtle code was running
- CHANGE: Keyboard state tracking extracted into the keytrack npm package
- CHANGE: Turtle rendering was extracted into a standalone package (@tigerpython/turtle-renderer), installed from its own GitLab repo instead of living in this repo
- CHANGE: Adjusted speed of left()/right() for more realistic simulation of the robotic library
- Add xBot device support
- BUGFIX: makeTurtle() was changing the sprite when passing an color as argument
- Add file system support: a program can now consist of several files and folders, managed in the file tree of the sidebar, with upload, download, drag and drop and imports between files
- Add Git support: clone a repository into the workspace, then commit and push changes back
- Add OneDrive support: import and export the workspace
- Add run file selection: right click a file to pin it as the one the run button executes; with nothing pinned the file currently open is run
- CHANGE: Share links now carry the whole file system, including folders and binary files. Existing single file links keep working
- CHANGE: micro:bit and Calliope need a flat file system without images, and flash every file of the workspace. main.py is always the run file

Version 1.7.1

- HOTFIX: Show function arguments in debugger also when they are not used.

Version 1.7.0

- Add: clone() to turtle library
- BUGFIX: GPanel no longer gives a zero division error when rerunning while using the mousePressed function
- Add image() to gpanel library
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
