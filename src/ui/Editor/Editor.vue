<template>
  <div class="editor-container" :class="{ 'with-file-bar': hasFileNameBar }">
    <!-- Multiple CodeMirror instances for text files, one per file -->
    <!-- Python files -->
    <template v-for="filePath in openTextFiles" :key="filePath">
      <codemirror
        v-if="isPythonFileType(filePath)"
        v-show="currentOpenFile === filePath && !isViewerMode(filePath)"
        :class="
          (vanillaPython ? 'vanillapython ' : '') + 'codemirror overflow-y-auto'
        "
        :model-value="getFileContent(filePath)"
        @update:model-value="(val) => setFileContent(filePath, val)"
        :placeholder="$t('UI-dialog.editor-placeholder')"
        :autofocus="currentOpenFile === filePath"
        :indent-with-tab="true"
        :tab-size="4"
        :extensions="pythonExtensions"
        :tabindex="0"
        @ready="(payload) => handleReadyFile(filePath, payload)"
        @change="handleChange"
        data-testid="editor"
        :style="{ height: '100%' }"
        class="editor-with-file-bar"
      />

      <!-- CSV files -->
      <codemirror
        v-else-if="isCsvFileType(filePath)"
        v-show="
          currentOpenFile === filePath &&
          !csvTableView &&
          !isViewerMode(filePath)
        "
        :class="'codemirror overflow-y-auto'"
        :model-value="getFileContent(filePath)"
        @update:model-value="(val) => setFileContent(filePath, val)"
        :placeholder="$t('UI-dialog.editor-placeholder-csv')"
        :autofocus="currentOpenFile === filePath"
        :indent-with-tab="true"
        :tab-size="4"
        :extensions="csvExtensions"
        :tabindex="0"
        @ready="(payload) => handleReadyFile(filePath, payload)"
        @change="handleChange"
        data-testid="csv-editor"
        :style="{ height: '100%' }"
        class="editor-with-file-bar"
      />

      <!-- Markdown files -->
      <codemirror
        v-else-if="isMarkdownFileType(filePath)"
        v-show="
          currentOpenFile === filePath &&
          !markdownPreview &&
          !isViewerMode(filePath)
        "
        :class="'codemirror overflow-y-auto'"
        :model-value="getFileContent(filePath)"
        @update:model-value="(val) => setFileContent(filePath, val)"
        :placeholder="$t('UI-dialog.editor-placeholder-markdown')"
        :autofocus="currentOpenFile === filePath"
        :indent-with-tab="true"
        :tab-size="4"
        :extensions="plainTextExtensions"
        :tabindex="0"
        @ready="(payload) => handleReadyFile(filePath, payload)"
        @change="handleChange"
        data-testid="markdown-editor"
        :style="{ height: '100%' }"
        class="editor-with-file-bar"
      />

      <!-- Recognised text files (.txt, .js, .ts, .html, …) -->
      <codemirror
        v-else-if="isRecognizedTextFile(filePath)"
        v-show="currentOpenFile === filePath && !isViewerMode(filePath)"
        :class="'codemirror overflow-y-auto'"
        :model-value="getFileContent(filePath)"
        @update:model-value="(val) => setFileContent(filePath, val)"
        :placeholder="$t('UI-dialog.editor-placeholder-text')"
        :autofocus="currentOpenFile === filePath"
        :indent-with-tab="true"
        :tab-size="4"
        :extensions="plainTextExtensions"
        :tabindex="0"
        @ready="(payload) => handleReadyFile(filePath, payload)"
        @change="handleChange"
        data-testid="plain-text-editor"
        :style="{ height: '100%' }"
        class="editor-with-file-bar"
      />

      <!-- Catch-all: unrecognized file types – view-only raw text, not editable -->
      <template v-else>
        <div class="raw-viewer-wrapper" v-show="currentOpenFile === filePath">
          <codemirror
            :class="'codemirror overflow-y-auto'"
            :model-value="getFileContent(filePath)"
            :autofocus="currentOpenFile === filePath"
            :indent-with-tab="true"
            :tab-size="4"
            :extensions="readOnlyExtensions"
            :tabindex="0"
            @ready="(payload) => handleReadyFile(filePath, payload)"
            data-testid="raw-text-editor"
            :style="{ height: '100%' }"
            class="editor-with-file-bar"
          />
          <div class="raw-viewer-info-overlay">
            <v-icon size="14" class="mr-1">mdi-file-alert-outline</v-icon>
            {{ $t("file-viewer.unrecognized-file") }}
          </div>
        </div>
      </template>
    </template>

    <!-- CSV Table View -->
    <CsvViewer
      v-if="isCsvFile && csvTableView"
      :csv-content="code"
      :file-name="displayFileName"
      style="height: 100%"
    />

    <!-- Markdown Preview for .md files -->
    <MarkdownViewer
      v-if="isMarkdownFile && markdownPreview"
      :md-content="code"
      :file-name="displayFileName"
      style="height: 100%"
    />

    <!-- Database Viewer for SQLite database files -->
    <DatabaseViewer
      v-else-if="isDatabaseFile && fileBlob"
      :blob="fileBlob"
      :file-name="displayFileName"
    />

    <!-- Image Viewer for image files -->
    <ImageViewer
      v-else-if="isImageFile && fileBlob"
      :file-path="currentOpenFile"
      :blob="fileBlob"
      :file-name="displayFileName"
    />

    <!-- Audio Viewer for audio files -->
    <AudioViewer
      v-else-if="isAudioFile && fileBlob"
      :file-path="currentOpenFile"
      :blob="fileBlob"
      :file-name="displayFileName"
    />

    <!-- PDF Viewer for PDF files -->
    <PdfViewer
      v-else-if="isPdfFile && fileBlob"
      :file-path="currentOpenFile"
      :blob="fileBlob"
      :file-name="displayFileName"
    />

    <!-- Video Viewer for video files -->
    <VideoViewer
      v-else-if="isVideoFile && fileBlob"
      :file-path="currentOpenFile"
      :blob="fileBlob"
      :file-name="displayFileName"
    />

    <!-- Font Viewer for font files -->
    <FontViewer
      v-else-if="isFontFile && fileBlob"
      :file-name="displayFileName"
      :blob="fileBlob"
    />

    <!-- Archive Viewer for archive files -->
    <ArchiveViewer
      v-else-if="isArchiveFile && fileBlob"
      :file-name="displayFileName"
      :file-path="currentOpenFile"
      :blob="fileBlob"
    />

    <!-- Empty / unloadable known binary file -->
    <div v-else-if="isKnownBinaryFile" class="empty-binary-viewer">
      <v-icon size="64" color="grey-lighten-1">mdi-file-alert-outline</v-icon>
      <p class="empty-binary-text">
        {{ $t("file-viewer.empty-file") }}
      </p>
    </div>

    <!-- Plain Text Editor for other text files -->
    <!-- Handled by the loop above -->

    <div class="code-controls">
      <!-- CSV Table View Toggle -->
      <v-btn
        v-if="isCsvFile"
        @click.stop="csvTableView = !csvTableView"
        :color="csvTableView ? 'primary' : 'default'"
        icon
        class="mr-2"
      >
        <v-icon>{{ csvTableView ? "mdi-code-tags" : "mdi-table" }}</v-icon>
        <v-tooltip activator="parent" location="bottom">
          {{ csvTableView ? "Switch to Text View" : "Switch to Table View" }}
        </v-tooltip>
      </v-btn>

      <!-- Markdown Preview Toggle -->
      <v-btn
        v-if="isMarkdownFile"
        @click.stop="markdownPreview = !markdownPreview"
        :color="markdownPreview ? 'primary' : 'default'"
        icon
        class="mr-2"
      >
        <v-icon>{{ markdownPreview ? "mdi-code-tags" : "mdi-eye" }}</v-icon>
        <v-tooltip activator="parent" location="bottom">
          {{ markdownPreview ? "Switch to Raw View" : "Switch to Preview" }}
        </v-tooltip>
      </v-btn>

      <v-btn
        class="mr-2"
        v-if="
          voiceMode && (isPythonFile || isCsvFile || (isTextFile && !isCsvFile))
        "
        @click.stop="speakEditorCode"
        icon
        color="primary"
      >
        <v-icon>mdi-volume-high</v-icon>
        <v-tooltip activator="parent" location="bottom"
          >{{ $t("console.read-output") }}
        </v-tooltip>
      </v-btn>
      <v-btn
        v-if="
          voiceMode && (isPythonFile || isCsvFile || (isTextFile && !isCsvFile))
        "
        @click.stop="abortSpeech"
        icon
        color="primary"
      >
        <v-icon>mdi-stop</v-icon>
        <v-tooltip activator="parent" location="bottom"
          >{{ $t("console.stop-read") }}
        </v-tooltip>
      </v-btn>
    </div>
  </div>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { abortSpeech, speakCode } from "@/sound/textToSpeech";
