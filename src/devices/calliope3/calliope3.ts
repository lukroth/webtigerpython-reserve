import { MicropythonFsHex } from "@microbit/microbit-fs";

import { microbit } from "../microbit/microbit";

import { calliope } from "../calliope/calliope";

export class calliope3 extends microbit {
  static libraries: { [key: string]: string } = {
    ...calliope.libraries,
    // This is for backwards compatibility
    calliope_mini: "from calliopemini import *",
  };

  public constructor() {
    super();
    // They changed the imports in the new calliope. That's why we have to update it in the libraries
    for (let key in calliope3.libraries) {
      calliope3.libraries[key] = calliope3.libraries[key].replace(
        "calliope_mini",
        "calliopemini",
      );
    }
  }

  public async loadingHex() {
    const [microPythonHex] = await Promise.all([
      import("./hex/calliope3-micropython.hex?raw"),
    ]);

    // initialize filesystem
    this.microPythonFs = new MicropythonFsHex(microPythonHex.default);
    this.boardID = null;
  }

  public getHex(): string {
    return this.microPythonFs!.getIntelHex();
  }
}
