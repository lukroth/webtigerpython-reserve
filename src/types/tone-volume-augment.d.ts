import { Volume } from "tone";

declare module "tone" {
  interface Volume {
    readonly output: AudioNode;
  }
}
