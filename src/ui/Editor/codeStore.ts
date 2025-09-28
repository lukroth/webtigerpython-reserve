import { SQLiteService } from "@/database/handleSqlite";
import {
  clearFilesFS,
  getAllFilesFS,
  putFileFS,
  setFilesFS,
} from "@/file_system/fs_main";
import { i18n } from "@/localisation";
import { pyodideStore } from "@/pyodide/pyodideStore";
import { checkValidityFiles, uploadFile } from "@/utils";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { Midi } from "@tonejs/midi";
import { defineStore } from "pinia";
import { computed, Ref, ref, shallowRef } from "vue";
import { userInputStore } from "../UserInput/userInputStore";

export const codeStore = defineStore("codeStore", () => {
  /**
   * The “view” is the part of the editor that the user sees—a DOM component that displays the editor state and allows text input.
   */
  const view: Ref<EditorView | null> = shallowRef(null);

  /**
   * The editor's state is made up of a current document and a selection.
   */
  const state: Ref<EditorState | null> = shallowRef(null);

  /**
   * Executed by CodeMirror when ready. Makes the references in codeStore point to Codemirror References
   */
  function handleReady(payload: {
    view: EditorView;
    state: EditorState;
    container: HTMLDivElement;
  }) {
    view.value = payload.view;
    state.value = payload.state;
  }

  /**
   * Reference to the code in the editor, has to be created this way, otherwise, will be initialized as undefined
   */
  const code = ref("");
  const lastFileName = ref("main.py");

  if (sessionStorage.getItem("code")) {
    code.value = sessionStorage.getItem("code") as string;
  }

  /**
   * is set to true whenever an additional file is loaded.
   */
  let multiFilesVal = false;
  const multiFiles = computed({
    get: () => multiFilesVal,
    set: (val) => {
      multiFilesVal = val;
      sessionStorage.setItem("multiFiles", String(val));
    },
  });
  if (sessionStorage.getItem("multiFiles")) {
    multiFilesVal = sessionStorage.getItem("multiFiles") == "true";
  }

  async function addFile() {
    const obj = await uploadFile();
    multiFiles.value = true;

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
        await putFileFS(obj.name + ".json", JSON.stringify(midi_data));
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
      await putFileFS(obj.name, blob);
    } else {
      await putFileFS(obj.name, obj.data);
    }
  }

  function isArrayBuffer(data: any): data is ArrayBuffer {
    return data instanceof ArrayBuffer;
  }

  async function clearFiles() {
    if (
      (await userInputStore().textInput(
        i18n.global.t("options-bar.clear-files-confirm"),
        "",
        "bool",
      )) == "False"
    ) {
      return;
    }
    await clearFilesFS();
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
    if (Object.keys(files).length > 1) {
      multiFiles.value = true;
    }
    if (multiFiles.value) {
      await setFilesFS(files);
    }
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
      lastFileName.value = Object.values(files)[0]["name"] as string;
    }
  }

  function getCurrentLineNumber(): number {
    if (view.value) {
      const pos = view.value?.state.selection.main.head;
      if (typeof pos === "number") {
        const line = view.value?.state.doc.lineAt(pos);
        if (line) {
          return line.number;
        }
      }
    }
    return 0;
  }

  async function getFiles() {
    let files: Record<
      string,
      { name: string; data: string | Blob | Uint8Array<ArrayBufferLike> }
    >;
    if (multiFiles.value) {
      files = await getAllFilesFS();
    } else {
      files = {};
    }
    files["main.py"] = {
      name: "main.py",
      data: code.value,
    };
    return files;
  }

  function getImportNames(): Array<string> {
    const importRegex = /^(?:from|import)\s+([a-zA-Z0-9_\.]+)/;
    const codeLines = code.value.split("\n");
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

  return {
    code,
    lastFileName,
    view,
    state,
    handleReady,
    getCurrentLineNumber,
    setFiles,
    getFiles,
    addFile,
    clearFiles,
    clearDatabase,
    databaseNotEmpty,
    multiFiles,
    getImportNames,
  };
});
