// splitpanes ships no types of its own; @types/splitpanes is unmaintained (last published for
// splitpanes v2) and pulls in vue@2 as a dependency. This is a minimal shim covering the props/
// events splitpanes v3 actually defines (see node_modules/splitpanes/src/components/splitpanes).

declare module "splitpanes" {
  import type { DefineComponent } from "vue";

  export interface PaneSize {
    min: number;
    max: number;
    size: number;
  }

  export const Splitpanes: DefineComponent<{
    horizontal?: boolean;
    pushOtherPanes?: boolean;
    dblClickSplitter?: boolean;
    rtl?: boolean;
    firstSplitter?: boolean;
  }>;

  export const Pane: DefineComponent<{
    size?: number | string;
    minSize?: number | string;
    maxSize?: number | string;
  }>;
}
