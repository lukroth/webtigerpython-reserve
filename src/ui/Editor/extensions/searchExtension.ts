import { appStateStore } from "@/appStateStore";
import { searchFunction } from "@/ui/Tutorials/searchUtils";
import router from "@/ui/Tutorials/TutorialRouter";
import { ctrlPressed } from "@/utils";
import { EditorView, hoverTooltip } from "@codemirror/view";

/**
 *
 * @param code code snippet
 * @returns an array of all imported python libraries
 */
function extractImportedLibraries(code: string): Array<string> {
  // Regular expression for matching import statements
  const pattern = /(?:from\s+(\w+)\s+import\s+.*|import\s+(\w+))/g;

  // Create a Set to hold unique library names
  const libraries: Set<string> = new Set();

  // Find all matches in the provided code
  let match;
  while ((match = pattern.exec(code)) !== null) {
    // Add non-empty matches to the set
    if (match[1]) {
      libraries.add(match[1]);
    }
    if (match[2]) {
      libraries.add(match[2]);
    }
  }
  return Array.from(libraries);
}

/**
 * A Codemirror Extension that adds the feature to search the clicked function within the documentation
 */
export let referenceSearchExtension = EditorView.domEventHandlers({
  mousedown: (event, view) => {
    // Get the position in the editor from the mouse coordinates
    const pos = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (event.ctrlKey && pos) {
      // Set the cursor position to the calculated position
      view.dispatch({
        changes: { from: pos, to: pos, insert: "" },
        selection: { anchor: pos },
      });
      let from = view.state.selection.ranges[0].from;
      let to = view.state.wordAt(from)?.to;
      from = view.state.wordAt(from)?.from!;
      let word = view.state.doc.slice(from, to).toString();
      // console.log(word)
      event.preventDefault();
      if (word) {
        let libraries = extractImportedLibraries(view.state.doc.toString());
        if (appStateStore().tutorialSize == 0) {
          appStateStore().tutorialSize = 20;
        }
        searchFunction(word, libraries).then((func) => {
          if (func) {
            router.push(func.item.path);
          }
        });
      }
    }
  },
});

const cursorTooltipBaseTheme = EditorView.baseTheme({
  ".cm-tooltip.cm-tooltip-hover": {
    backgroundColor: "rgb(var(--v-theme-surface-variant))",
    color: "rgb(var(--v-theme-on-surface-variant))",
    border: "none",
    padding: "2px 7px",
    borderRadius: "4px",
    "& .cm-tooltip-arrow:before": {
      borderTopColor: "#66b",
    },
    "& .cm-tooltip-arrow:after": {
      borderTopColor: "transparent",
    },
  },
});

const wordHover = hoverTooltip(async (view, pos, side) => {
  if (!ctrlPressed) {
    return null;
  }
  let { from, to, text } = view.state.doc.lineAt(pos);
  let start = pos,
    end = pos;
  while (start > from && /\w/.test(text[start - from - 1])) start--;
  while (end < to && /\w/.test(text[end - from])) end++;
  if ((start == pos && side < 0) || (end == pos && side > 0)) return null;
  let word = text.slice(start - from, end - from);
  let libraries = extractImportedLibraries(view.state.doc.toString());
  let hoverText = await searchFunction(word, libraries);
  if (hoverText && hoverText.score && hoverText.score < 0.1) {
    // Append the container to the body
    return {
      pos: start,
      end,
      above: true,
      create() {
        let dom = document.createElement("container");
        dom.className = "cm-tooltip-hover";
        let title = document.createElement("div");
        title.textContent = hoverText.item.title;
        title.style.fontFamily = "monospace";
        title.className = "text-h6";
        dom.appendChild(title);
        let description = document.createElement("div");
        description.textContent = hoverText.item.description;
        dom.appendChild(description);
        dom.setAttribute("data-testid", "hoverToolTip");
        return { dom };
      },
    };
  } else {
    return null;
  }
});

/**
 *
 * @returns a codemirror extension, that shows the documentation of a function on hover on top of the function
 */
export function wordHoverToolTip() {
  return [wordHover, cursorTooltipBaseTheme];
}
