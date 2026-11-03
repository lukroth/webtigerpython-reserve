/**
 * gitHeadTracker.ts
 *
 * Tracks HEAD state (last committed snapshot) for git repositories in IndexedDB.
 * This provides a simple way to know what files existed at last commit without
 * walking git trees (that didn't work with my file system).
 *
 * Workflow:
 * 1. Clone repo → snapshot all files to HEAD
 * 2. User edits files → HEAD stays unchanged
 * 3. Commit & push → update HEAD snapshot
 */

import { getSessionId } from "@/utils-safe";
import { readFileFS } from "../fs_main";
import { getAllWorkdirFiles } from "./gitStatusMatrix";

const HEAD_STORE_NAME = "HEAD_SNAPSHOTS";

interface HeadFileEntry {
  filepath: string;
  oid: string; // SHA-1 hash of file content
  size: number;
  timestamp: number;
}

interface HeadSnapshot {
  repoDir: string;
  files: HeadFileEntry[];
  lastUpdated: number;
}

async function getHeadDB(): Promise<IDBDatabase> {
  const id = getSessionId();
  const path = "/home/pyodide/" + id + "_head_snapshots";

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(path, 1);

    request.onupgradeneeded = function (event) {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(HEAD_STORE_NAME)) {
        db.createObjectStore(HEAD_STORE_NAME, { keyPath: "repoDir" });
      }
    };

    request.onsuccess = function (event) {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = function (event) {
      reject(new Error("Failed to open HEAD snapshots database"));
    };
  });
}

async function calculateFileHash(content: Uint8Array): Promise<string> {
  const header = `blob ${content.byteLength}\0`;
  const headerBytes = new TextEncoder().encode(header);

  const combined = new Uint8Array(headerBytes.length + content.length);
  combined.set(headerBytes, 0);
  combined.set(content, headerBytes.length);

  const hashBuffer = await crypto.subtle.digest("SHA-1", combined);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Snapshot all working-dir files to HEAD. Call after clone or successful push. */
export async function snapshotHeadFS(repoDir: string): Promise<void> {
  const workdirFiles = await getAllWorkdirFiles(repoDir);

  const headFilesPromises = workdirFiles.map(async (filepath) => {
    try {
      const fullPath = `${repoDir}/${filepath}`;
      const result = await readFileFS(fullPath, "bytes");
      const fileBuffer = await result.blob!.arrayBuffer();
      const fileContent = new Uint8Array(fileBuffer);

      const oid = await calculateFileHash(fileContent);

      return {
        filepath,
        oid,
        size: fileContent.byteLength,
        timestamp: Date.now(),
      };
    } catch {
      return null;
    }
  });

  const headFiles = (await Promise.all(headFilesPromises)).filter(
    (file): file is HeadFileEntry => file !== null,
  );

  const snapshot: HeadSnapshot = {
    repoDir,
    files: headFiles,
    lastUpdated: Date.now(),
  };

  const db = await getHeadDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([HEAD_STORE_NAME], "readwrite");
    const store = transaction.objectStore(HEAD_STORE_NAME);
    const request = store.put(snapshot);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(new Error("Failed to save HEAD snapshot"));
    };
  });
}

/** Returns a Map of filepath → HeadFileEntry for the last committed snapshot. */
export async function getHeadSnapshotFS(
  repoDir: string,
): Promise<Map<string, HeadFileEntry>> {
  const db = await getHeadDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([HEAD_STORE_NAME], "readonly");
    const store = transaction.objectStore(HEAD_STORE_NAME);
    const request = store.get(repoDir);

    request.onsuccess = () => {
      const snapshot = request.result as HeadSnapshot | undefined;
      if (!snapshot) {
        resolve(new Map());
        return;
      }

      const fileMap = new Map<string, HeadFileEntry>();
      for (const file of snapshot.files) fileMap.set(file.filepath, file);
      resolve(fileMap);
    };

    request.onerror = () => {
      reject(new Error("Failed to load HEAD snapshot"));
    };
  });
}

/** Delete the HEAD snapshot for a repository. Call when deleting a repo. */
export async function deleteHeadSnapshotFS(repoDir: string): Promise<void> {
  const db = await getHeadDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([HEAD_STORE_NAME], "readwrite");
    const store = transaction.objectStore(HEAD_STORE_NAME);
    const request = store.delete(repoDir);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(new Error("Failed to delete HEAD snapshot"));
  });
}
