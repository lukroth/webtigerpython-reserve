import { Scene } from "phaser";

//import assests
import blueled from "/assets/roboticsSimulator/blueLed.png";
import calliBotBody from "/assets/roboticsSimulator/CalliBotBody.png";
import glowlight from "/assets/roboticsSimulator/glowlightFixed.png";
import greenToyBlock from "/assets/roboticsSimulator/greenToyBlock.png";
import infraredSensor from "/assets/roboticsSimulator/infraredSensor.png";
import ledBlue from "/assets/roboticsSimulator/ledBlue.png";
import ledCyan from "/assets/roboticsSimulator/ledCyan.png";
import ledGreen from "/assets/roboticsSimulator/ledGreen.png";
import ledPurple from "/assets/roboticsSimulator/ledPurple.png";
import ledRed from "/assets/roboticsSimulator/ledRed.png";
import ledWhite from "/assets/roboticsSimulator/ledWhite.png";
import ledYellow from "/assets/roboticsSimulator/ledYellow.png";
import mbrobotBody from "/assets/roboticsSimulator/mbrobotBody.png";
import mbrobotPlusBody from "/assets/roboticsSimulator/mbrobotPlusBody.png";
import mbrobotPlusV2Body from "/assets/roboticsSimulator/mbrobotPlusV2Body.png";
import mbrobotPlusV3Body from "/assets/roboticsSimulator/mbrobotPlusV3Body.png";
import startBox from "/assets/roboticsSimulator/StartBox.png";
import toyBlock from "/assets/roboticsSimulator/toyBlock.png";
import tsLeft from "/assets/roboticsSimulator/TSSensorLeft.png";
import tsRight from "/assets/roboticsSimulator/TSSensorRight.png";
import wheel0 from "/assets/roboticsSimulator/wheel0.png";
import wheel1 from "/assets/roboticsSimulator/wheel1.png";
import wheel2 from "/assets/roboticsSimulator/wheel2.png";
import wheel3 from "/assets/roboticsSimulator/wheel3.png";
import wheelflipped0 from "/assets/roboticsSimulator/wheelflipped0.png";
import wheelflipped1 from "/assets/roboticsSimulator/wheelflipped1.png";
import wheelflipped2 from "/assets/roboticsSimulator/wheelflipped2.png";
import wheelflipped3 from "/assets/roboticsSimulator/wheelflipped3.png";
/**
 * scene that preloads and creates all needed assets for the robotics simulator
 */
export class Preloader extends Scene {
  constructor() {
    super("Preloader");
  }

  init() {
    //progress bar.
    this.add.rectangle(512, 384, 468, 32).setStrokeStyle(1, 0xffffff);
    const bar = this.add.rectangle(512 - 230, 384, 4, 28, 0xffffff);
    this.load.on("progress", (progress: number) => {
      bar.width = 4 + 460 * progress;
    });
  }

  preload() {
    //Load and create the assets for the game

    //black circle for pen tool
    const graphics = this.add.graphics();
    graphics.fillStyle(0xffffff, 0.5);
    graphics.fillCircle(50, 50, 40);
    graphics.generateTexture("underGlowLED", 100, 100);

    graphics.fillStyle(0x222222, 1);
    graphics.fillCircle(50, 50, 50);
    graphics.generateTexture("pen", 100, 100);

    //Wall texture
    graphics.fillStyle(0xbc4a3c, 1);
    graphics.fillRect(0, 0, 100, 100);
    graphics.generateTexture("wall", 100, 100);

    //loading textures
    this.load.image("mbrobotBody", mbrobotBody);
    this.load.image("mbrobotPlusBody", mbrobotPlusBody);
    this.load.image("mbrobotPlusV2Body", mbrobotPlusV2Body);
    this.load.image("mbrobotPlusV3Body", mbrobotPlusV3Body);
    this.load.image("calliBotBody", calliBotBody);
    this.load.image("wheel0", wheel0);
    this.load.image("wheel1", wheel1);
    this.load.image("wheel2", wheel2);
    this.load.image("wheel3", wheel3);
    this.load.image("wheelflipped0", wheelflipped0);
    this.load.image("wheelflipped1", wheelflipped1);
    this.load.image("wheelflipped2", wheelflipped2);
    this.load.image("wheelflipped3", wheelflipped3);
    this.load.image("infraredSensor", infraredSensor);
    this.load.image("tsLeft", tsLeft);
    this.load.image("tsRight", tsRight);
    this.load.image("blueled", blueled);
    this.load.image("toyBlock", toyBlock);
    this.load.image("greenToyBlock", greenToyBlock);
    this.load.image("startBox", startBox);
    this.load.image("ledBlue", ledBlue);
    this.load.image("ledRed", ledRed);
    this.load.image("ledGreen", ledGreen);
    this.load.image("ledYellow", ledYellow);
    this.load.image("ledWhite", ledWhite);
    this.load.image("ledPurple", ledPurple);
    this.load.image("ledCyan", ledCyan);
    this.load.image("glowlight", glowlight);
  }

  create() {
    // creats animation for wheels
    this.anims.create({
      key: "drivebackwards",
      frames: [
        { key: "wheel0" },
        { key: "wheel1" },
        { key: "wheel2" },
        { key: "wheel3" },
      ],
      frameRate: 30,
      repeat: -1,
    });
    this.anims.create({
      key: "driveforwards",
      frames: [
        { key: "wheel0" },
        { key: "wheel3" },
        { key: "wheel2" },
        { key: "wheel1" },
      ],
      frameRate: 30,
      repeat: -1,
    });
    this.anims.create({
      key: "drivebackwardsflipped",
      frames: [
        { key: "wheelflipped0" },
        { key: "wheelflipped3" },
        { key: "wheelflipped2" },
        { key: "wheelflipped1" },
      ],
      frameRate: 30,
      repeat: -1,
    });
    this.anims.create({
      key: "driveforwardsflipped",
      frames: [
        { key: "wheelflipped0" },
        { key: "wheelflipped1" },
        { key: "wheelflipped2" },
        { key: "wheelflipped3" },
      ],
      frameRate: 30,
      repeat: -1,
    });

    //starts environement editor
    this.scene.start("EditorScene");
  }
}
