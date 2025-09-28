import { Scene } from "phaser";

/**
 * Boots simulator
 */
export class Boot extends Scene {
  constructor() {
    super("Boot");
  }

  preload() {}

  create() {
    this.scene.start("Preloader");
  }
}
