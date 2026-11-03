import { alertStore } from "@/ui/Alerts/alertStore";
import saveAs from "file-saver";
import LZString from "lz-string";
import Phaser from "phaser";
import { defineStore } from "pinia";
import { ref } from "vue";
import StartGame from "../phaserGameConfig";
import { RoboticsSceneInterface } from "./RoboticsSceneInterface";
/**
 * stores state of environement editor in session storage
 * also includes functions to save and load evironements from and to JSON files
 */
export const simulatorLevelStore = defineStore("simulatorLevelStore", () => {
  const game = ref<Phaser.Game | null>(null);

  const playgroundSize = ref({ width: 1000, height: 1000 });
  function getPlaygroundSize() {
    return playgroundSize.value;
  }
  function setPlaygroundSize(width: number, height: number) {
    playgroundSize.value = { width, height };
    updatePlaygroundSizeStorage();
    reloadGame();
  }

  function updatePlaygroundSizeStorage() {
    sessionStorage.setItem(
      "playgroundSize",
      JSON.stringify(playgroundSize.value),
    );
  }

  function reloadGame() {
    if (game.value) {
      game.value.destroy(true);
      game.value = null;
    }
    if (document.getElementById("game-container")) {
      game.value = StartGame("game-container");
    }
  }

  function deleteLocalPlayground() {
    sessionStorage.removeItem("drawnObjects");
    sessionStorage.removeItem("wallObjects");
    sessionStorage.removeItem("blockObjects");
  }

  /**
   * ref saving startBox location and rotation
   */
  const startBoxObject = ref({ x: -1, y: -1, r: 0 });
  function getStartBox() {
    return startBoxObject.value;
  }
  /**
   * set start box location and rotation
   * @param x coordinate
   * @param y coordinate
   * @param r rotation
   */
  function setStartBox(x: number, y: number, r: number) {
    startBoxObject.value = { x: x, y: y, r: r };
    updateStartBoxStorage();
  }

  /**
   * updates session storage of startBox
   */
  function updateStartBoxStorage() {
    sessionStorage.setItem(
      "startBoxObject",
      JSON.stringify(startBoxObject.value),
    );
  }

  //To save space in the file the 3 pen sizes are in 3 different Arrays

  /**
   * ref saving drawn objects location
   */
  const drawnObjects = ref(new Array<Phaser.Types.Math.Vector2Like>());
  /**
   * @returns Array of coordinates of drawnObjcets as Phaser.Types.Math.Vector2Like
   */
  function getDrawnObjects() {
    return drawnObjects.value;
  }
  /**
   * adds drawn object to storage
   * @param cords coordinates of drawn object
   */
  function addDrawnObject(cords: Phaser.Types.Math.Vector2Like) {
    drawnObjects.value.push(cords);
    updateDrawnSessionStorage();
  }
  /**
   * function used to delete drawn object
   * @param index  of element to delete in drawnObjects Array
   */
  function removeDrawnObject(index: number) {
    drawnObjects.value.splice(index, 1);
    updateDrawnSessionStorage();
  }
  /**
   * updates  session storage of drawn objects location
   */
  function updateDrawnSessionStorage() {
    sessionStorage.setItem("drawnObjects", JSON.stringify(drawnObjects.value));
  }

  /**
   * ref saving small drawn objects location
   */
  const smallDrawnObjects = ref(new Array<Phaser.Types.Math.Vector2Like>());
  /**
   * @returns Array of coordinates of small drawnObjcets as Phaser.Types.Math.Vector2Like
   */
  function getSmallDrwanObjects() {
    return smallDrawnObjects.value;
  }
  /**
   * adds small drawn object to storage
   * @param cords coordinates of drawn object
   */
  function addSmallDrawnObject(cords: Phaser.Types.Math.Vector2Like) {
    smallDrawnObjects.value.push(cords);
    updateSmallDrawnSessionStorage();
  }
  /**
   * function used to delete small drawn object
   * @param index  of element to delete in drawnObjects Array
   */
  function removeSmallDrawnObject(index: number) {
    smallDrawnObjects.value.splice(index, 1);
    updateSmallDrawnSessionStorage();
  }
  /**
   * updates  session storage of small drawn objects location
   */
  function updateSmallDrawnSessionStorage() {
    sessionStorage.setItem(
      "smallDrawnObjects",
      JSON.stringify(smallDrawnObjects.value),
    );
  }

  /**
   * ref saving big drawn objects location
   */
  const bigDrawnObjects = ref(new Array<Phaser.Types.Math.Vector2Like>());
  /**
   * @returns Array of coordinates of big drawnObjcets as Phaser.Types.Math.Vector2Like
   */
  function getBigDrwanObjects() {
    return bigDrawnObjects.value;
  }
  /**
   * adds big drawn object to storage
   * @param cords coordinates of drawn object
   */
  function addBigDrawnObject(cords: Phaser.Types.Math.Vector2Like) {
    bigDrawnObjects.value.push(cords);
    updateBigDrawnSessionStorage();
  }
  /**
   * function used to delete big drawn object
   * @param index  of element to delete in drawnObjects Array
   */
  function removeBigDrawnObject(index: number) {
    bigDrawnObjects.value.splice(index, 1);
    updateBigDrawnSessionStorage();
  }
  /**
   * updates  session storage of big drawn objects location
   */
  function updateBigDrawnSessionStorage() {
    sessionStorage.setItem(
      "bigDrawnObjects",
      JSON.stringify(bigDrawnObjects.value),
    );
  }
  /**
   * ref saving wall objcet location, rotation and lenght
   */
  const wallObjects = ref(
    new Array<{ x: number; y: number; l: number; a: number }>(),
  );
  /**
   * @returns wall objects as Array of { x: number; y: number; l: number; a: number } where x,y coordinates, l length, and a angle as number form 0 to 7 where angle = a*PI/4
   */
  function getWallObjects() {
    return wallObjects.value;
  }
  /**
   * add wall object to store
   * @param cords { x: number; y: number; l: number; a: number }  where x,y coordinates, l length, and a angle as number form 0 to 7 where angle = a*PI/4
   */
  function addWallObject(cords: {
    x: number;
    y: number;
    l: number;
    a: number;
  }) {
    wallObjects.value.push(cords);
    updateWallSessionStorage();
  }
  /**
   * function used to delete wall object
   * @param index  of wall to delete in wall Array
   */
  function removeWallObject(index: number) {
    wallObjects.value.splice(index, 1);
    updateWallSessionStorage();
  }
  /**
   * update position and or rotation of wall object at index in store Array
   * @param i index
   * @param newx coordinate
   * @param newy coordinate
   * @param newr new rotation as number form 0 to 7 where rotation = newr*PI/4
   */
  function upadateWall(i: number, newx: number, newy: number, newr: number) {
    wallObjects.value[i] = {
      ...wallObjects.value[i],
      x: newx,
      y: newy,
      a: newr,
    };
    updateWallSessionStorage();
  }
  /**
   * update session storage of wall objects
   */
  function updateWallSessionStorage() {
    sessionStorage.setItem("wallObjects", JSON.stringify(wallObjects.value));
  }

  /**
   * ref to Array of all block obejects stored as { x: number; y: number; s: boolean; r: number } where x,y: coordinates, s: moaveble(false) or not(true), r: rotation as number form 0 to 7 where rotation = newr*PI/4
   */
  const blockObjects = ref(
    new Array<{ x: number; y: number; s: boolean; r: number }>(),
  );

  /**
   * @returns block objects as Array of { x: number; y: number; s: boolean; r: number } where x,y: coordinates, s: moaveble(false) or not(true), r: rotation as number form 0 to 7 where rotation = newr*PI/4
   */
  function getBlockObjects() {
    return blockObjects.value;
  }
  /**
   * adds block object to storage
   * @param cords { x: number; y: number; s: boolean; r: number } where x,y: coordinates, s: moaveble(false) or not(true), r: rotation as number form 0 to 7 where rotation = newr*PI/4
   */
  function addBlockObject(cords: {
    x: number;
    y: number;
    s: boolean;
    r: number;
  }) {
    blockObjects.value.push(cords);
    updatBlockSessionStorage();
  }
  /**
   * function used to delete block object
   * @param index  of block to delete in block Array
   */
  function removeBlockObject(index: number) {
    blockObjects.value.splice(index, 1);
    updatBlockSessionStorage();
  }
  /**
   * update position and or rotation of block object at index in store Array
   * @param i index
   * @param newx coordinate
   * @param newy coordinate
   * @param newr new rotation as number form 0 to 7 where rotation = newr*PI/4
   */
  function upadateBlock(i: number, newx: number, newy: number, newr: number) {
    blockObjects.value[i] = {
      ...blockObjects.value[i],
      x: newx,
      y: newy,
      r: newr,
    };
    updatBlockSessionStorage();
  }
  /**
   * updates session storage of block objects array
   */
  function updatBlockSessionStorage() {
    sessionStorage.setItem("blockObjects", JSON.stringify(blockObjects.value));
  }

  //generall functions

  /**
   * remove all objects (does not affect startbox)
   */
  function clearAll() {
    drawnObjects.value = new Array<Phaser.Types.Math.Vector2Like>();
    smallDrawnObjects.value = new Array<Phaser.Types.Math.Vector2Like>();
    bigDrawnObjects.value = new Array<Phaser.Types.Math.Vector2Like>();
    wallObjects.value = new Array<{
      x: number;
      y: number;
      l: number;
      a: number;
    }>();
    blockObjects.value = new Array<{
      x: number;
      y: number;
      s: boolean;
      r: number;
    }>();

    updateSmallDrawnSessionStorage();
    updateBigDrawnSessionStorage();
    updateDrawnSessionStorage();
    updateWallSessionStorage();
    updatBlockSessionStorage();
  }
  if (sessionStorage.getItem("playgroundSize")) {
    playgroundSize.value = JSON.parse(
      sessionStorage.getItem("playgroundSize") as string,
    );
  }
  if (sessionStorage.getItem("startBoxObject")) {
    startBoxObject.value = JSON.parse(
      sessionStorage.getItem("startBoxObject") as string,
    );
  }
  if (sessionStorage.getItem("drawnObjects")) {
    drawnObjects.value = JSON.parse(
      sessionStorage.getItem("drawnObjects") as string,
    );
  }
  if (sessionStorage.getItem("smallDrawnObjects")) {
    smallDrawnObjects.value = JSON.parse(
      sessionStorage.getItem("smallDrawnObjects") as string,
    );
  }
  if (sessionStorage.getItem("bigDrawnObjects")) {
    bigDrawnObjects.value = JSON.parse(
      sessionStorage.getItem("bigDrawnObjects") as string,
    );
  }
  if (sessionStorage.getItem("wallObjects")) {
    wallObjects.value = JSON.parse(
      sessionStorage.getItem("wallObjects") as string,
    );
  }
  if (sessionStorage.getItem("blockObjects")) {
    blockObjects.value = JSON.parse(
      sessionStorage.getItem("blockObjects") as string,
    );
  }

  //load and save from/to .json file

  /**
   * saves current environement to JSON file in the dowloads folder
   * @param filename name of the file
   */
  function saveToJson(filename: string) {
    saveJsonToFile(
      {
        StartBox: getStartBox(),
        Drawnobjects: getDrawnObjects(),
        smallDrawnobjects: getSmallDrwanObjects(),
        bigDrawnobjects: getBigDrwanObjects(),
        Blockobjects: getBlockObjects(),
        Wallobjects: getWallObjects(),
        playgroundSize: getPlaygroundSize(),
      },
      filename,
    );
  }

  function playgroundToURL() {
    const playground: any = {};
    const data = {
      StartBox: getStartBox(),
      Drawnobjects: getDrawnObjects(),
      smallDrawnobjects: getSmallDrwanObjects(),
      bigDrawnobjects: getBigDrwanObjects(),
      Blockobjects: getBlockObjects(),
      Wallobjects: getWallObjects(),
      playgroundSize: getPlaygroundSize(),
    };
    for (const [key, value] of Object.entries(data)) {
      if (Array.isArray(value) && value.length > 0) {
        const elementArray = [];
        for (const object of value) {
          const objectArray = [];
          for (const [key, value] of Object.entries(object)) {
            objectArray.push(value);
          }
          elementArray.push(objectArray);
        }
        playground[key] = elementArray;
      } else if (!Array.isArray(value)) {
        if (typeof value === "object") {
          const objectInArray = [];
          for (const [key, val] of Object.entries(value)) {
            objectInArray.push(val);
          }
          playground[key] = objectInArray;
        } else {
          playground[key] = value;
        }
      }
    }
    const encodedPlayground = LZString.compressToEncodedURIComponent(
      JSON.stringify(playground),
    );
    return encodedPlayground;
  }
  /**
   * saves data provided data intp JSON file in the dowloads folder
   * @param data data to be saved
   * @param filename name of the file
   */
  function saveJsonToFile(data: any, filename: string) {
    const jsonData = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonData], { type: "application/json" });

    if (filename.endsWith(".json")) {
      saveAs(blob, filename);
    } else {
      saveAs(blob, filename + ".json");
    }
  }

  //load from .json file

  /**
   * opens a dialoge to select a .json file to load as a level
   * @param scene to be loaded in
   */
  function loadFromJson(scene: RoboticsSceneInterface) {
    let input: HTMLInputElement = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = (_this) => {
      if (input.files) {
        let file = Array.from(input.files)[0];
        if (file.name.endsWith(".json")) {
          var fileReader = new FileReader();
          fileReader.readAsText(file, "UTF-8");
          fileReader.onload = function () {
            if (typeof fileReader.result == "string") {
              updateData(JSON.parse(this.result as string));
              scene.reload();
            }
          };
        } else {
          alertStore().showAlert("error", "UI-error.file-type-error");
        }
      } else {
        alertStore().showAlert("error", "UI-error.file-upload-failed");
      }
    };
    input.click();
    input.remove();
  }

  /**
   * upadtes evironement based on the data provided as a string
   * if data causes an error restes the environement to default
   * @param scene to be loaded in
   * @param newData evironement data
   */
  function updateData(newData: any) {
    try {
      deleteLocalPlayground();
      if (newData.StartBox != undefined) {
        startBoxObject.value = newData.StartBox;
        updateStartBoxStorage();
      }
      if (newData.Drawnobjects != undefined) {
        drawnObjects.value = newData.Drawnobjects;
        updateDrawnSessionStorage();
      }
      if (newData.smallDrawnobjects != undefined) {
        smallDrawnObjects.value = newData.smallDrawnobjects;
        updateSmallDrawnSessionStorage();
      }
      if (newData.bigDrawnobjects != undefined) {
        bigDrawnObjects.value = newData.bigDrawnobjects;
        updateBigDrawnSessionStorage();
      }
      if (newData.Wallobjects != undefined) {
        wallObjects.value = newData.Wallobjects;
        updateWallSessionStorage();
      }
      if (newData.Blockobjects != undefined) {
        blockObjects.value = newData.Blockobjects;
        updatBlockSessionStorage();
      }
      if (newData.playgroundSize != undefined) {
        setPlaygroundSize(
          newData.playgroundSize.width,
          newData.playgroundSize.height,
        );
        updatePlaygroundSizeStorage();
      }
    } catch (error) {
      //if invalid .json file load default evironement
      startBoxObject.value = { x: -1, y: -1, r: 0 };
      playgroundSize.value = { height: 1000, width: 1000 };
      drawnObjects.value = new Array<{ x: number; y: number }>();
      smallDrawnObjects.value = new Array<{ x: number; y: number }>();
      bigDrawnObjects.value = new Array<{ x: number; y: number }>();
      wallObjects.value = new Array<{
        x: number;
        y: number;
        l: number;
        a: number;
      }>();
      blockObjects.value = new Array<{
        x: number;
        y: number;
        s: boolean;
        r: number;
      }>();
      updateStartBoxStorage();
      updateDrawnSessionStorage();
      updateSmallDrawnSessionStorage();
      updateBigDrawnSessionStorage();
      updateWallSessionStorage();
      updatBlockSessionStorage();
    }
  }

  /**
   * true if a playground was loaded from the URL
   */
  const playgroundFromURL = ref(false);

  function URLToPlayground(playground: any) {
    playgroundFromURL.value = true;
    const result: Record<string, any[]> = {};
    if (playground.Drawnobjects) {
      result.Drawnobjects = playground.Drawnobjects.map((object: any) => ({
        x: object[0],
        y: object[1],
      }));
    }
    if (playground.smallDrawnobjects) {
      result.smallDrawnobjects = playground.smallDrawnobjects.map(
        (object: any) => ({
          x: object[0],
          y: object[1],
        }),
      );
    }
    if (playground.bigDrawnobjects) {
      result.bigDrawnobjects = playground.bigDrawnobjects.map(
        (object: any) => ({
          x: object[0],
          y: object[1],
        }),
      );
    }
    if (playground.Wallobjects) {
      result.Wallobjects = playground.Wallobjects.map((object: any) => ({
        x: object[0],
        y: object[1],
        l: object[2],
        a: object[3],
      }));
    }
    if (playground.Blockobjects) {
      result.Blockobjects = playground.Blockobjects.map((object: any) => ({
        x: object[0],
        y: object[1],
        s: object[2],
        r: object[3],
      }));
    }
    if (playground.StartBox) {
      const [x, y, r] = playground.StartBox as [number, number, number];
      // @ts-ignore
      result.StartBox = { x, y, r };
    }
    if (playground.playgroundSize) {
      const [width, height] = playground.playgroundSize as [number, number];
      // @ts-ignore
      result.playgroundSize = { width, height };
    }
    updateData(result);
  }

  return {
    getStartBox,
    setStartBox,
    getDrawnObjects: getDrawnObjects,
    addDrawnObject,
    removeDrawnObject,
    getSmallDrawnObjects: getSmallDrwanObjects,
    addSmallDrawnObject,
    removeSmallDrawnObject,
    getBigDrawnObjects: getBigDrwanObjects,
    addBigDrawnObject,
    removeBigDrawnObject,
    getWallObjects,
    addWallObject,
    removeWallObject,
    upadateWall,
    getBlockObjects,
    addBlockObject,
    removeBlockObject,
    upadateBlock,
    saveToJson,
    loadFromJson,
    clearAll,
    game,
    playgroundSize,
    playgroundToURL,
    updateData,
    setPlaygroundSize,
    URLToPlayground,
    playgroundFromURL,
  };
});
