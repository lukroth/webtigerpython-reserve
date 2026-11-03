/**
 * RaindbowCSV: CSV Syntax Highlighting Extension for CodeMirror
 *
 * It parses CSV content and applies different colors to each column
 *
 * Features:
 * - Color-codes each CSV column with a distinct color (cycles through 6 colors)
 * - Automatic separator detection (supports both comma "," and semicolon ";" separators)
 * - Handles quoted fields with proper separator escaping
 * - Applies subdued styling to separators (commas/semicolons)
 * - Works for both light and dark themes
 * - Real-time highlighting updates as content changes
 *
 * Used by: Editor.vue when displaying CSV files to enhance readability
 * and help users distinguish between different data columns.
 */

import { appStateStore } from "@/appStateStore";
import { RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
} from "@codemirror/view";

// Define column colors
const columnColorsLight = [
  "#374151",
  "#059669",
  "#d97706",
  "#7c2d12",
  "#6366f1",
  "#dc2626",
];

// Define column colors for dark mode
const columnColorsDark = [
  "#d1d5db",
  "#10b981",
  "#fbbf24",
  "#f87171",
  "#818cf8",
  "#f87171",
];

// Function to detect if dark mode is active
function isDarkMode(): boolean {
  const store = appStateStore();
  return store.darkMode;
}

// Get current column colors based on theme
function getCurrentColumnColors(): string[] {
  return isDarkMode() ? columnColorsDark : columnColorsLight;
}

// Create decoration for each column - dynamically based on theme
function createColumnDecorations(): Decoration[] {
  const currentColors = getCurrentColumnColors();
  return currentColors.map((color: string, index: number) =>
    Decoration.mark({
      class: `csv-column-${index}`,
      attributes: {
        style: `color: ${color}; font-weight: 500;`,
      },
    }),
  );
}

const commaDecoration = Decoration.mark({
  class: "csv-comma",
  attributes: {
    style: "color: var(--v-theme-on-surface-variant); font-weight: normal;",
  },
});

const semicolonDecoration = Decoration.mark({
  class: "csv-semicolon",
  attributes: {
    style: "color: var(--v-theme-on-surface-variant); font-weight: normal;",
  },
});

// Function to detect the separator used in CSV content
function detectCSVSeparator(content: string): "," | ";" {
  // Take first few lines to analyze (up to 5 lines or 1000 chars)
  const sample = content.split("\n").slice(0, 5).join("\n").substring(0, 1000);

  // Count occurrences of each separator (excluding quoted content)
  let commaCount = 0;
  let semicolonCount = 0;
  let inQuotes = false;

  for (let i = 0; i < sample.length; i++) {
    const char = sample[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (char === ",") {
        commaCount++;
      } else if (char === ";") {
        semicolonCount++;
      }
    }
  }

  // Return the separator with higher count, default to comma
  return semicolonCount > commaCount ? ";" : ",";
}

function parseCSVLine(
  line: string,
  separator: "," | ";" = ",",
): Array<{
  start: number;
  end: number;
  columnIndex: number;
  isSeparator: boolean;
}> {
  const segments: Array<{
    start: number;
    end: number;
    columnIndex: number;
    isSeparator: boolean;
  }> = [];
  let current = "";
  let inQuotes = false;
  let columnIndex = 0;
  let start = 0;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
      current += char;
    } else if (char === separator && !inQuotes) {
      // Add the current field
      if (current !== "" || start < i) {
        segments.push({
          start: start,
          end: i,
          columnIndex: columnIndex,
          isSeparator: false,
        });
      }
      // Add the separator
      segments.push({
        start: i,
        end: i + 1,
        columnIndex: columnIndex,
        isSeparator: true,
      });
      current = "";
      columnIndex++;
      start = i + 1;
    } else {
      current += char;
    }
  }

  // Add the last field
  if (current !== "" || start < line.length) {
    segments.push({
      start: start,
      end: line.length,
      columnIndex: columnIndex,
      isSeparator: false,
    });
  }

  return segments;
}

function buildCSVDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const doc = view.state.doc;
  const currentColors = getCurrentColumnColors();
  const columnDecorations = createColumnDecorations();

  // Detect separator from the entire document content
  const separator = detectCSVSeparator(doc.toString());
  const separatorDecoration =
    separator === "," ? commaDecoration : semicolonDecoration;

  for (let lineNum = 1; lineNum <= doc.lines; lineNum++) {
    const line = doc.line(lineNum);
    const lineText = line.text;

    if (lineText.trim() === "") continue;

    const segments = parseCSVLine(lineText, separator);

    for (const segment of segments) {
      const from = line.from + segment.start;
      const to = line.from + segment.end;

      if (segment.isSeparator) {
        builder.add(from, to, separatorDecoration);
      } else {
        const colorIndex = segment.columnIndex % currentColors.length;
        builder.add(from, to, columnDecorations[colorIndex]);
      }
    }
  }

  return builder.finish();
}

export const csvHighlightExtension = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    private currentTheme: boolean;

    constructor(view: EditorView) {
      this.currentTheme = isDarkMode();
      this.decorations = buildCSVDecorations(view);
    }

    update(update: ViewUpdate) {
      const newTheme = isDarkMode();
      const themeChanged = this.currentTheme !== newTheme;

      if (update.docChanged || update.viewportChanged || themeChanged) {
        if (themeChanged) {
          this.currentTheme = newTheme;
        }
        this.decorations = buildCSVDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  },
);

// CSS styles for separator highlighting
export const csvHighlightTheme = EditorView.baseTheme({
  ".csv-comma, .csv-semicolon": {
    color: "var(--v-theme-on-surface-variant) !important",
    fontWeight: "normal",
  },
});
