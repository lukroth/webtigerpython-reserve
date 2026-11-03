/**
 * File Type Styling Composable
 *
 * Dynamically injects CSS styles for different file types based on their extensions.
 * (e.g., Python files in blue, etc.).
 *
 * Features:
 * - Dynamic CSS injection from file type configuration
 * - Color-coded file items with hover and focus states
 * - File name bar styling to match the active file type
 * - Automatic lifecycle management (inject on mount)
 * - Dark mode support via localStorage darkMode variable
 *
 */

import { onMounted, onUnmounted, ref } from "vue";
import { FILE_TYPE_CONFIGS } from "../utils/fileTypes";

/**
 * Composable to inject dynamic CSS styles from file type configuration
 */
export function useFileTypeStyles() {
  let styleElement: HTMLStyleElement | null = null;
  const isDarkMode = ref(false);

  /**
   * Read dark mode preference from localStorage
   */
  const getDarkModeFromStorage = (): boolean => {
    if (typeof localStorage === "undefined") return false;
    const darkMode = localStorage.getItem("darkMode");
    return darkMode === "true";
  };

  /**
   * Apply dark mode class to document
   */
  const applyDarkModeClass = (dark: boolean) => {
    if (typeof document === "undefined") return;
    if (dark) {
      document.documentElement.classList.add("dark-mode");
    } else {
      document.documentElement.classList.remove("dark-mode");
    }
  };

  const generateFileListItemStyles = () => {
    let styles = "";

    Object.entries(FILE_TYPE_CONFIGS).forEach(([key, config]) => {
      const lightColors = config.lightColors;
      const darkColors = config.darkColors;

      // Light mode styles
      styles += `
/* ${key.charAt(0).toUpperCase() + key.slice(1)} files - Light Mode */
.file-list-item.${key} {
  background: ${lightColors.background};
  color: ${lightColors.text};
  border-color: ${lightColors.border} !important;
}

.file-list-item.${key}:hover {
  background: ${lightColors.backgroundHover};
  border-color: ${lightColors.borderHover} !important;
  color: ${lightColors.textHover};
}

.file-list-item.${key}.focused {
  background: ${lightColors.backgroundFocused} !important;
  color: #fff !important;
  border-color: ${lightColors.borderFocused} !important;
}

.file-list-item.${key}.focused:hover {
  background: ${lightColors.backgroundFocusedHover} !important;
}

.file-list-item.${key} .file-list-icon {
  background: ${lightColors.iconBackground};
}

/* ${key.charAt(0).toUpperCase() + key.slice(1)} files - Dark Mode */
.dark-mode .file-list-item.${key} {
  background: ${darkColors.background};
  color: ${darkColors.text};
  border-color: ${darkColors.border} !important;
}

.dark-mode .file-list-item.${key}:hover {
  background: ${darkColors.backgroundHover};
  border-color: ${darkColors.borderHover} !important;
  color: ${darkColors.textHover};
}

.dark-mode .file-list-item.${key}.focused {
  background: ${darkColors.backgroundFocused} !important;
  color: #fff !important;
  border-color: ${darkColors.borderFocused} !important;
}

.dark-mode .file-list-item.${key}.focused:hover {
  background: ${darkColors.backgroundFocusedHover} !important;
}

.dark-mode .file-list-item.${key} .file-list-icon {
  background: ${darkColors.iconBackground};
}
`;
    });

    return styles;
  };

  const generateFileNameBarStyles = () => {
    let styles = "";

    Object.entries(FILE_TYPE_CONFIGS).forEach(([key, config]) => {
      const lightColors = config.lightColors;
      const darkColors = config.darkColors;

      // Light mode styles
      styles += `
.file-name-bar.${key} {
  background: ${lightColors.backgroundFocused};
  color: #fff;
  border-bottom-color: ${lightColors.borderFocused};
}

/* Dark mode styles */
.dark-mode .file-name-bar.${key} {
  background: ${darkColors.backgroundFocused};
  color: #fff;
  border-bottom-color: ${darkColors.borderFocused};
}
`;
    });

    return styles;
  };

  const injectStyles = () => {
    if (typeof document === "undefined") return; // SSR guard

    // Check if styles are already injected
    const existingStyles = document.getElementById("file-type-dynamic-styles");
    if (existingStyles) return;

    styleElement = document.createElement("style");
    styleElement.id = "file-type-dynamic-styles";
    styleElement.innerHTML =
      generateFileListItemStyles() + generateFileNameBarStyles();
    document.head.appendChild(styleElement);
  };

  const removeStyles = () => {
    if (styleElement && styleElement.parentNode) {
      styleElement.parentNode.removeChild(styleElement);
      styleElement = null;
    }
  };

  onMounted(() => {
    // Initialize dark mode from localStorage
    isDarkMode.value = getDarkModeFromStorage();
    applyDarkModeClass(isDarkMode.value);

    // Inject styles
    injectStyles();

    // Listen for storage changes (e.g., from other tabs or programmatic changes)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "darkMode") {
        isDarkMode.value = e.newValue === "true";
        applyDarkModeClass(isDarkMode.value);
      }
    };

    // Listen for custom dark mode change events (for same-tab changes)
    const handleDarkModeChange = () => {
      isDarkMode.value = getDarkModeFromStorage();
      applyDarkModeClass(isDarkMode.value);
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("darkModeChanged", handleDarkModeChange);

    // Cleanup
    onUnmounted(() => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("darkModeChanged", handleDarkModeChange);
    });
  });

  return {
    injectStyles,
    removeStyles,
  };
}