import {
  getFileExtension,
  getFileTypeConfig,
} from "@/ui/FileSystem/utils/fileTypes";
import { postToParent } from "@/utils";
import { pythonLanguage } from "@codemirror/lang-python";
import { Compartment, EditorState, Prec } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import { tigerPythonLanguage } from "@tigerpython/codemirror-lang-tigerpython";
import { storeToRefs } from "pinia";
import { computed, defineComponent, onMounted, ref, watchEffect } from "vue";
import { Codemirror } from "vue-codemirror";
import { readFileFS } from "../../file_system/fs_main";
import {
  csvHighlightExtension,
  csvHighlightTheme,
} from "../Editor/extensions/csvHighlight";
import { syntaxHighlightExtension } from "../Editor/extensions/syntaxHighlight";
import { codeStore } from "./codeStore";
import { copyPasteSupport } from "./dnd/copypaste";
import { dndSupport } from "./dnd/dnd";
import { toolTipStore } from "./extensions/codeErrorTooltipStore";
import {
  breakpointGutter,
  lineHighlightField,
} from "./extensions/debuggerExtension";
import { dropCursor } from "./extensions/dropcursor";
import {
  referenceSearchExtension,
  wordHoverToolTip,
} from "./extensions/searchExtension";
import ArchiveViewer from "./FileViewers/ArchiveViewer.vue";
import AudioViewer from "./FileViewers/AudioViewer.vue";
import CsvViewer from "./FileViewers/CsvViewer.vue";
import DatabaseViewer from "./FileViewers/DatabaseViewer.vue";
import FontViewer from "./FileViewers/FontViewer.vue";
import ImageViewer from "./FileViewers/ImageViewer.vue";
import MarkdownViewer from "./FileViewers/MarkdownViewer.vue";
import PdfViewer from "./FileViewers/PdfViewer.vue";

