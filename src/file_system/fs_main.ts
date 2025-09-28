function getPath(): string {
  let id = sessionStorage.getItem("WTPsessionID");
  const path: string = "/home/pyodide/" + id;
  return path;
}

async function getDB(path = getPath()) {
  let db: IDBDatabase;
  let resolvePromise: (value: unknown) => void;
  const myPromise = new Promise((resolve, reject) => {
    resolvePromise = resolve; // Store the resolve function
  });

  const request = indexedDB.open(path);
  request.onupgradeneeded = function (event) {
    // @ts-ignore
    db = event.target.result as IDBDatabase;
    db.createObjectStore("FILE_DATA");
  };

  request.onerror = (event: Event) => {
    console.error("Failed to init Database");
    resolvePromise("failure");
  };

  request.onsuccess = async (event: Event) => {
    // @ts-ignore
    db = event.target.result as IDBDatabase;
    resolvePromise("success");
  };

  await myPromise;
  // @ts-ignore
  return db;
}

export async function deleteOldDatabases(days = 30) {
  await getDB();
  const databaseInfos = await indexedDB.databases();
  const thresholdDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  for (let i = databaseInfos.length - 1; i >= 0; i--) {
    let dbName = databaseInfos[i].name!;
    if (dbName === "SQLitePersistence" || dbName == getPath()) {
      continue;
    }
    const db = await getDB(dbName);
    let transaction;
    try {
      transaction = db.transaction(["FILE_DATA"], "readonly");
    } catch (error) {
      const deleteRequest = indexedDB.deleteDatabase(dbName);
      deleteRequest.onsuccess = function () {
        console.log(`Database ${dbName} has been deleted.`);
      };
      deleteRequest.onerror = function () {
        console.error(`Failed to delete the database: ${dbName}`);
      };
      return;
    }
    const objectStore = transaction.objectStore("FILE_DATA");
    const getAllRequest = objectStore.getAll();

    getAllRequest.onsuccess = function () {
      const records = getAllRequest.result;
      const hasRecentRecords = records.some(
        (record) => record["timestamp"] > thresholdDate,
      );
      if (!hasRecentRecords) {
        // If no records are recent, delete the database
        const deleteRequest = indexedDB.deleteDatabase(dbName);
        deleteRequest.onsuccess = function () {
          console.log(`Database ${dbName} has been deleted.`);
        };
        deleteRequest.onerror = function () {
          console.error(`Failed to delete the database: ${dbName}`);
        };
      } else {
      }
    };

    getAllRequest.onerror = function () {
      console.error("Error retrieving records from the object store.");
    };
  }
}

async function getAllFilesHelperFS(
  db: IDBDatabase,
  path: string,
): Promise<Record<string, { name: string; data: string | Blob | Uint8Array }>> {
  let resolvePromise: (value: unknown) => void;
  const myPromise = new Promise((resolve, reject) => {
    resolvePromise = resolve; // Store the resolve function
  });
  const files: Record<
    string,
    { name: string; data: string | Blob | Uint8Array }
  > = {};
  const transaction = db.transaction(["FILE_DATA"], "readonly");
  const objectStore = transaction.objectStore("FILE_DATA");
  const request = objectStore.openCursor();

  request.onsuccess = function (event: Event) {
    // @ts-ignore
    const cursor = event!.target!.result;

    if (cursor) {
      let name = cursor.primaryKey.replace(path, "").replace(/^\/|\/$/g, "");
      //let content = new TextDecoder("utf-8").decode(cursor.value.contents);
      let content: string | Blob | Uint8Array;
      if (cursor.value.contents instanceof Uint8Array) {
        content = new TextDecoder("utf-8").decode(cursor.value.contents);
      } else if (
        cursor.value.contents &&
        (cursor.value.contents.constructor?.name === "Blob" ||
          cursor.value.contents instanceof Blob)
      ) {
        content = cursor.value.contents;
      } else {
        content = String(cursor.value.contents);
      }

      files[name] = { name, data: content };
      cursor.continue();
    } else {
      resolvePromise("success");
    }
  };
  request.onerror = function (event: Event) {
    resolvePromise("failure");
  };
  await myPromise;
  return files;
}

export async function getAllFilesFS(): Promise<
  Record<string, { name: string; data: string | Blob | Uint8Array }>
> {
  let files: Record<
    string,
    { name: string; data: string | Blob | Uint8Array }
  > = {};
  let db;
  let id = sessionStorage.getItem("WTPsessionID");
  let resolvePromise: (value: unknown) => void;
  const myPromise = new Promise((resolve, reject) => {
    resolvePromise = resolve; // Store the resolve function
  });

  const path: string = "/home/pyodide/" + id;
  const request = window.indexedDB.open(path);
  request.onerror = (event: Event) => {
    resolvePromise("failure");
  };
  request.onsuccess = async (event: Event) => {
    // @ts-ignore
    db = event.target.result as IDBDatabase;
    files = await getAllFilesHelperFS(db, path);
    resolvePromise("success");
  };
  await myPromise;
  return files;
}

export async function clearFilesFS(): Promise<null> {
  const db: IDBDatabase = await getDB();
  let resolvePromise: (value: unknown) => void;
  const myPromise = new Promise((resolve, reject) => {
    resolvePromise = resolve; // Store the resolve function
  });
  const transaction = db.transaction(["FILE_DATA"], "readwrite");
  const objectStore = transaction.objectStore("FILE_DATA");
  const clearRequest = objectStore.clear();
  clearRequest.onsuccess = function () {
    resolvePromise("sucess");
  };
  clearRequest.onerror = function () {
    resolvePromise("failure");
  };
  await myPromise;
  return null;
}

export async function putFileFS(
  name: string,
  data: string | Blob | ArrayBuffer,
): Promise<null> {
  const path = getPath();
  const db: IDBDatabase = await getDB();
  let resolvePromise: (value: unknown) => void;
  const myPromise = new Promise((resolve, reject) => {
    resolvePromise = resolve; // Store the resolve function
  });
  const transaction = db.transaction(["FILE_DATA"], "readwrite");
  const objectStore = transaction.objectStore("FILE_DATA");

  let fileData: { mode: number; timestamp: Date; contents: Uint8Array | Blob };

  /*
  const fileData = {
    mode: 33206,
    timestamp: new Date(),
    contents: new TextEncoder().encode(data),
  };
  */
  if (typeof data === "string") {
    // encode str file as binary usingn text encoder
    fileData = {
      mode: 33206,
      timestamp: new Date(),
      contents: new TextEncoder().encode(data),
    };
  } else if (data instanceof Blob) {
    // leave as blob
    fileData = {
      mode: 33206,
      timestamp: new Date(),
      contents: data,
    };
  } else if (data instanceof ArrayBuffer) {
    fileData = {
      mode: 33206,
      timestamp: new Date(),
      contents: new Uint8Array(data),
    };
  } else {
    throw new Error("wrong data type for putFileFS");
  }
  const addRequest = objectStore.put(fileData, path + "/" + name);
  addRequest.onsuccess = () => {
    console.log(`File ${name} added to IndexedDB`);
    resolvePromise("success");
  };
  transaction.onerror = (event: Event) => {
    //@ts-ignore
    console.error("Transaction error:", event.target.error);
    resolvePromise("failure");
  };
  await myPromise;
  return null;
}

export async function setFilesFS(
  files: Record<string, { name: string; data: string }>,
) {
  try {
    await clearFilesFS();
  } finally {
    for (const name in files) {
      let file = files[name];
      await putFileFS(file.name, file.data);
    }
  }
  return;
}
