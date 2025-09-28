import { ref } from "vue";
import { DatabaseD3Handler } from "@/ui/CanvasTabs/database/DatabaseD3Handler";
import { defineStore } from "pinia";

interface DbTab {
  name: string;
}

const activeDbTab = ref<number>(0);

const dbTabs = ref<DbTab[]>([]);

// For multiple DBs, we can store them in a map keyed by dbName or by index:
const dbD3Handlers = new Map<string, DatabaseD3Handler>();
const dbCanvasMap = new Map<string, HTMLCanvasElement>();
const initializedDbTabs = ref(new Set<string>());

export const canvasDatabaseStore = defineStore("canvasDatabaseStore", () => {
  function initDatabaseTabCanvas(dbName: string, canvasEl: HTMLCanvasElement) {
    // Always store the latest canvas in case Vue unmounted/mounted it
    dbCanvasMap.set(dbName, canvasEl);

    // Guard: If we've already fully initialized this DB, then just re‐attach the canvas
    if (initializedDbTabs.value.has(dbName)) {
      console.log(`Reusing existing DatabaseD3Handler for "${dbName}"`);
      const existing = dbD3Handlers.get(dbName);
      if (existing) {
        existing.setCanvasEl(canvasEl);
      }
      return;
    }

    // Otherwise, create a new DatabaseD3Handler
    console.log(`Creating a new DatabaseD3Handler for "${dbName}"`);
    const d3Handler = new DatabaseD3Handler(canvasEl);
    dbD3Handlers.set(dbName, d3Handler);
    initializedDbTabs.value.add(dbName);
  }

  /**
   * Tells the D3 handler for a particular DB to draw the tables
   */
  function handleDatabase(dbName: string, tablesData: any) {
    const handler = dbD3Handlers.get(dbName);
    if (!handler) {
      console.warn(`No dbD3Handler found for DB "${dbName}"`);
      return;
    }
    handler.drawTables(tablesData);
  }

  function addDatabaseTab(dbName: string) {
    // If it's already in dbTabs, do nothing
    if (dbTabs.value.some((item) => item.name === dbName)) {
      const existingIndex = dbTabs.value.findIndex((t) => t.name === dbName);
      if (existingIndex >= 0) {
        activeDbTab.value = existingIndex; // <--- sets store.activeDbTab
      }
      return;
    }
    // Otherwise, add a new tab
    dbTabs.value.push({ name: dbName });
    // Move the active tab index to the newly added tab (the last one)
    activeDbTab.value = dbTabs.value.length - 1;
  }

  /**
   * Removing a DB tab (by index, or by name)
   */
  function closeDatabaseTab(index: number) {
    const removed = dbTabs.value.splice(index, 1)[0];
    if (!removed) return;
    // If you actually want to clear the canvas map or the D3 handler:
    dbD3Handlers.delete(removed.name);
    dbCanvasMap.delete(removed.name);
    initializedDbTabs.value.delete(removed.name);
  }

  return {
    activeDbTab,
    dbTabs,
    initDatabaseTabCanvas,
    handleDatabase,
    addDatabaseTab,
    closeDatabaseTab,
  };
});
