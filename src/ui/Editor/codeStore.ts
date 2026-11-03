import { SQLiteService } from "@/database/handleSqlite";
import { getTypeFromExtension, isTextFile } from "@/file_system/fileTypeUtils";
import type { FilesChangedDetail } from "@/file_system/fileWorkerClient";
import {
  addFileFS,
  clearAllFS,
  getAllFilesAndDirectoriesFS,
  readFileFS,
  setFilesFS,
} from "@/file_system/fs_main";
import { deviceStore } from "@/devices/deviceStore";
import {
  FLAT_DEVICE_RUN_FILE,
  isFlatFilesystemDevice,
} from "@/devices/flatFilesystem";
import { i18n } from "@/localisation";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { checkAndUpdateRunFile } from "@/ui/FileSystem/composables/useFileSystemState";
import { checkValidityFiles, uploadFile } from "@/utils";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { Midi } from "@tonejs/midi";
import { defineStore } from "pinia";
import { computed, Ref, ref, shallowRef, watch } from "vue";
import { userInputStore } from "../UserInput/userInputStore";

export const codeStore = defineStore("codeStore", () => {
  /**
   * Map to store editor views for each file
   * Key: file path, Value: EditorView instance
   */
  const editorViews = ref<Map<string, EditorView>>(new Map());

  /**
   * Map to store editor states for each file
   * Key: file path, Value: EditorState instance
   */
  const editorStates = ref<Map<string, EditorState>>(new Map());

  /**
   * Map to store code content for each file
   * Key: file path, Value: code string
   */
  const fileContents = ref<Map<string, string>>(new Map());

  /**
   * The "view" is the part of the editor that the user sees—a DOM component that
   * displays the editor state and allows text input.
   */
  const view: Ref<EditorView | null> = shallowRef(null);

  /**
   * The editor's state is made up of a current document and a selection.
   */
  const state: Ref<EditorState | null> = shallowRef(null);

  const isLocalFolder = ref(sessionStorage.getItem("isLocalFolder") === "true");
  const localFolderPath = ref(sessionStorage.getItem("localFolderPath") || "");

  /**
   * Called by CodeMirror when an editor mounts. Registers the EditorView and
   * EditorState for the given file so they can be retrieved later
   * (e.g. for debug-extension reconfiguration).
   * @param filePath - The file the editor instance belongs to
   * @param payload  - CodeMirror view, state, and container provided by vue-codemirror
   */
  function handleReady(
    filePath: string,
    payload: {
      view: EditorView;
      state: EditorState;
      container: HTMLDivElement;
    },
  ) {
    editorViews.value.set(filePath, payload.view);
    editorStates.value.set(filePath, payload.state);
    view.value = payload.view;
    state.value = payload.state;
  }

  /**
   * Path of the file currently open in the editor.
   * Persists in sessionStorage so it survives page reloads.
   */
  const currentOpenFile = ref(
    sessionStorage.getItem("currentOpenFile") || "main.py",
  );

  /**
   * Sets the content for a specific file
   * Only updates the in-memory Map for currently active editors.
   * The file worker (via readFileFS/addFileFS) is the single source of truth.
   * @param filePath - The file path
   * @param content - The content to set
   */
  function setFileContent(filePath: string, content: string) {
    fileContents.value.set(filePath, content);
  }

  /**
   * Reloads the currently-open file's content from the file worker after an
   * external change (a running Python script, git, OneDrive, or another
   * tab/editor path writing through the shared filesystem).
   */
  async function refreshCurrentOpenFileFromDisk() {
    const filePath = currentOpenFile.value;
    if (!filePath) return;
    try {
      if (isTextFile(getTypeFromExtension(filePath), filePath)) {
        const result = await readFileFS(filePath, "text");
        setFileContent(filePath, result.content);
      } else {
        window.dispatchEvent(
          new CustomEvent("open-file-from-fs", {
            detail: { fileName: filePath },
          }),
        );
      }
    } catch (error) {
      console.warn(
        `[codeStore] Could not refresh editor for ${filePath}:`,
        error,
      );
    }
  }

  // Listens for file-worker-originated changes (see fileWorkerClient.ts) and
  // refreshes the open editor buffer if the changed file is the one
  // currently displayed. `changedFiles` undefined means the trigger site
  // didn't know the exact affected set (a batched operation) - treat that as
  // "assume it might be relevant" rather than silently skipping the refresh.
  window.addEventListener("files-fs-changed", (event: Event) => {
    const changedFiles = (event as CustomEvent<FilesChangedDetail>).detail
      ?.changedFiles;
    if (changedFiles && !changedFiles.includes(currentOpenFile.value)) return;
    refreshCurrentOpenFileFromDisk();
  });

  /**
   * Gets the content for a specific file from the in-memory cache.
   * Only returns content for files that are currently loaded in editors.
   * For loading files from disk, use readFileFS() instead.
   * @param filePath - The file path
   * @returns The content or empty string if not in cache
   */
  function getFileContent(filePath: string): string {
    return fileContents.value.get(filePath) || "";
  }

  /**
   * Reactive shorthand for the content of the currently open file.
   * Reading returns the in-memory cached content; writing updates the cache.
   */
  const code = computed({
    get: () => {
      return getFileContent(currentOpenFile.value);
    },
    set: (value: string) => {
      setFileContent(currentOpenFile.value, value);
    },
  });

  // Watch currentOpenFile and update view/state refs when it changes
  watch(currentOpenFile, (newFile) => {
    const fileView = editorViews.value.get(newFile);
    const fileState = editorStates.value.get(newFile);
    if (fileView && fileState) {
      // Cast to avoid type inference issues with storeToRefs
      view.value = fileView as any;
      state.value = fileState as any;
    }
  });

  /**
   * The file that should be executed when the run button is clicked.
   * Persists in sessionStorage. Empty string means no run file is set.
   */
  const runFile = ref(sessionStorage.getItem("runFile") || "");

  /**
   * The file that is currently being executed.
   * Used for showing loading state on the correct file button.
   */
  const currentlyExecutingFile = ref("");

  /**
   * Map to store cursor positions for each file
   * Key: file path, Value: cursor position (line, column)
   */
  const cursorPositions = ref<Map<string, { line: number; col: number }>>(
    new Map(),
  );

  /**
   * Counter for tracking number of edits since last save
   */
  const editsSinceLastSave = ref(0);

  /**
   * Number of edits required before triggering auto-save
   */
  const autosaveEditThreshold = computed(() => (isLocalFolder.value ? 1 : 5));

  // Initialize fileContents from sessionStorage for backward compatibility
  if (sessionStorage.getItem("code")) {
    const mainPyContent = sessionStorage.getItem("code") as string;
    fileContents.value.set("main.py", mainPyContent);
  }

  /**
   * Opens a file-picker dialog and uploads the chosen file into the virtual IndexedDB
   *
   * ! This is the older "Add File" flow that is still used in the options bar.
   * It doesn't correctly work with the new multi-file system anymore,
   * consider replacing it with the new "Upload Files" flow from the file system sidebar.
   *
   * - MIDI (.mid) files are pre-processed into a JSON representation.
   * - Audio (.wav / .aif / .aiff) files are stored as typed Blobs.
   * - All other files are stored as-is.
   * Calls checkAndUpdateRunFile afterwards to keep the run-file pointer valid.
   */
  async function addFile() {
    const obj = await uploadFile();

    // add compatibility for MIDI files
    if (obj.name.endsWith(".mid")) {
      if (isArrayBuffer(obj.data)) {
        const midi = new Midi(obj.data);
        const ppq = midi.header.ppq;

        // pre-process MIDI data in the frontend
        const midi_data = midi.tracks.map((track) => ({
          instrument: track.instrument.number,
          title: track.name || "untitled",
          notes: track.notes.map((note) => ({
            pitch_name: note.name,
            midi_pitch: note.midi,
            time: note.time,
            ticks: note.ticks,
            duration: note.duration,
            velocity: note.velocity,
          })),
        }));

        console.log("processed midi data:", midi_data);
        console.log(
          "final JSON being sent:",
          JSON.stringify(midi_data, null, 2),
        );
        await addFileFS(obj.name + ".json", JSON.stringify(midi_data));
      } else {
        console.error("uploaded file is not an ArrayBuffer");
      }
      // also .wav/.aif file support for AudioSample upload
    } else if (
      obj.name.endsWith(".wav") ||
      obj.name.endsWith(".aif") ||
      obj.name.endsWith(".aiff")
    ) {
      let fileType = "";
      if (obj.name.endsWith(".wav")) {
        fileType = "audio/wav";
      } else if (obj.name.endsWith(".aif") || obj.name.endsWith(".aiff")) {
        fileType = "audio/aiff";
      }
      const blob = new Blob([obj.data], { type: fileType });
      console.log("audio file uploaded, Blob:", blob);

      // store Blob directly
      await addFileFS(obj.name, blob);
    } else {
      await addFileFS(obj.name, obj.data);
    }

    // Keep the run-file pointer valid after a new file is added
    await checkAndUpdateRunFile();
  }

  /** Type guard — returns true when data is an ArrayBuffer (needed for MIDI upload). */
  function isArrayBuffer(data: any): data is ArrayBuffer {
    return data instanceof ArrayBuffer;
  }

  /**
   * Asks the user for confirmation and then deletes all files from the virtual
   * file system. Returns false if the user cancels.
   *
   * Shared by the Options drawer's "Clear" button (which leaves multi-file
   * mode afterwards - see its own click handler) and the file drawer's
   * "Delete all files" (which stays in multi-file mode and re-adds main.py
   * right after) - so this function itself must not touch multi-file mode.
   */
  async function clearFiles(
    needsConfirmation: boolean = true,
  ): Promise<boolean> {
    if (
      needsConfirmation &&
      (await userInputStore().textInput(
        //@ts-ignore
        i18n.global.t("options-bar.clear-files-confirm"),
        "",
        "bool",
      )) == "False"
    ) {
      return false;
    }
    await clearAllFS();
    return true;
  }

  const dataBaseNotEmptyRef = ref(
    JSON.parse(localStorage.getItem("databaseNotEmpty") || "false"),
  );
  const databaseNotEmpty = computed({
    get: () => dataBaseNotEmptyRef.value,
    set: (value: boolean) => {
      dataBaseNotEmptyRef.value = value;
      localStorage.setItem("databaseNotEmpty", JSON.stringify(value));
    },
  });
  /**
   * Asks the user for confirmation and then wipes the SQLite databases store
   * from IndexedDB. Resets the pyodide runtime afterwards.
   */
  async function clearDatabase() {
    if (
      (await userInputStore().textInput(
        i18n.global.t("top-bar.database-remove-dialog"),
        "",
        "bool",
      )) == "False"
    ) {
      return;
    }
    const sqlite = new SQLiteService();
    await sqlite.clearStore(); // wipes the "databases" store
    pyodideStore().pyodideInitQueue();
    databaseNotEmpty.value = false;
    console.info("IndexedDB ‘databases’ store cleared");
  }
  /**
   *
   * @param files an array of objects containing file data
   */
  async function setFiles(
    files: Record<string, { name: string; data: string }>,
  ) {
    checkValidityFiles(files);
    if (Object.keys(files).length === 0) {
      return;
    }
    await setFilesFS(files);
    let fileSet = false;
    for (const name in files) {
      const file = files[name];
      if ("main.py" == file.name) {
        code.value = file["data"] as string;
        sessionStorage.setItem("code", file["data"] as string);
        fileSet = true;
      }
    }
    if (!fileSet) {
      code.value = Object.values(files)[0]["data"] as string;
      sessionStorage.setItem("code", Object.values(files)[0]["data"] as string);
      currentOpenFile.value = Object.values(files)[0]["name"] as string;
    }
  }

  /**
   * Returns the 1-based line number of the primary cursor in the currently active view.
   * Returns 0 if no view is available.
   */
  function getCurrentLineNumber(): number {
    const currentView = view.value;
    if (currentView) {
      const pos = currentView.state.selection.main.head;
      if (typeof pos === "number") {
        const line = currentView.state.doc.lineAt(pos);
        if (line) {
          return line.number;
        }
      }
    }
    return 0;
  }

  /**
   * Saves the current cursor position for the specified file
   * @param filePath - The file path to save the position for
   */
  function saveCursorPosition(filePath: string) {
    const fileView = editorViews.value.get(filePath);
    if (fileView) {
      const pos = fileView.state.selection.main.head;
      const line = fileView.state.doc.lineAt(pos);
      const col = pos - line.from;
      cursorPositions.value.set(filePath, { line: line.number, col });
    }
  }

  /**
   * Gets the saved cursor position for the specified file
   * @param filePath - The file path to get the position for
   * @returns The saved cursor position or null if not found
   */
  function getCursorPosition(
    filePath: string,
  ): { line: number; col: number } | null {
    return cursorPositions.value.get(filePath) || null;
  }

  /**
   * Restores the cursor position for the current file in the editor
   * @param filePath - The file path to restore the position for
   */
  function restoreCursorPosition(filePath: string) {
    const fileView = editorViews.value.get(filePath);
    if (!fileView) return;

    const savedPos = getCursorPosition(filePath);
    if (savedPos) {
      try {
        // Get the line at the saved line number
        const targetLine = fileView.state.doc.line(savedPos.line);
        // Calculate the absolute position, ensuring we don't exceed line length
        const targetPos = Math.min(
          targetLine.from + savedPos.col,
          targetLine.to,
        );

        // Update the selection to the saved position
        fileView.dispatch({
          selection: { anchor: targetPos, head: targetPos },
          scrollIntoView: true,
        });
      } catch (error) {
        console.warn(
          `Failed to restore cursor position for ${filePath}:`,
          error,
        );
      }
    }
  }

  /**
   * Increments the edit counter and triggers auto-save if threshold is reached
   */
  function trackEdit() {
    editsSinceLastSave.value++;

    if (editsSinceLastSave.value >= autosaveEditThreshold.value) {
      autoSave();
    }
  }

  /**
   * Resets the edit counter (called after saving or switching files)
   */
  function resetEditCounter(value = 0) {
    editsSinceLastSave.value = value;
  }

  /**
   * Auto-saves the currently open file to the file system
   * Resets the edit counter after successful save
   */
  async function autoSave() {
    if (!currentOpenFile.value) return;

    try {
      // Only auto-save text files
      const mimeType = getTypeFromExtension(currentOpenFile.value);
      const currentContent = getFileContent(currentOpenFile.value);
      if (!isTextFile(mimeType, currentOpenFile.value)) return;

      await addFileFS(currentOpenFile.value, currentContent, false);
      // In Electron's local-folder mode the workspace mirrors a real
      // directory, so the same content has to land on disk as well.
      if (isLocalFolder.value) {
        await window.electronAPI.writeFile(
          [localFolderPath.value, currentOpenFile.value].join("/"),
          currentContent,
        );
      }
      resetEditCounter();
    } catch (error) {
      console.error(`Auto-save failed for ${currentOpenFile.value}:`, error);
    }
  }

  // Note: setRunFile and checkAndUpdateRunFile have been moved to useFileSystemState.ts

  /**
   * The file that's pinned for display/execution purposes: an explicit user
   * pin (runFile), or - with no pin needed or possible - main.py, forced by
   * micro:bit/Calliope's flat MicroPython filesystem. Deliberately derived
   * rather than written into runFile itself: the device's forcing is only
   * true while that device stays selected, so switching away reverts
   * automatically, with no separate pin to clear afterwards.
   */
  const pinnedRunFile = computed(() =>
    isFlatFilesystemDevice(deviceStore().currentDeviceName)
      ? FLAT_DEVICE_RUN_FILE
      : runFile.value,
  );

  /**
   * The file the run button executes: the run file if one is pinned, otherwise
   * whatever is currently open. No run file is a normal state, not an error -
   * it is the default, and means "run what I'm looking at".
   */
  const effectiveRunFile = computed(
    () => pinnedRunFile.value || currentOpenFile.value,
  );

  /** True when the run button has something runnable to execute. */
  const canRun = computed(() => effectiveRunFile.value.endsWith(".py"));

  /**
   * Gets the content of the file set as the run file.
   * Reads from the in-memory cache if available, otherwise loads from the file system.
   * @returns The content of the run file
   * @throws Error if runFile is not set or file cannot be loaded
   */
  async function getRunFileContent(): Promise<string> {
    const target = effectiveRunFile.value;
    if (!target) {
      throw new Error("No file to run");
    }

    const cachedContent = fileContents.value.get(target);
    if (cachedContent !== undefined) {
      return cachedContent;
    }

    const result = await readFileFS(target, "text");
    return result.content;
  }

  /**
   * Returns all files in the virtual file system, with any in-memory edits
   * applied on top (so unsaved changes in open editors are included).
   * TODO: Review, potentially refactor and move to robotics libraries
   */
  async function getFiles(): Promise<
    Record<string, { name: string; data: string | Blob }>
  > {
    const { files: rawFiles } = await getAllFilesAndDirectoriesFS();
    const files: Record<string, { name: string; data: string | Blob }> = {};
    for (const [path, file] of Object.entries(rawFiles)) {
      const data = file.data;
      // Decode genuinely-text files to a string (callers like
      // sendCodeEventToDatabase/calliope/microbit only care about those);
      // everything else stays a real Blob rather than being force-decoded
      // as UTF-8, which used to silently corrupt binary content.
      files[path] = {
        name: file.name,
        data:
          data instanceof Uint8Array
            ? isTextFile(getTypeFromExtension(path), path)
              ? new TextDecoder("utf-8").decode(data)
              : new Blob([data as unknown as BlobPart])
            : data,
      };
    }

    // Update any files that are currently in memory
    const contents = fileContents.value;
    contents.forEach((content: string, filePath: string) => {
      files[filePath] = {
        name: filePath,
        data: content,
      };
    });
    return files;
  }

  function getImportNames(): Array<string> {
    const importRegex = /^(?:from|import)\s+([a-zA-Z0-9_\.]+)/;
    const currentContent = getFileContent(currentOpenFile.value);
    const codeLines = currentContent.split("\n");
    const names: Set<string> = new Set();

    codeLines.forEach((line) => {
      const match = line.match(importRegex);
      if (match) {
        const moduleName = match[1].split(".")[0];
        names.add(moduleName);
      }
    });
    return Array.from(names);
  }

  function setIsLocalFolder(value: boolean) {
    isLocalFolder.value = value;
    sessionStorage.setItem("isLocalFolder", String(value));
  }

  function setLocalFolderPath(path: string) {
    localFolderPath.value = path;
    if (path) {
      sessionStorage.setItem("localFolderPath", path);
    } else {
      sessionStorage.removeItem("localFolderPath");
    }
  }

  return {
    code,
    currentOpenFile,
    runFile,
    pinnedRunFile,
    currentlyExecutingFile,
    getRunFileContent,
    effectiveRunFile,
    canRun,
    view,
    state,
    editorViews,
    setFileContent,
    getFileContent,
    handleReady,
    getCurrentLineNumber,
    saveCursorPosition,
    getCursorPosition,
    restoreCursorPosition,
    trackEdit,
    resetEditCounter,
    autoSave,
    setFiles,
    getFiles,
    addFile,
    clearFiles,
    clearDatabase,
    databaseNotEmpty,
    getImportNames,
    isLocalFolder,
    setIsLocalFolder,
    localFolderPath,
    setLocalFolderPath,
  };
});
