import { defineStore, storeToRefs } from "pinia";

import { EditorState, StateField } from "@codemirror/state";
import { EditorView, showTooltip, Tooltip } from "@codemirror/view";
import { ref, Ref } from "vue";
import { codeStore } from "../codeStore";

/**
 * Store that contains code errors that should be displayed to the user
 */
export const toolTipStore = defineStore("toolTipStore", () => {
  /**
   * Reference pointing to the current error displayed in Codemirror
   */
  const errRef: Ref<any> = ref(null);

  function getErrorTooltips(state: EditorState): readonly Tooltip[] {
    if (errRef.value) {
      let errorToolTip: Tooltip = {
        pos: state.doc.line(errRef.value.line).from + errRef.value.offset,
        above: false,
        strictSide: true,
        arrow: true,
        create: () => {
          let dom = document.createElement("div");
          dom.className = "cm-tooltip-cursor";
          dom.textContent = errRef.value.msg;
          return { dom };
        },
      };
      return [errorToolTip];
    } else return [];
  }

  /**
   * CSS for the tooltip
   */
  const errorTooltipBaseTheme = EditorView.baseTheme({
    ".cm-tooltip.cm-tooltip-cursor": {
      backgroundColor: "red",
      color: "white",
      border: "none",
      padding: "2px 7px",
      borderRadius: "4px",
      "& .cm-tooltip-arrow:before": {
        borderTopColor: "red",
      },
      "& .cm-tooltip-arrow:after": {
        borderTopColor: "red",
      },
    },
  });

  const errorTooltipField = StateField.define<readonly Tooltip[]>({
    create: getErrorTooltips,

    update(tooltips, tr) {
      if (tr.selection) {
        errRef.value = null;
        return [];
      }
      return getErrorTooltips(tr.state);
    },

    provide: (f) => showTooltip.computeN([f], (state) => state.field(f)),
  });

  /**
   * Combines Styling and Tooltip display function
   * @returns A Codemirror extension
   */
  function cursorTooltip() {
    return [errorTooltipField, errorTooltipBaseTheme];
  }

  /**
   * function to display an error as tooltip in codemirror. The error will disappear when you select the editor
   * @param error an object containing line, offset and message of the error.
   */
  function showError(error: { line: number; offset: number; msg: string }) {
    try {
      errRef.value = error;
      // makes the Editor to Scroll to Error position
      const { view, state } = storeToRefs(codeStore());
      let pos =
        view.value?.state.doc.line(errRef.value.line).from +
        errRef.value.offset;
      let scrollto = EditorView.scrollIntoView(pos);
      view.value?.dispatch({ effects: scrollto });
    } catch (error) {
      console.log("[Tooltip] unable to show error", error);
    }
  }

  return { errorExtension: cursorTooltip, showError };
});
