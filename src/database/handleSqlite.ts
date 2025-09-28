export class SQLiteService {
  private dbName: string = "SQLitePersistence";
  private storeName: string = "databases";

  async init() {
    return new Promise(async (resolve, reject) => {
      // Request persistent storage
      const request = indexedDB.open(this.dbName, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Stores the given ArrayBuffer under the key = `name`.
   * If `name` is "tutorial.db", we store it as key "tutorial.db".
   * If "another.db", we store it as "another.db", etc.
   */
  async saveDatabase(name: string, data: ArrayBuffer) {
    console.log("Saving database", name, data);
    const db = (await this.init()) as IDBDatabase;
    const tx = db.transaction(this.storeName, "readwrite");
    const store = tx.objectStore(this.storeName);

    store.put(data, name);

    return new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => {
        resolve();
      };
      tx.onerror = () => {
        reject(tx.error);
      };
    });
  }

  async loadDatabase(name: string): Promise<ArrayBuffer | null> {
    const db = (await this.init()) as IDBDatabase;
    const tx = db.transaction(this.storeName, "readonly");
    const store = tx.objectStore(this.storeName);

    return new Promise((resolve, reject) => {
      const request = store.get(name);

      request.onsuccess = async () => {
        let data = request.result || null;

        if (!data) {
          console.warn(
            `No existing data found for "${name}". Creating new empty DB…`,
          );

          // For a real, valid SQLite file, create it via sql.js or some library:
          // e.g. let newDB = new SQL.Database(); let emptyData = newDB.export();
          // For a trivial example, just use a zero-length ArrayBuffer:
          const emptyData = new ArrayBuffer(0);

          // Now we do a write transaction to store that new empty DB
          const writeTx = db.transaction(this.storeName, "readwrite");
          const writeStore = writeTx.objectStore(this.storeName);

          // Put the empty DB under the key = name
          const putReq = writeStore.put(emptyData, name);

          putReq.onsuccess = () => {
            console.log(
              `Empty DB for "${name}" created and stored in IndexedDB.`,
            );
            resolve(emptyData); // Return the new empty DB
          };
          putReq.onerror = () => reject(putReq.error);
        } else {
          // We found existing data; return it as usual
          resolve(data);
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  async exportDatabase(name: string): Promise<Blob> {
    // Load the database data from IndexedDB
    const arrayBuffer = await this.loadDatabase(name);

    if (!arrayBuffer) {
      console.error("Database not found", name);
      return null as any;
    }

    // Create a Blob from the ArrayBuffer
    return new Blob([arrayBuffer], { type: "application/octet-stream" });
  }

  /** Remove every record from the "databases" object-store */
  async clearStore(): Promise<void> {
    const db = (await this.init()) as IDBDatabase;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, "readwrite");
      const store = tx.objectStore(this.storeName);
      const req = store.clear();

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}
