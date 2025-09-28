/**
 * (c) 2022, Micro:bit Educational Foundation and contributors
 * This Code is forked for WTP and modified to make it work in Vue.js
 *
 * SPDX-License-Identifier: MIT
 */
import { deviceStore } from "@/devices/deviceStore";
import {
  ChangeSet,
  EditorState,
  Extension,
  Transaction,
} from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { dndDecorations } from "./dnd-decorations";
import "./dnd.css";
import { calculateChanges } from "./edits";

/**
 * Information stashed last time we handled dragover.
 * Cleared on drop or dragleave.
 */
interface LastDragPos {
  /**
   * The last drag position.
   */
  logicalPosition: LogicalPosition;
  /**
   * The inverse set of changes to the changes made for preview.
   */
  previewUndo: ChangeSet;
}

interface LogicalPosition {
  line: number;
  indent: number | undefined;
}

export type CodeInsertType =
  /**
   * A potentially multi-line example snippet.
   */
  | "example"
  /**
   * A function call.
   */
  | "call";

export interface DragContext {
  code: string;
  type: CodeInsertType;
  id?: string;
}

let dragContext: DragContext | undefined;

/**
 * Set the dragged code.
 *
 * There's no access to the content via the event in dragover (as it may be cross-document),
 * we use that event to draw a preview, so we need shared state with the drag.
 *
 * Set it in dragstart and clear it in dragend.
 */
export const setDragContext = (context: DragContext | undefined) => {
  dragContext = context;
};

// We add the class to the parent element that we own as otherwise CM
// will remove it when it re-renders. Might be worth replacing this
// with a CM compartment with the style.
const findWrappingSection = (view: EditorView) => {
  let e: HTMLElement | null = view.contentDOM;
  while (e && "v-codemirror" in e.classList) {
    e = e.parentElement;
  }
  if (!e) {
    throw new Error("Unexpected DOM structure");
  }
  return e;
};

const suppressChildDragEnterLeave = (view: EditorView) => {
  findWrappingSection(view).classList.add("cm-drag-in-progress");
};

const clearSuppressChildDragEnterLeave = (view: EditorView) => {
  findWrappingSection(view).classList.remove("cm-drag-in-progress");
};

const dndHandlers = () => {
  let lastDragPos: LastDragPos | undefined;
  let startState: EditorState | undefined;

  return [
    EditorView.domEventHandlers({
      dragover(event, view) {
        if (!view.state.facet(EditorView.editable)) {
          return;
        }

        if (dragContext) {
          event.preventDefault();

          const logicalPosition = findLogicalPosition(view, event);
          if (
            (logicalPosition.line !== lastDragPos?.logicalPosition.line ||
              logicalPosition.indent !== lastDragPos?.logicalPosition.indent) &&
            startState
          ) {
            console.log("  dragover", logicalPosition);
            const transaction = calculateChanges(
              startState,
              dragContext.code,
              dragContext.type,
              logicalPosition.line,
              logicalPosition.indent,
            );
            let changes: ChangeSet;
            if (lastDragPos) {
              changes = lastDragPos.previewUndo.compose(transaction.changes);
            } else {
              changes = transaction.changes;
            }
            lastDragPos = {
              logicalPosition,
              previewUndo: transaction.changes.invert(startState.doc),
            };
            // Take just the changes, skip the selection updates we perform on drop.
            view.dispatch({
              userEvent: "dnd.preview",
              changes: changes,
              annotations: [Transaction.addToHistory.of(false)],
            });
          }
        }
      },
      dragenter(event, view) {
        startState = view.state;
        if (!view.state.facet(EditorView.editable) || !dragContext) {
          return;
        }
        event.preventDefault();
        suppressChildDragEnterLeave(view);
      },
      dragleave(event, view) {
        if (!view.state.facet(EditorView.editable) || !dragContext) {
          return;
        }
        if (event.target === view.contentDOM && lastDragPos) {
          event.preventDefault();
          clearSuppressChildDragEnterLeave(view);
          view.dispatch({
            userEvent: "dnd.preview",
            changes: lastDragPos.previewUndo,
            annotations: [Transaction.addToHistory.of(false)],
          });
          startState = undefined;
          lastDragPos = undefined;
          console.log(
            "  dragleave",
            {
              x: event.clientX,
              y: event.clientY,
            },
            event.target,
          );
        } else {
          console.log(
            "  dragleave (ignored)",
            {
              x: event.clientX,
              y: event.clientY,
            },
            event.target,
          );
        }
      },
      drop(event, view) {
        if (
          !view.state.facet(EditorView.editable) ||
          !dragContext ||
          !startState ||
          !lastDragPos
        ) {
          return;
        }
        try {
          // deployment.logging.event({
          //   type: "code-drop",
          //   message: dragContext.id,
          // });
          console.log("  drop");
          clearSuppressChildDragEnterLeave(view);
          event.preventDefault();

          const logicalPosition = findLogicalPosition(view, event);

          let transaction = calculateChanges(
            startState,
            dragContext.code,
            dragContext.type,
            logicalPosition.line,
            logicalPosition.indent,
            false,
          );
          let changes: ChangeSet;
          if (lastDragPos) {
            changes = lastDragPos.previewUndo.compose(transaction.changes);
          } else {
            changes = transaction.changes;
          }
          view.dispatch({ ...transaction, changes: changes });
        } finally {
          startState = undefined;
          lastDragPos = undefined;
          view.focus();
        }
        deviceStore().checkSwitchDevice(dragContext.code);
      },
    }),
  ];
};

const findLogicalPosition = (
  view: EditorView,
  event: DragEvent,
): { line: number; indent: number | undefined } => {
  const height = (event.y || event.clientY) - view.documentTop;
  const visualLine = view.lineBlockAtHeight(height);
  const line = view.state.doc.lineAt(visualLine.from);
  const pos = view.posAtCoords({
    x: event.x || event.clientX,
    y: event.y || event.clientY,
  });
  const column = pos !== null ? pos - visualLine.from : undefined;
  const indent = column !== undefined ? Math.floor(column / 4) : undefined;
  return {
    line: line.number,
    indent,
  };
};

/**
 * Support for dropping code snippets.
 *
 * Note this requires coordination from the drag end via {@link setDraggedCode}.
 */
export const dndSupport = (): Extension => [dndHandlers(), dndDecorations()];