import VideoViewer from "./FileViewers/VideoViewer.vue";

export default defineComponent({
  components: {
    Codemirror,
    ImageViewer,
    AudioViewer,
    CsvViewer,
    DatabaseViewer,
    PdfViewer,
    VideoViewer,
    FontViewer,
    MarkdownViewer,
    ArchiveViewer,
  },
  props: {
    hasFileNameBar: {
      type: Boolean,
      default: false,
    },
  },
  setup() {
    let debugExt = new Compartment();

    const codeStr = codeStore();
    const { trackEdit, resetEditCounter, setFileContent, getFileContent } =
      codeStr;

    // Track which text files have been opened (for rendering CodeMirror instances)
    const openTextFiles = ref<Set<string>>(new Set());

    // Create an extension to track document changes for auto-save
    const changeTrackingExtension = EditorView.updateListener.of((update) => {
      // Only track actual document changes (not selection changes)
      if (update.docChanged) {
        trackEdit();
      }
    });

    const { voiceMode, voiceRate, vanillaPython } =
      storeToRefs(appStateStore());

    // Full extensions for Python files with syntax highlighting and all features
    let pythonExtensions = [
      vanillaPython.value ? pythonLanguage : tigerPythonLanguage,
      toolTipStore().errorExtension(),
      syntaxHighlightExtension,
      dropCursor(),
      dndSupport(),
      copyPasteSupport(),
      Prec.high(debugExt.of([])),
      referenceSearchExtension,
      wordHoverToolTip(),
      changeTrackingExtension,
    ];

    // Minimal extensions for plain text files (no syntax highlighting, but with line numbers)
    let plainTextExtensions = [
      lineNumbers(),
      dropCursor(),
      dndSupport(),
      copyPasteSupport(),
      changeTrackingExtension,
    ];

    // CSV extensions with column highlighting
    let csvExtensions = [
      lineNumbers(),
      csvHighlightExtension,
      csvHighlightTheme,
      dropCursor(),
      dndSupport(),
      copyPasteSupport(),
      changeTrackingExtension,
    ];

    // Read-only extensions for unrecognized files (category 3 – view only, no editing)
    const readOnlyExtensions = [lineNumbers(), EditorState.readOnly.of(true)];

    const { view, editorViews } = storeToRefs(codeStore());
    // Reconfigure debug extensions on all editor views whenever debugMode changes
    watchEffect(() => {
      editorViews.value.forEach((editorView) => {
        editorView.dispatch({
          effects: debugExt.reconfigure(
            appStateStore().debugMode
              ? [breakpointGutter, lineHighlightField]
              : [],
          ),
        });
      });
    });

    const { code, currentOpenFile } = storeToRefs(codeStr);

    // Wrapper for handleReady that includes the file path
    function handleReadyFile(
      filePath: string,
      payload: {
        view: EditorView;
        state: EditorState;
        container: HTMLDivElement;
      },
    ) {
      codeStr.handleReady(filePath, payload);
    }

    // Reactive state for file content
    const fileBlob = ref<Blob | null>(null);
    const csvTableView = ref<boolean>(false);

    // File type helpers – all use the centralised fileTypes config

    /** Returns the category key for a file (e.g. "code", "data", "media"). */
    function getFileCategory(fileName: string): string {
      return getFileTypeConfig(fileName).category;
    }

    /**
     * Returns true for files with a recognised text category (code, document, data)
     * that do NOT have a dedicated binary viewer. These get a plain-text CodeMirror
     * editor with the standard placeholder. Everything else (category "generic")
     * falls through to the raw catch-all.
     */
    function isRecognizedTextFile(fileName: string): boolean {
      if (isKnownBinaryFileType(fileName)) return false;
      const category = getFileCategory(fileName);
      return category !== "generic";
    }

    /** Returns true for .py / .pyw files (TigerPython / Python). */
    function isPythonFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return ext === ".py" || ext === ".pyw";
    }

    /** Returns true for .csv / .tsv files. */
    function isCsvFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return ext === ".csv" || ext === ".tsv";
    }

    /** Returns true for image files (uses icon discriminator within the "media" category). */
    function isImageFileType(fileName: string): boolean {
      const category = getFileCategory(fileName);
      const config = getFileTypeConfig(fileName);
      return category === "media" && config.icon === "mdi-image";
    }

    /** Returns true for audio files (uses icon discriminator within the "media" category). */
    function isAudioFileType(fileName: string): boolean {
      const category = getFileCategory(fileName);
      const config = getFileTypeConfig(fileName);
      return category === "media" && config.icon === "mdi-music";
    }

    /** Returns true for .pdf files (by extension). */
    function isPdfFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return ext === ".pdf";
    }

    /**
     * Returns true when the Blob's MIME type indicates a PDF.
     * Used as a fallback when the file extension is missing or ambiguous.
     */
    function isPdfBlob(blob: Blob | null): boolean {
      if (!blob) return false;
      return blob.type === "application/pdf" || blob.type.includes("pdf");
    }

    /** Returns true for video files (uses icon discriminator within the "media" category). */
    function isVideoFileType(fileName: string): boolean {
      const category = getFileCategory(fileName);
      const config = getFileTypeConfig(fileName);
      return category === "media" && config.icon === "mdi-video";
    }

    /** Returns true for font files (.ttf, .otf, .woff, .woff2). */
    function isFontFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return [
        ".ttf",
        ".otf",
        ".woff",
        ".woff2",
        ".TTF",
        ".OTF",
        ".WOFF",
        ".WOFF2",
      ].includes(ext);
    }

    /**
     * Returns true for file types that have a dedicated binary viewer component.
     * Anything not matching this will be decoded as text and shown in CodeMirror.
     */
    function isKnownBinaryFileType(fileName: string): boolean {
      return (
        isImageFileType(fileName) ||
        isAudioFileType(fileName) ||
        isPdfFileType(fileName) ||
        isVideoFileType(fileName) ||
        isFontFileType(fileName) ||
        isDatabaseFileType(fileName) ||
        isArchiveFileType(fileName)
      );
    }

    /** Returns true for archive files (.zip, .tar, .gz, etc.). */
    function isArchiveFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return [".zip", ".tar", ".gz", ".tgz", ".bz2", ".7z", ".rar"].includes(
        ext,
      );
    }

    /** Returns true for Markdown files (.md, .markdown). */
    function isMarkdownFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return ext === ".md" || ext === ".markdown";
    }

    /** Returns true for SQLite database files (.db, .sqlite, .sqlite3, .db3). */
    function isDatabaseFileType(fileName: string): boolean {
      const ext = getFileExtension(fileName);
      return [".db", ".sqlite", ".sqlite3", ".db3"].includes(ext);
    }

    /**
     * Returns true when the editor should be hidden in favour of the inline viewer.
     * Currently applies to CSV (table view) and Markdown (preview mode).
     * Binary files (image, PDF, video, etc.) use separate viewer components
     * outside the v-for loop and are never passed through this check.
     */
    function isViewerMode(fileName: string): boolean {
      if (isCsvFileType(fileName)) {
        return csvTableView.value;
      }
      if (isMarkdownFileType(fileName)) {
        return markdownPreview.value;
      }
      return false;
    }

    // Computed properties for file types
    // True for any file that is not a known binary type with a dedicated viewer
    const isTextFile = computed(
      () => !isKnownBinaryFileType(currentOpenFile.value || ""),
    );
    const isKnownBinaryFile = computed(() =>
      isKnownBinaryFileType(currentOpenFile.value || ""),
    );
    const isPythonFile = computed(() =>
      isPythonFileType(currentOpenFile.value || "main.py"),
    );
    const isCsvFile = computed(() =>
      isCsvFileType(currentOpenFile.value || ""),
    );
    const isImageFile = computed(() =>
      isImageFileType(currentOpenFile.value || ""),
    );
    const isAudioFile = computed(() =>
      isAudioFileType(currentOpenFile.value || ""),
    );
    const isPdfFile = computed(() => {
      const byExtension = isPdfFileType(currentOpenFile.value || "");
      const byBlob = isPdfBlob(fileBlob.value);
      return byExtension || byBlob;
    });
    const isVideoFile = computed(() =>
      isVideoFileType(currentOpenFile.value || ""),
    );
    const isFontFile = computed(() =>
      isFontFileType(currentOpenFile.value || ""),
    );
    const isMarkdownFile = computed(() =>
      isMarkdownFileType(currentOpenFile.value || ""),
    );
    const isDatabaseFile = computed(() =>
      isDatabaseFileType(currentOpenFile.value || ""),
    );
    const isArchiveFile = computed(() =>
      isArchiveFileType(currentOpenFile.value || ""),
    );

    // Computed property for displaying the current file name
    const displayFileName = computed(() => {
      return currentOpenFile.value || "main.py";
    });

    // Display the selected file from the file system in the Editor
    if (typeof window !== "undefined") {
      window.addEventListener("open-file-from-fs", async (event: Event) => {
        const detail = (event as CustomEvent).detail;
        if (detail && typeof detail.fileName === "string") {
          try {
            // Reset edit counter when switching files
            // Set it to -1 to compensate for the initial onChange event that will be triggered when the file content is set
            resetEditCounter(-1);

            const knownBinary = isKnownBinaryFileType(detail.fileName);
            const result = await readFileFS(
              detail.fileName,
              knownBinary ? "bytes" : "text",
            );

            if (knownBinary) {
              // Known binary/media file – use dedicated viewer (empty files
              // included: an empty blob still routes to the empty-binary panel)
              codeStr.currentOpenFile = detail.fileName;
              sessionStorage.setItem("currentOpenFile", detail.fileName);
              fileBlob.value = result.blob;
            } else {
              setFileContent(detail.fileName, result.content);
              codeStr.currentOpenFile = detail.fileName;
              sessionStorage.setItem("currentOpenFile", detail.fileName);
              fileBlob.value = null;
              // Always add to openTextFiles – the catch-all CodeMirror handles any text content
              openTextFiles.value.add(detail.fileName);
              // Restore cursor position and focus editor after content is loaded
              setTimeout(() => {
                codeStr.restoreCursorPosition(detail.fileName);
                codeStr.view?.focus();
              }, 50);
            }
          } catch (error) {
            console.error("Failed to read file:", error);
            setFileContent(detail.fileName, "");
            codeStr.currentOpenFile = detail.fileName;
            fileBlob.value = null;
          }
        }
      });
    }

    const { getCurrentLineNumber } = codeStr;

    // Toggle for markdown preview vs raw editor (mirrors csvTableView behavior)
    const markdownPreview = ref<boolean>(true);

    /** Notifies the parent frame that the currently open file has been edited. */
    function handleChange() {
      postToParent("files_changed", [currentOpenFile.value]);
    }

    function speakEditorCode() {
      const lines = code.value.split("\n");
      const text = lines.slice(getCurrentLineNumber() - 1).join("\n");
      speakCode(text);
    }

    // Reads a file, retrying briefly - the workspace's in-memory filesystem
    // (fileWorker.ts) is populated by FileSystemSidebar's initializeFileSystem()
    // on the same `fsReady` mount tick as this component, with no ordering
    // guarantee between the two, so a file that legitimately exists can still
    // 404 for the first few hundred ms after a reload.
    async function readFileFSWithRetry(
      path: string,
      as: "text" | "bytes",
      attempts = 10,
      delayMs = 100,
    ): Promise<Awaited<ReturnType<typeof readFileFS>>> {
      for (let i = 0; i < attempts; i++) {
        try {
          return await readFileFS(path, as);
        } catch (error) {
          if (i === attempts - 1) throw error;
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
      throw new Error("unreachable");
    }

    // Initialize editor with the current open file from sessionStorage on mount
    onMounted(async () => {
      let fileToLoad =
        codeStr.currentOpenFile || sessionStorage.getItem("currentOpenFile");

      if (fileToLoad) {
        try {
          const knownBinary = isKnownBinaryFileType(fileToLoad);
          const result = await readFileFSWithRetry(
            fileToLoad,
            knownBinary ? "bytes" : "text",
          );

          if (knownBinary) {
            // Known binary/media file – use dedicated viewer (empty files
            // included: an empty blob still routes to the empty-binary panel)
            fileBlob.value = result.blob;
            codeStr.currentOpenFile = fileToLoad;
          } else {
            setFileContent(fileToLoad, result.content);
            fileBlob.value = null;
            codeStr.currentOpenFile = fileToLoad;

            // Always add to openTextFiles – the catch-all CodeMirror handles any text content
            openTextFiles.value.add(fileToLoad);

            // Restore cursor position and focus after content is loaded
            setTimeout(() => {
              codeStr.restoreCursorPosition(fileToLoad);
              codeStr.view?.focus();
            }, 100);
          }
        } catch (error) {
          // fileToLoad genuinely doesn't exist in the (in-memory, non-
          // persistent) workspace, e.g. a name left over in
          // sessionStorage from before a reload wiped the filesystem. Fall
          // back to main.py (created by initializeFileSystem()) instead of
          // reopening an empty buffer under the stale name, which would
          // otherwise get re-persisted to sessionStorage and stick around
          // across every future reload.
          console.log(
            `Failed to load file ${fileToLoad}: falling back to main.py`,
          );
          sessionStorage.removeItem("currentOpenFile");
          const fallback = "main.py";
          try {
            const result = await readFileFSWithRetry(fallback, "text");
            setFileContent(fallback, result.content);
            fileBlob.value = null;
            codeStr.currentOpenFile = fallback;
            sessionStorage.setItem("currentOpenFile", fallback);
            openTextFiles.value.add(fallback);
          } catch {
            // Fallback also missing (e.g. workspace is empty) - leave an
            // empty, unpersisted buffer; don't write anything to
            // sessionStorage so this self-heals on the next reload.
            setFileContent(fallback, "");
            fileBlob.value = null;
            codeStr.currentOpenFile = fallback;
            openTextFiles.value.add(fallback);
          }

          setTimeout(() => {
            codeStr.view?.focus();
          }, 100);
        }
      } else {
        // No file in sessionStorage, leave editor empty
        fileBlob.value = null;
      }

      // Reset edit counter on mount
      resetEditCounter();
    });

    return {
      pythonExtensions,
      plainTextExtensions,
      csvExtensions,
      readOnlyExtensions,
      handleReadyFile,
      getFileContent,
      setFileContent,
      openTextFiles,
      code,
      handleChange,
      voiceMode,
      voiceRate,
      abortSpeech,
      speakEditorCode,
      vanillaPython,
      displayFileName,
      isTextFile,
      isPythonFile,
      isCsvFile,
      isImageFile,
      isAudioFile,
      isPdfFile,
      isFontFile,
      isVideoFile,
      isMarkdownFile,
      isDatabaseFile,
      isArchiveFile,
      isKnownBinaryFile,
      fileBlob,
      csvTableView,
      markdownPreview,
      currentOpenFile,
      isPythonFileType,
      isCsvFileType,
      isMarkdownFileType,
      isRecognizedTextFile,
      isViewerMode,
    };
  },
});
</script>

