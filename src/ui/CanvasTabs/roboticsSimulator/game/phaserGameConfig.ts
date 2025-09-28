import { AUTO, Game } from "phaser";
import { Boot } from "./scenes/Boot";
import { EditorScene } from "./scenes/EditorScene";
import { Preloader } from "./scenes/Preloader";

import PhaserRaycaster from "phaser-raycaster";

//Phaser game config
const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  //with pixelArt:true sprite looks better when bigger(does not get blurry), but movents become uglier
  pixelArt: false,

  scale: {
    // Fit to window
    mode: Phaser.Scale.RESIZE,
    // Center vertically and horizontally
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "matter",
    matter: {
      gravity: { x: 0, y: 0 },
      setBounds: {
        x: 0,
        y: 0,
        thickness: 64,
        left: true,
        right: true,
        top: true,
        bottom: true,
      },
      //set debug:true to see outlines of bodies and applied forces
      debug: false,
    },
  },
  parent: "game-container",
  transparent: true,

  //all scenes to be used must be added here
  scene: [Boot, Preloader, EditorScene],

  //raycaster plugin for getDistance()
  plugins: {
    scene: [
      {
        key: "PhaserRaycaster",
        plugin: PhaserRaycaster,
        mapping: "raycasterPlugin",
      },
    ],
  },
};

const StartGame = (parent: string) => {
  return new Game({ ...config, parent });
};

export default StartGame;
