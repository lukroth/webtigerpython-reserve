import { displayDatabaseInCanvas } from "@/database/databaseInfoFetchHelper";
import { SQLiteService } from "@/database/handleSqlite";
import { DatabaseD3Handler } from "@/ui/CanvasTabs/database/DatabaseD3Handler";
import { tabStore } from "@/ui/CanvasTabs/tabStore";
import { codeStore } from "@/ui/Editor/codeStore";

// Create an instance of SQLiteService
const sqliteService = new SQLiteService();

async function showTablesOnCanvas(dbName: string) {
  const tablesData = await displayDatabaseInCanvas(dbName, sqliteService);
  if (!tablesData) {
    console.error("No tables found or DB load error");
    return;
  }
  const tab = await tabStore().getTabByName(dbName, "database");
  const handler = tab.handler as DatabaseD3Handler;
  handler.drawTables(tablesData);
}

export async function handleSQL(
  data: any,
): Promise<{ success: boolean; message: string }> {
  codeStore().databaseNotEmpty = true;
  try {
    const dbName = data.data.dbName || "mydb";
    const dbData = data.data.dbData[0]; // Extract the binary database data
    await sqliteService.saveDatabase(dbName, dbData); // Call method on the instance
    await tabStore().getTabByName(dbName, "database");

    showTablesOnCanvas(dbName);

    return { success: true, message: "Database saved to IndexedDB." };
  } catch (error) {
    console.error("Error saving database to IndexedDB:", error);
    return { success: false, message: "Error saving database." };
  }
}

export async function handleSQLLoad(data: any) {
  codeStore().databaseNotEmpty = true;
  const dbNameToLoad = data.data.dbName || "mydb";

  // Get the Blob
  const blob = await sqliteService.exportDatabase(dbNameToLoad);

  // Convert Blob -> ArrayBuffer
  const arrayBuffer = await blob.arrayBuffer();

  // Convert ArrayBuffer -> Uint8Array
  const byteArray = new Uint8Array(arrayBuffer);

  // Convert Uint8Array -> regular JS array
  const arrayOfInts = Array.from(byteArray);

  let result: Record<string, unknown> = { dbData: arrayOfInts };
  if (!result) {
    console.error("No database data found in IndexedDB.");
    result = { success: false, message: "No database data found." };
  }
  return result;
}