<style>
.cm-editor.cm-focused {
  outline: 2px solid "#FFFFAA";
}
.cm-editor {
  background-color: rgb(var(--v-theme-background));
}
.vanillapython .cm-gutter {
  background-color: rgb(var(--v-theme-secondary-vanilla));
}

.cm-gutterElement {
  color: rgb(var(--v-theme-lineno));
}

.cm-activeLineGutter {
  background-color: rgb(var(--v-theme-linefocusbg)) !important;
}

.cm-gutter:not(.vanillapython *) {
  background-color: rgb(var(--v-theme-secondary));
}

.post .CodeMirror :last-child {
  margin-bottom: 0.5em;
}

.editor-container {
  position: relative;
  height: 100%;
}

.editor-container.with-file-bar {
  height: calc(100% - 44px);
}

.file-name-bar {
  background: rgb(48, 105, 152);
  border-bottom: 1px solid rgb(var(--v-theme-outline));
  padding: 0.5em 1em;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-on-surface-variant));
  display: flex;
  align-items: center;
  min-height: 40px;
  flex-shrink: 0;
}

.file-name-text {
  font-weight: 500;
  color: rgb((255, 255, 255));
}

.editor-with-file-bar {
  flex: 1;
  height: calc(100% - 40px) !important;
}

.codeMirror {
  height: 100%;
}

