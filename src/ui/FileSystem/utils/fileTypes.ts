/**
 * File Types Configuration Module
 *
 * This file defines the file type configurations used throughout the file system interface
 * to provide visual distinction and categorization for different file types. It includes:
 *
 * - File type definitions with extensions, icons, and visual styling
 * - Color schemes for different file types (Python, text, CSV, images, etc.)
 * - Utility functions for determining file types and applying appropriate styling
 *
 * The configuration system enables the file system to:
 * - Display appropriate icons for different file types
 * - Apply consistent color coding across the interface
 * - Provide visual feedback through hover and selection states
 * - Categorize files by type (code, document, media, data, etc.)
 *
 * Used by: useFileTypeStyles composable for CSS generation, FileListItem components
 * for visual rendering, and throughout the file system for type-based operations.
 */

export interface FileTypeColors {
  background: string;
  backgroundHover: string;
  backgroundFocused: string;
  backgroundFocusedHover: string;
  text: string;
  textHover: string;
  border: string;
  borderHover: string;
  borderFocused: string;
  iconBackground: string;
}

export interface FileTypeConfig {
  extensions: string[];
  icon: string;
  category: string;
  lightColors: FileTypeColors;
  darkColors: FileTypeColors;
}

export const FILE_TYPE_CONFIGS: Record<string, FileTypeConfig> = {
  python: {
    extensions: [".py", ".pyw", ".pyc", ".pyo", ".pyd", ".ipynb"],
    icon: "mdi-language-python",
    category: "code",
    lightColors: {
      background: "#e3ecf7",
      backgroundHover: "#d0e0f0",
      backgroundFocused: "#1976d2",
      backgroundFocusedHover: "#1565c0",
      text: "#305b98",
      textHover: "#1976d2",
      border: "#90caf9",
      borderHover: "#64b5f6",
      borderFocused: "#1565c0",
      iconBackground: "rgba(25, 118, 210, 0.12)",
    },
    darkColors: {
      background: "#2a3f5f",
      backgroundHover: "#314870",
      backgroundFocused: "#42a5f5",
      backgroundFocusedHover: "#64b5f6",
      text: "#90caf9",
      textHover: "#bbdefb",
      border: "#1976d2",
      borderHover: "#2196f3",
      borderFocused: "#64b5f6",
      iconBackground: "rgba(66, 165, 245, 0.15)",
    },
  },

  text: {
    extensions: [
      ".txt",
      ".md",
      ".markdown",
      ".rst",
      ".log",
      ".yaml",
      ".yml",
      ".toml",
      ".ini",
      ".cfg",
      ".conf",
      ".lock",
      ".properties",
      ".gitignore",
      ".dockerignore",
      ".env",
      ".env.example",
      ".editorconfig",
      ".xml",
    ],
    icon: "mdi-file-document-outline",
    category: "document",
    lightColors: {
      background: "#fafafa",
      backgroundHover: "#f5f5f5",
      backgroundFocused: "#757575",
      backgroundFocusedHover: "#616161",
      text: "#424242",
      textHover: "#212121",
      border: "#e0e0e0",
      borderHover: "#bdbdbd",
      borderFocused: "#616161",
      iconBackground: "rgba(117, 117, 117, 0.1)",
    },
    darkColors: {
      background: "#3a3a3a",
      backgroundHover: "#424242",
      backgroundFocused: "#9e9e9e",
      backgroundFocusedHover: "#bdbdbd",
      text: "#bdbdbd",
      textHover: "#e0e0e0",
      border: "#616161",
      borderHover: "#757575",
      borderFocused: "#bdbdbd",
      iconBackground: "rgba(189, 189, 189, 0.12)",
    },
  },

  source_code: {
    extensions: [
      // C family
      ".c",
      ".cpp",
      ".cc",
      ".cxx",
      ".h",
      ".hpp",
      ".hh",
      ".hxx",
      // JVM
      ".java",
      ".kt",
      ".kts",
      ".scala",
      ".groovy",
      // .NET
      ".cs",
      ".fs",
      ".fsi",
      ".fsx",
      ".vb",
      // Web / scripting
      ".php",
      ".rb",
      ".pl",
      ".pm",
      ".lua",
      // Systems
      ".go",
      ".rs",
      ".swift",
      ".dart",
      ".nim",
      ".zig",
      // Shell / batch
      ".sh",
      ".bash",
      ".zsh",
      ".fish",
      ".bat",
      ".cmd",
      ".ps1",
      // Data / query
      ".sql",
      // Functional
      ".hs",
      ".lhs",
      ".ml",
      ".mli",
      ".ex",
      ".exs",
      ".erl",
      // Other
      ".r",
      ".m",
      ".asm",
      ".s",
      ".mk",
    ],
    icon: "mdi-code-braces",
    category: "code",
    lightColors: {
      background: "#ffffff",
      backgroundHover: "#f2f2f2",
      backgroundFocused: "#616161",
      backgroundFocusedHover: "#424242",
      text: "#4a4a4a",
      textHover: "#212121",
      border: "#d0d0d0",
      borderHover: "#b0b0b0",
      borderFocused: "#424242",
      iconBackground: "rgba(100, 100, 100, 0.09)",
    },
    darkColors: {
      background: "#434343",
      backgroundHover: "#4e4e4e",
      backgroundFocused: "#aaaaaa",
      backgroundFocusedHover: "#c8c8c8",
      text: "#cccccc",
      textHover: "#e8e8e8",
      border: "#6e6e6e",
      borderHover: "#888888",
      borderFocused: "#c8c8c8",
      iconBackground: "rgba(200, 200, 200, 0.10)",
    },
  },

  csv: {
    extensions: [".csv", ".tsv"],
    icon: "mdi-table",
    category: "data",
    lightColors: {
      background: "#ecfdf5",
      backgroundHover: "#d1fae5",
      backgroundFocused: "#059669",
      backgroundFocusedHover: "#047857",
      text: "#065f46",
      textHover: "#064e3b",
      border: "#a7f3d0",
      borderHover: "#6ee7b7",
      borderFocused: "#047857",
      iconBackground: "rgba(5, 150, 105, 0.12)",
    },
    darkColors: {
      background: "#1e4d3a",
      backgroundHover: "#2a5c47",
      backgroundFocused: "#10b981",
      backgroundFocusedHover: "#34d399",
      text: "#6ee7b7",
      textHover: "#a7f3d0",
      border: "#047857",
      borderHover: "#059669",
      borderFocused: "#34d399",
      iconBackground: "rgba(16, 185, 129, 0.15)",
    },
  },

  image: {
    extensions: [
      ".jpg",
      ".jpeg",
      ".png",
      ".gif",
      ".svg",
      ".webp",
      ".bmp",
      ".ico",
      ".tiff",
      ".tif",
    ],
    icon: "mdi-image",
    category: "media",
    lightColors: {
      background: "#f3e8ff",
      backgroundHover: "#e9d5ff",
      backgroundFocused: "#7c3aed",
      backgroundFocusedHover: "#6d28d9",
      text: "#6b21a8",
      textHover: "#581c87",
      border: "#c4b5fd",
      borderHover: "#a78bfa",
      borderFocused: "#6d28d9",
      iconBackground: "rgba(124, 58, 237, 0.12)",
    },
    darkColors: {
      background: "#3d2d5a",
      backgroundHover: "#4a3469",
      backgroundFocused: "#9333ea",
      backgroundFocusedHover: "#a855f7",
      text: "#c4b5fd",
      textHover: "#e9d5ff",
      border: "#6d28d9",
      borderHover: "#7c3aed",
      borderFocused: "#a855f7",
      iconBackground: "rgba(147, 51, 234, 0.15)",
    },
  },

  audio: {
    extensions: [
      ".mp3",
      ".wav",
      ".flac",
      ".aac",
      ".ogg",
      ".m4a",
      ".wma",
      ".opus",
    ],
    icon: "mdi-music",
    category: "media",
    lightColors: {
      background: "#f3e8ff",
      backgroundHover: "#e9d5ff",
      backgroundFocused: "#7c3aed",
      backgroundFocusedHover: "#6d28d9",
      text: "#6b21a8",
      textHover: "#581c87",
      border: "#c4b5fd",
      borderHover: "#a78bfa",
      borderFocused: "#6d28d9",
      iconBackground: "rgba(124, 58, 237, 0.12)",
    },
    darkColors: {
      background: "#3d2d5a",
      backgroundHover: "#4a3469",
      backgroundFocused: "#9333ea",
      backgroundFocusedHover: "#a855f7",
      text: "#c4b5fd",
      textHover: "#e9d5ff",
      border: "#6d28d9",
      borderHover: "#7c3aed",
      borderFocused: "#a855f7",
      iconBackground: "rgba(147, 51, 234, 0.15)",
    },
  },

  video: {
    extensions: [
      ".mp4",
      ".avi",
      ".mkv",
      ".mov",
      ".wmv",
      ".flv",
      ".webm",
      ".m4v",
    ],
    icon: "mdi-video",
    category: "media",
    lightColors: {
      background: "#f5f3ff",
      backgroundHover: "#ede9fe",
      backgroundFocused: "#a855f7",
      backgroundFocusedHover: "#9333ea",
      text: "#7e22ce",
      textHover: "#6b21a8",
      border: "#ddd6fe",
      borderHover: "#c4b5fd",
      borderFocused: "#9333ea",
      iconBackground: "rgba(168, 85, 247, 0.12)",
    },
    darkColors: {
      background: "#443757",
      backgroundHover: "#513f65",
      backgroundFocused: "#a855f7",
      backgroundFocusedHover: "#c084fc",
      text: "#ddd6fe",
      textHover: "#f3e8ff",
      border: "#7e22ce",
      borderHover: "#9333ea",
      borderFocused: "#c084fc",
      iconBackground: "rgba(168, 85, 247, 0.15)",
    },
  },

  web: {
    extensions: [
      ".html",
      ".htm",
      ".css",
      ".js",
      ".ts",
      ".jsx",
      ".tsx",
      ".vue",
      ".svelte",
    ],
    icon: "mdi-web",
    category: "code",
    lightColors: {
      background: "#fffbeb",
      backgroundHover: "#fef3c7",
      backgroundFocused: "#f59e0b",
      backgroundFocusedHover: "#d97706",
      text: "#92400e",
      textHover: "#78350f",
      border: "#fed7aa",
      borderHover: "#fdba74",
      borderFocused: "#d97706",
      iconBackground: "rgba(245, 158, 11, 0.12)",
    },
    darkColors: {
      background: "#4a3b1e",
      backgroundHover: "#594728",
      backgroundFocused: "#fb923c",
      backgroundFocusedHover: "#fdba74",
      text: "#fdba74",
      textHover: "#fed7aa",
      border: "#d97706",
      borderHover: "#f59e0b",
      borderFocused: "#fdba74",
      iconBackground: "rgba(251, 146, 60, 0.15)",
    },
  },

  json: {
    extensions: [".json", ".jsonl", ".json5"],
    icon: "mdi-code-json",
    category: "data",
    lightColors: {
      background: "#fff7ed",
      backgroundHover: "#fed7aa",
      backgroundFocused: "#ea580c",
      backgroundFocusedHover: "#dc2626",
      text: "#c2410c",
      textHover: "#9a3412",
      border: "#fed7aa",
      borderHover: "#fdba74",
      borderFocused: "#dc2626",
      iconBackground: "rgba(234, 88, 12, 0.12)",
    },
    darkColors: {
      background: "#4a2d1e",
      backgroundHover: "#5a3828",
      backgroundFocused: "#f97316",
      backgroundFocusedHover: "#fb923c",
      text: "#fdba74",
      textHover: "#fed7aa",
      border: "#ea580c",
      borderHover: "#f97316",
      borderFocused: "#fb923c",
      iconBackground: "rgba(249, 115, 22, 0.15)",
    },
  },

  pdf: {
    extensions: [".pdf"],
    icon: "mdi-file-pdf-box",
    category: "document",
    lightColors: {
      background: "#fef2f2",
      backgroundHover: "#fee2e2",
      backgroundFocused: "#dc2626",
      backgroundFocusedHover: "#b91c1c",
      text: "#b91c1c",
      textHover: "#991b1b",
      border: "#fecaca",
      borderHover: "#fca5a5",
      borderFocused: "#b91c1c",
      iconBackground: "rgba(220, 38, 38, 0.12)",
    },
    darkColors: {
      background: "#4a1e1e",
      backgroundHover: "#5a2828",
      backgroundFocused: "#ef4444",
      backgroundFocusedHover: "#f87171",
      text: "#fca5a5",
      textHover: "#fecaca",
      border: "#dc2626",
      borderHover: "#ef4444",
      borderFocused: "#f87171",
      iconBackground: "rgba(239, 68, 68, 0.15)",
    },
  },

  font: {
    extensions: [
      ".ttf",
      ".otf",
      ".woff",
      ".woff2",
      ".TTF",
      ".OTF",
      ".WOFF",
      ".WOFF2",
    ],
    icon: "mdi-format-font",
    category: "font",
    lightColors: {
      background: "#f5f6fa",
      backgroundHover: "#eceef1",
      backgroundFocused: "#757575",
      backgroundFocusedHover: "#616161",
      text: "#5a5a5a",
      textHover: "#424242",
      border: "#d1d5db",
      borderHover: "#bdbdbd",
      borderFocused: "#616161",
      iconBackground: "rgba(117, 117, 117, 0.13)",
    },
    darkColors: {
      background: "#383a3f",
      backgroundHover: "#40424a",
      backgroundFocused: "#9e9e9e",
      backgroundFocusedHover: "#bdbdbd",
      text: "#b0b0b0",
      textHover: "#d0d0d0",
      border: "#5a5a5a",
      borderHover: "#757575",
      borderFocused: "#bdbdbd",
      iconBackground: "rgba(158, 158, 158, 0.15)",
    },
  },

  database: {
    extensions: [".db", ".sqlite", ".sqlite3", ".db3"],
    icon: "mdi-database",
    category: "data",
    lightColors: {
      background: "#f5f5f5",
      backgroundHover: "#e0e0e0",
      backgroundFocused: "#424242",
      backgroundFocusedHover: "#212121",
      text: "#424242",
      textHover: "#212121",
      border: "#bdbdbd",
      borderHover: "#9e9e9e",
      borderFocused: "#212121",
      iconBackground: "rgba(66, 66, 66, 0.1)",
    },
    darkColors: {
      background: "#3a3a3a",
      backgroundHover: "#454545",
      backgroundFocused: "#757575",
      backgroundFocusedHover: "#9e9e9e",
      text: "#bdbdbd",
      textHover: "#e0e0e0",
      border: "#616161",
      borderHover: "#757575",
      borderFocused: "#9e9e9e",
      iconBackground: "rgba(117, 117, 117, 0.15)",
    },
  },

  archive: {
    extensions: [".tar", ".gz", ".tgz", ".bz2", ".7z", ".rar", ".zip"],
    icon: "mdi-folder-zip-outline",
    category: "archive",
    lightColors: {
      background: "#ffffff",
      backgroundHover: "#f8f9fa",
      backgroundFocused: "#424242",
      backgroundFocusedHover: "#212121",
      text: "#3c4043",
      textHover: "#202124",
      border: "#b9b9b9",
      borderHover: "#dadce0",
      borderFocused: "#212121",
      iconBackground: "rgba(0, 0, 0, 0.04)",
    },
    darkColors: {
      background: "#333333",
      backgroundHover: "#3d3d3d",
      backgroundFocused: "#757575",
      backgroundFocusedHover: "#9e9e9e",
      text: "#bdbdbd",
      textHover: "#e0e0e0",
      border: "#5a5a5a",
      borderHover: "#6a6a6a",
      borderFocused: "#9e9e9e",
      iconBackground: "rgba(255, 255, 255, 0.08)",
    },
  },

  default: {
    extensions: [],
    icon: "mdi-file-document-outline",
    category: "generic",
    lightColors: {
      background: "#ffffff",
      backgroundHover: "#f8f9fa",
      backgroundFocused: "#424242",
      backgroundFocusedHover: "#212121",
      text: "#3c4043",
      textHover: "#202124",
      border: "#b9b9b9",
      borderHover: "#dadce0",
      borderFocused: "#212121",
      iconBackground: "rgba(0, 0, 0, 0.04)",
    },
    darkColors: {
      background: "#333333",
      backgroundHover: "#3d3d3d",
      backgroundFocused: "#757575",
      backgroundFocusedHover: "#9e9e9e",
      text: "#bdbdbd",
      textHover: "#e0e0e0",
      border: "#5a5a5a",
      borderHover: "#6a6a6a",
      borderFocused: "#9e9e9e",
      iconBackground: "rgba(255, 255, 255, 0.08)",
    },
  },
};

/**
 * Get file type configuration based on file extension
 */
export function getFileTypeConfig(fileName: string): FileTypeConfig {
  const extension = getFileExtension(fileName);

  for (const [, config] of Object.entries(FILE_TYPE_CONFIGS)) {
    if (config.extensions.includes(extension)) {
      return config;
    }
  }

  return FILE_TYPE_CONFIGS.default;
}

/**
 * Get file extension from filename (includes the dot)
 */
export function getFileExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf(".");
  if (lastDotIndex === -1 || lastDotIndex === fileName.length - 1) {
    return "";
  }
  return fileName.substring(lastDotIndex).toLowerCase();
}

/**
 * Get file type key for CSS class name
 */
export function getFileTypeKey(fileName: string): string {
  const extension = getFileExtension(fileName);

  for (const [key, config] of Object.entries(FILE_TYPE_CONFIGS)) {
    if (config.extensions.includes(extension)) {
      return key;
    }
  }

  return "default";
}

/**
 * Get all available file type categories
 */
export function getFileTypeCategories(): string[] {
  const categories = new Set<string>();
  Object.values(FILE_TYPE_CONFIGS).forEach((config) => {
    categories.add(config.category);
  });
  return Array.from(categories);
}
