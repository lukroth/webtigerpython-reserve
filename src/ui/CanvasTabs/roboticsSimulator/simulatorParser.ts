//random generatet String to differntiate between actual prints and pin reads/writes
export const randomParseString: string = "4eIlmL<31A";

/**
 * decides the parser depending on imported libary
 * only supports: "mbrobot_plusV2", "mbrobot" and "callibot"
 * if librarie is not supported it returns the code unchanged
 * @param librarieName libarie name
 * @param code code to parse
 * @returns parsed code of librarie if supported else returns code unchanged
 */
export function parseMiniForSim(librarieName: string, code: string): string {
  if (librarieName.includes("mbrobot_plusV2")) {
    return parseForMcQueenPlusV2(code);
  } else if (librarieName.includes("mbrobot_plusV3")) {
    return parseForMcQueenPlusV3(code);
  } else if (librarieName.includes("mbrobot_plus")) {
    return parseForMcQueenPlus(code);
  } else if (librarieName.includes("mbrobot")) {
    return parseForMcQueenLite(code);
  } else if (librarieName.includes("mbminibit")) {
    return parseForMiniBit(code);
  } else if (librarieName.includes("callibot")) {
    return parseForCalliBot(code);
  } else if (librarieName.includes("callimk")) {
    return parseForCalliMk(code);
  } else {
    return code;
  }
}
/**
 * parses mbrobot library to be exexcuted by simulator, by replacing pin read/writes with print/input statements
 * also removes unneccessary try/catch statements to remove unwanted 'Please connect to Maqueen robot and switch it on.' Error
 * @param code code to parse
 * @returns parsed code
 */
