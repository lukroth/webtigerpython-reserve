import { appStateStore } from "@/appStateStore";
import { RangeSet, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, gutter, GutterMarker } from "@codemirror/view";
import { storeToRefs } from "pinia";
import { codeStore } from "../codeStore";

const breakpointMarker = new (class extends GutterMarker {
  toDOM() {
    var marker = document.createElement("b");
    marker.style.color = "rgb(var(--v-theme-error)";
    marker.innerHTML = "⬤";
    marker.style.marginLeft = "3px";
    return marker;
  }
})();

const breakpointEffect = StateEffect.define<{ pos: number; on: boolean }>({
  map: (val, mapping) => ({ pos: mapping.mapPos(val.pos), on: val.on }),
});

const breakpointState = StateField.define<RangeSet<GutterMarker>>({
  create() {
    const { breakpoints } = storeToRefs(appStateStore());
    const { view } = storeToRefs(codeStore());
    let breakPointSet = RangeSet.empty;
    breakpoints.value.forEach((element) => {
      try {
        breakPointSet = breakPointSet.update({
          add: [
            breakpointMarker.range(view.value!.state.doc.line(element).from),
          ],
        });
      } catch (error) {}
    });
    return breakPointSet;
  },
  update(set, transaction) {
    set = set.map(transaction.changes);
    for (let e of transaction.effects) {
      if (e.is(breakpointEffect)) {
        if (e.value.on) {
          set = set.update({ add: [breakpointMarker.range(e.value.pos)] });
        } else set = set.update({ filter: (from) => from != e.value.pos });
      }
    }
    return set;
  },
});

export const breakpointGutter = [
  breakpointState,
  gutter({
    class: "cm-breakpoint-gutter",
    markers: (v) => v.state.field(breakpointState),
    initialSpacer: () => breakpointMarker,
    domEventHandlers: {
      mousedown(view, line) {
        toggleBreakpoint(view, line.from);
        return true;
      },
    },
  }),
  EditorView.baseTheme({
    ".cm-breakpoint-gutter .cm-gutterElement": {
      color: "red",
      cursor: "default",
    },
  }),
];

export function toggleBreakpoint(view: EditorView, pos: number) {
  let breakpoints = view.state.field(breakpointState);
  let hasBreakpoint = false;

  breakpoints.between(pos, pos, () => {
    hasBreakpoint = true;
  });

  view.dispatch({
    effects: breakpointEffect.of({ pos, on: !hasBreakpoint }),
  });

  saveBreakpoints(view);
}

function saveBreakpoints(view: EditorView) {
  const { breakpoints } = storeToRefs(appStateStore());
  const breakpointsNew: number[] = [];
  const doc = view.state.doc;
  const breakpointField = view.state.field(breakpointState, false);

  if (breakpointField) {
    breakpointField.between(0, doc.length, (from: number) => {
      const line = doc.lineAt(from).number;
      breakpointsNew.push(line);
    });
  }
  (breakpoints.value as number[]) = breakpointsNew;
}

const addLineHighlight = StateEffect.define<number>();

export const lineHighlightField = StateField.define({
  create() {
    return Decoration.none;
  },
  update(lines, tr) {
    lines = lines.map(tr.changes);
    const { debugMode } = storeToRefs(appStateStore());
    if (!debugMode.value) {
      return Decoration.none;
    }
    for (let e of tr.effects) {
      if (e.is(addLineHighlight)) {
        lines = Decoration.none;
        if (e.value >= 0) {
          lines = lines.update({ add: [lineHighlightMark.range(e.value)] });
        }
      }
    }
    return lines;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const lineHighlightMark = Decoration.line({
  attributes: { style: "background-color: rgba(var(--v-theme-success), 0.2);" },
});

/**
 * Highlights a specific line in the editor.
 * If the line number is invalid, it clears any existing highlights.
 * @param lineNo
 */
export function highlightLine(lineNo: number) {
  const { view } = storeToRefs(codeStore());
  let docPosition;
  try {
    docPosition = view.value!.state.doc.line(lineNo).from;
    let scrollto = EditorView.scrollIntoView(docPosition);
    view.value!.dispatch({
      effects: [addLineHighlight.of(docPosition), scrollto],
    });
  } catch {
    docPosition = -1;
    view.value?.dispatch({ effects: addLineHighlight.of(-1) });
  }
}
