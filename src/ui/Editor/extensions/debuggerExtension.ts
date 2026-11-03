import { appStateStore } from "@/appStateStore";
import { debuggerStore } from "@/ui/Console/Debugger/debuggerStore";
import {
  EditorState,
  RangeSet,
  StateEffect,
  StateField,
} from "@codemirror/state";
import {
  Decoration,
  DecorationSet,
  EditorView,
  gutter,
  GutterMarker,
} from "@codemirror/view";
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
    let breakPointSet = RangeSet.empty;
    if (
      !Object.keys(debuggerStore().breakpoints).includes(
        codeStore().currentOpenFile,
      )
    ) {
      debuggerStore().breakpoints[codeStore().currentOpenFile] = [];
    }
    debuggerStore().breakpoints[codeStore().currentOpenFile].forEach(
      (element) => {
        try {
          breakPointSet = breakPointSet.update({
            add: [
              breakpointMarker.range(
                codeStore().view!.state.doc.line(element).from,
              ),
            ],
          });
        } catch (error) {}
      },
    );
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
  const breakpointsNew: number[] = [];
  const doc = view.state.doc;
  const breakpointField = view.state.field(breakpointState, false);

  if (breakpointField) {
    breakpointField.between(0, doc.length, (from: number) => {
      const line = doc.lineAt(from).number;
      breakpointsNew.push(line);
    });
  }
  debuggerStore().breakpoints[codeStore().currentOpenFile] = breakpointsNew;
}

function getHighlightLine(state: EditorState): DecorationSet {
  const currentFile = codeStore().currentOpenFile;
  const currentLineInfo = debuggerStore().currentLines[currentFile];

  if (!currentLineInfo || appStateStore().execState != "debug") {
    return Decoration.none;
  }

  const { lineno } = currentLineInfo;

  if (lineno < 1 || lineno > state.doc.lines) {
    return Decoration.none;
  }

  const line = state.doc.line(lineno);

  return Decoration.set([lineHighlightMark.range(line.from)], true);
}

export const lineHighlightField = StateField.define({
  create() {
    return Decoration.none;
  },
  update(lines, tr) {
    return getHighlightLine(tr.state);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const lineHighlightMark = Decoration.line({
  attributes: { style: "background-color: rgba(var(--v-theme-success), 0.2);" },
});