export function parseForMcQueenLite(code: string): string {
  //Movement
  //setMotor
  code = code.replaceAll(
    /i2c\.write\((.*?)\,(.*?)\)/g,
    'print("' +
      randomParseString +
      'setMotor:" + (" ".join(str(b) for b in $2)))',
  );

  //Sensors
  //getDistance()
  code = code.replaceAll(
    "machine.time_pulse_us(pin2,1,50000)",
    'int(input("' + randomParseString + 'getDistance"))',
  );

  //IR sensors
  code = code.replaceAll(
    /irLeft=IRSensor\(pin13\)/g,
    'irLeft=IRSensor("irLeft")',
  );
  code = code.replaceAll(
    /irRight=IRSensor\(pin14\)/g,
    'irRight=IRSensor("irRight")',
  );
  code = code.replaceAll(
    /return (.*?).read_digital\(\)/g,
    'return int(input("' +
      randomParseString +
      ':"+str($1)+".IRread_digital()"))',
  );

  //Signaling

  //setLedLeft(state)
  code = code.replaceAll(
    /pin8\.write_digital\((.*?)\)/g,
    'print("' + randomParseString + 'setLedLeft:" + str($1))',
  );
  //setLedRight(state)
  code = code.replaceAll(
    /pin12\.write_digital\((.*?)\)/g,
    'print("' + randomParseString + 'setLedRight:" + str($1))',
  );
  //filRGB
  code = code.replaceAll(
    /_g10\[(.*?)\]=(.*?),(.*?),(.*?)e/g,
    'print("' +
      randomParseString +
      'setUnderGlowRGB:" + str($1) + ":" +str($2) + ":" +str($3) + ":" +str(blue)) ',
  );
  //clearRGB
  code = code.replaceAll(
    /_g10.clear\(\)/g,
    'print("' + randomParseString + 'clearUnderGlowRGB")',
  );

  // RobotContext
  code = code.replaceAll(
    /print\('(RobotContext\.|setBeamAreaColor|setProximityCircleColor|setMeshTriangleColor|eraseBeamArea)/g,
    "print('" + randomParseString + "$1",
  );

  //remove try/catch with Error
  code = code.replaceAll(/try:/g, "");
  code = code.replaceAll(/except:raise RuntimeError\(_g12\)/g, "");

  code += "\nresetSpeed()\n";

  return code;
}

export function parseForMiniBit(code: string): string {
  code = code.replaceAll(
    /pin\d+\.write_analog\((.*?)\);?/g,
    `print("${randomParseString}setMotor:" + " " + str(dirL) + " " + str(powerL) + " " + str(dirR) + " " + str(powerR));`,
  );

  code = code.replaceAll(
    "_f2(echo,1,_g9*_g10)",
    'int(input("' + randomParseString + 'getDistance")) / 2',
  );

  code = code.replaceAll(
    "_g2[pos]=red,green,blue",
    'print("' +
      randomParseString +
      'setUnderGlowRGB:" + str(pos) + ":" + str(red) + ":" + str(green) + ":" + str(blue)) ',
  );

  code = code.replaceAll(
    "_g2[i]=red,green,blue",
    'print("' +
      randomParseString +
      'setUnderGlowRGB:" + str(i) + ":" + str(red) + ":" + str(green) + ":" + str(blue)) ',
  );

  return code;
}

/**
 * parses mbrobot_plus library to be exexcuted by simulator, by replacing pin read/writes with print/input statements
 * also removes unneccessary try/catch statements to remove unwanted 'Please connect to Maqueen robot and switch it on.' Error
 * @param code code to parse
 * @returns parsed code
 */
export function parseForMcQueenPlus(code: string): string {
  //setLEDLeft
  code = code.replace(
    /(?<=def setLEDLeft\((.*?)\):).*/g,
    'print("' + randomParseString + 'setLEDLeft:" + str($1))',
  );
  //setLEDRight
  code = code.replace(
    /(?<=def setLEDRight\((.*?)\):).*/g,
    'print("' + randomParseString + 'setLEDRight:" + str($1))',
  );
  //setLED
  code = code.replace(
    /(?<=def setLED\((.*?),(.*?)=None\):).*/g,
    'print("' + randomParseString + 'setLED:" + str($1) + ":" + str($2 or $1))',
  );

  //ir_read_values
  code = code.replaceAll(
    /i2c\.write\(16,bytearray\(\[29\]\)\);A=i2c\.read\(16,1\);return~A\[0\]/g,
    "return 0",
  );

  code = code.replaceAll(
    /def left\(\):A=1\.825-\.0175\*_g1;w\(2,int\(_g1\*A\),1,int\(_g1\*A\)\)/g,
    "def left():w(2,_g1,1,_g1)",
  );
  code = code.replaceAll(
    /def right\(\):A=1\.825-\.0175\*_g1;w\(1,int\(_g1\*A\),2,int\(_g1\*A\)\)/g,
    "def right():w(1,_g1,2,_g1)",
  );

  //Movement
  code = code.replaceAll(
    /i2c\.write\(16,bytearray\(\[0,d1,d2,s1,s2\]\)\)/g,
    'print("' +
      randomParseString +
      'setMotor:0 " + str(d1-1) + " " + str(d2) + " " + str(s1-1) + " " + str(s2))',
  );
  //setMotor
  code = code.replaceAll(
    /i2c\.write\((.*?)\,(.*?)\)/g,
    'print("' +
      randomParseString +
      'setMotor:" + (" ".join(str(b) for b in $2)))',
  );

  //Sensors
  //getDistance()
  code = code.replaceAll(
    /machine\.time_pulse_us\(pin2,1,50000\)/g,
    'int(input("' + randomParseString + 'getDistance"))',
  );

  //IR.read_digital()
  code = code.replaceAll(
    /\(B&IR\.masks\[A\.index\]\)>>A\.index/g,
    ' int(input("' +
      randomParseString +
      'IRSensorDigital "+ str([4,4,3,1,0,0][A.index])))',
  );

  // RobotContext
  code = code.replaceAll(
    /print\('(RobotContext\.|setBeamAreaColor|setProximityCircleColor|setMeshTriangleColor|eraseBeamArea)/g,
    "print('" + randomParseString + "$1",
  );

  //remove try/catch with Error
  code = code.replace(/except:\s*print\(_\w+\)\s*while True:0/g, "");
  code = code.replaceAll(/except:print\(_\w+\)/g, "");
  code = code.replaceAll(/try:/g, "");
  return code;
}

/**
 * parses mbrobot_plusV2 library to be exexcuted by simulator, by replacing pin read/writes with print/input statements
 * also removes unneccessary try/catch statements to remove unwanted 'Please connect to Maqueen robot and switch it on.' Error
 * @param code code to parse
 * @returns parsed code
 */
export function parseForMcQueenPlusV2(code: string): string {
  code = code.replaceAll(
    /def _f3\(speed,offset\):return min\(_g\d+\[speed\]\+offset,255\)/g,
    "def _f3(speed,offset):return min(int(speed*2.55)+offset,255)",
  );

  //Movement
  //setMotor
  code = code.replaceAll(
    /i2c\.write\(16\,(_g4)\)/g,
    'print("' +
      randomParseString +
      'setMotor:" + (" ".join(str(b) for b in $1)))',
  );

  //Sensors
  //getDistance()
  code = code.replaceAll(
    /machine\.time_pulse_us\(pin14,1,50000\)/g,
    'int(input("' + randomParseString + 'getDistance"))',
  );

  //IR.readDigital()
  code = code.replaceAll(
    /\(B&2\*\*(.*?)\)>>A\._index/g,
    ' int(input("' + randomParseString + 'IRSensorDigital "+ str($1)))',
  );
  //IR.readAnalog()
  code = code.replaceAll(
    /B\[1\+(.*?)\*2\]/g,
    'int(input("' + randomParseString + 'IRSensorAnalog "+ str($1)))',
  );

  //Signaling
  //setLED()
  code = code.replaceAll(
    /i2c\.write\(16\,_g11\)/g,
    'print("' +
      randomParseString +
      'setAllLED:" + (":".join(str(b) for b in _g11)))',
  );
  //fillRGB
  code = code.replaceAll(
    /_g\d+\[(.*?)\]=(.*?),(.*?),(.*?)(?=[;\n])/g,
    'print("' +
      randomParseString +
      'setUnderGlowRGB:" + str($1) + ":" + str($2) + ":" + str($3) + ":" + str($4)) ',
  );

  //clearRGB
  code = code.replaceAll(
    /_g\d+.clear\(\)/g,
    'print("' + randomParseString + 'clearUnderGlowRGB")',
  );

  // RobotContext
  code = code.replaceAll(
    /print\('(RobotContext\.|setBeamAreaColor|setProximityCircleColor|setMeshTriangleColor|eraseBeamArea)/g,
    "print('" + randomParseString + "$1",
  );

  //remove try/catch with Error
  code = code.replaceAll(/try:/g, "");
  code = code.replaceAll(/except:raise RuntimeError\(_g14\)/g, "");

  return code;
}

/**
 * parses mbrobot_plusV3 library to be exexcuted by simulator, by replacing pin read/writes with print/input statements
 * also removes unneccessary try/catch statements to remove unwanted 'Please connect to Maqueen robot and switch it on.' Error
 * @param code code to parse
 * @returns parsed code
 */
export function parseForMcQueenPlusV3(code: string): string {
  code = code.replaceAll(/int\(round\(2\.4\*A\+14\)\)/g, "int(round(2.55*A))");

  // Motor writes
  code = code.replaceAll(
    /i2c\.write\(\s*16\s*,\s*(\w+)\s*\)/g,
    `print("` +
      randomParseString +
      `setMotor:" + (" ".join(str(b) for b in $1)))`,
  );

  // Lidar Sensor
  code = code.replaceAll(
    /_f\d+\((.*?)\);(.*?),(.*?)=_f\d+\((.*?)\)/g,
    `$2=True;$3=input("` +
      randomParseString +
      `getLidarData:" + str([$1]) + ":" + str($4));$3=bytearray([int(x) for x in $3.split(",")])`,
  );

  // IR sensors
  code = code.replaceAll(
    /\(B&2\*\*(.*?)\)>>A\.index/g,
    ` int(input("` + randomParseString + `IRSensorDigital " + str($1)))`,
  );
  code = code.replaceAll(
    /B\[1\+2\*A\.index\]/g,
    `int(input("` + randomParseString + `IRSensorAnalog_low " + str(A.index)))`,
  );
  code = code.replaceAll(
    /B\[2\+2\*A\.index\]/g,
    `int(input("` +
      randomParseString +
      `IRSensorAnalog_high " + str(A.index)))`,
  );

  // NeoPixel / underglow
  //filRGB
  code = code.replaceAll(
    /_g\d+\.fill\(\((.*?),(.*?),(.*?)\)\)/g,
    'print("' +
      randomParseString +
      'setUnderGlowRGB:" + str(-1) + ":" + str($1) + ":" + str($2) + ":" + str($3)) ',
  );

  //posRGB
  code = code.replaceAll(
    /_g\d+\[(.*?)\]=(.*?),(.*?),(.*?)(?=[;\n])/g,
    'print("' +
      randomParseString +
      'setUnderGlowRGB:" + str($1) + ":" + str($2) + ":" + str($3) + ":" + str($4)) ',
  );

  //clearRGB
  code = code.replaceAll(
    /_g\d+.clear\(\)/g,
    'print("' + randomParseString + 'clearUnderGlowRGB")',
  );
  // setLEDLeft
  code = code.replace(
    /(?<=def setLEDLeft\((.*)\):).*/g,
    'print("' + randomParseString + 'setLEDLeft:" + str($1))',
  );
  // setLEDRight
  code = code.replace(
    /(?<=def setLEDRight\((.*)\):).*/g,
    'print("' + randomParseString + 'setLEDRight:" + str($1))',
  );
  // setLEDs
  code = code.replace(
    /(?<=def setLEDs\((.*),(.*)\):).*/g,
    'print("' + randomParseString + 'setLEDs:" + str($1) + ":" + str($2))',
  );
  // setLED
  code = code.replace(
    /(?<=def setLED\((.*),(.*)=None\):).*/g,
    'print("' +
      randomParseString +
      'setLEDLeft:" + str($1)) ; ' +
      'print("' +
      randomParseString +
      'setLEDRight:" + str($2 if $2 is not None else $1))',
  );

  // RobotContext
  code = code.replaceAll(
    /print\('(RobotContext\.|setBeamAreaColor|setProximityCircleColor|setMeshTriangleColor|eraseBeamArea)/g,
    "print('" + randomParseString + "$1",
  );

  // remove try/except runtimeerror
  code = code.replace(
    /try:\s*([\s\S]*?)\n\s*except:raise RuntimeError\(_g\d+\)/g,
    "$1",
  );

  code += "\nresetSpeed()\n";

  return code;
}

/**
 * parses callibot library to be exexcuted by simulator, by replacing pin read/writes with print/input statements
 * also removes unneccessary try/catch statements to remove unwanted 'Please switch on Robot!' Error
 * @param code code to parse
 * @returns parsed code
 */
export function parseForCalliBot(code: string): string {
  //Movement
  //setMotor()
  code = code.replaceAll(
    /i2c\.write\(32\,bytearray\(\[0\,d1\,s1\]\)\)\;i2c\.write\(32\,bytearray\(\[2\,d2\,s2\]\)\)/g,
    'print("' +
      randomParseString +
      'setMotor: " + str(d1) + " " + str(s1)+" " + str(d2) + " "+ str(s2))',
  );
  //Sensors
  //getDistance()
  code = code.replaceAll(
    /\(256\*A\[1\]\+A\[2\]\)\/10/g,
    'int(input("' + randomParseString + 'getCalliDistance"))',
  );
  //ifRedLeft
  code = code.replaceAll(
    /A\[0\]==130 or A\[0\]==131:return 1/g,
    '(True): return int(input("' +
      randomParseString +
      'IRread_digital()irLeft"))',
  );
  code = code.replaceAll(
    /A\[0\]==129 or A\[0\]==131:return 1/g,
    '(True): return int(input("' +
      randomParseString +
      'IRread_digital()irRight"))',
  );

  //Touch Sensor
  //front
  code = code.replaceAll(
    /A\[0\]==140 or A\[0\]==143\:return 1/g,
    'True:return (int(input("' + randomParseString + 'tsValue()front")))',
  );
  //left
  code = code.replaceAll(
    /A\[0\]==136 or A\[0\]==139\:return 1/g,
    'True:return (int(input("' + randomParseString + 'tsValue()left")))',
  );
  //right
  code = code.replaceAll(
    /A\[0\]==132 or A\[0\]==135\:return 1/g,
    'True:return (int(input("' + randomParseString + 'tsValue()right")))',
  );

  //Signaling
  //setLED
  code = code.replaceAll(
    /i2c\.write\(33\,bytearray\(\[0\,(.*?)\]\)\)/g,
    'print("' + randomParseString + 'setLEDcalli: " + str($1))',
  );
  //remove try/catch with Error
  //this removal for the callibot library is very important as ohterwise a catched Error caused by stopping the simulation
  //can cause an infinte loop in the calliope mini 3 simulator and thus it can not be stop anymore.
  code = code.replaceAll(/try:/g, "");
  code = code.replaceAll(/except:/g, "");
  code = code.replaceAll(/print\(_A\)/g, "");
  code = code.replaceAll(/while _B:0/g, "");
  return code;
}

export function parseForCalliMk(code: string): string {
  //Movement
  //setMotor()
  code = code.replaceAll(
    /i2c\.write\(16\,bytearray\(\[0\,d1\,s1\]\)\)\;i2c\.write\(16\,bytearray\(\[2\,d2\,s2\]\)\)/g,
    'print("' +
      randomParseString +
      'setMotor: " + str(d1) + " " + str(s1)+" " + str(d2) + " "+ str(s2))',
  );
  //Sensors
  //getDistance()
  code = code.replaceAll(
    /A\[0\]<<8\|A\[1\]/g,
    'int(input("' + randomParseString + 'getCalliDistance"))',
  );
  //ifRedLeft
  code = code.replaceAll(
    /return 0 if A\&1!=0 else 1/g,
    'return int(input("' + randomParseString + 'IRread_digital()irLeft"))',
  );
  code = code.replaceAll(
    /return 0 if A\&2!=0 else 1/g,
    'return int(input("' + randomParseString + 'IRread_digital()irRight"))',
  );

  //Signaling
  //setLED
  code = code.replaceAll(
    /i2c.write\(16,A\)/g,
    'print("' +
      randomParseString +
      'setLEDcalli: " + str((2 if right_left else 1) if on_off else 0))',
  );
  //remove try/catch with Error
  //this removal for the callibot library is very important as ohterwise a catched Error caused by stopping the simulation
  //can cause an infinte loop in the calliope mini 3 simulator and thus it can not be stop anymore.
  code = code.replaceAll(/try:/g, "");
  code = code.replaceAll(/except:/g, "");
  code = code.replaceAll(/print\(_A\)/g, "");
  code = code.replaceAll(/while _B:0/g, "");
  return code;
}