.code-controls {
  position: absolute;
  top: 10px;
  right: 10px;
}

/* Plain text editor styling - simpler appearance but consistent line numbers */
.editor-container [data-testid="plain-text-editor"] .cm-editor {
  font-family: "Courier New", "Monaco", "Menlo", monospace;
}

.editor-container [data-testid="plain-text-editor"] .cm-gutter {
  background-color: rgb(var(--v-theme-secondary));
}

.editor-container [data-testid="plain-text-editor"] .cm-gutterElement {
  color: rgb(var(--v-theme-lineno));
}

.editor-container [data-testid="plain-text-editor"] .cm-activeLineGutter {
  background-color: rgb(var(--v-theme-linefocusbg)) !important;
}

/* Empty / unloadable binary file placeholder */
.empty-binary-viewer {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 1rem;
  color: rgb(var(--v-theme-on-surface-variant));
}

.empty-binary-text {
  font-size: 1rem;
  text-align: center;
  margin: 0;
}

/* Wrapper for the read-only raw viewer (unrecognized file types) */
.raw-viewer-wrapper {
  position: relative;
  height: 100%;
}

.raw-viewer-info-overlay {
  position: absolute;
  top: 8px;
  right: 22px;
  z-index: 10;
  display: flex;
  align-items: center;
  background: rgba(var(--v-theme-surface-variant), 0.92);
  color: rgb(var(--v-theme-on-surface-variant));
  font-size: 0.72rem;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 12px;
  border: 1px solid rgba(var(--v-theme-outline), 0.5);
  pointer-events: none;
  letter-spacing: 0.02em;
  backdrop-filter: blur(4px);
}

/* CSV editor styling - similar to plain text but optimized for CSV */
.editor-container [data-testid="csv-editor"] .cm-editor {
  font-family: "Monaco", "Menlo", "Consolas", monospace;
}

.editor-container [data-testid="csv-editor"] .cm-gutter {
  background-color: rgb(var(--v-theme-secondary));
}

.editor-container [data-testid="csv-editor"] .cm-gutterElement {
  color: rgb(var(--v-theme-lineno));
}

.editor-container [data-testid="csv-editor"] .cm-activeLineGutter {
  background-color: rgb(var(--v-theme-linefocusbg)) !important;
}
</style>
