import initSqlJs, { Database } from "sql.js";
import { SQLiteForeignKey } from "@/database/sqliteTypes";
import { SQLiteService } from "@/database/handleSqlite";

export async function displayDatabaseInCanvas(
  dbName: string,
  sqliteService: SQLiteService,
) {
  try {
    // Load the database binary data from IndexedDB

    const dbData = await sqliteService.loadDatabase(dbName);

    if (!dbData) {
      console.error("No database data found in IndexedDB.");
      return;
    }

    // Convert dbData to Uint8Array
    const uint8ArrayData = new Uint8Array(dbData);

    const SQL = await initSqlJs({
      locateFile: (file) => `https://sql.js.org/dist/${file}`,
    });

    // Create an in-memory SQLite database using SQL.js
    try {
      const db = new SQL.Database(uint8ArrayData);

      // Here is the place where we load the data => here we call the method to enrich the column + row info
      return getFullSchemaWithRows(db);
    } catch (e) {
      console.error("Error initializing SQL.js Database:", e);
      return;
    }
  } catch (error) {
    console.error("Error displaying database in console:", error);
  }
}

function getAllTables(db: any) {
  // Query to get table names
  const result = db.exec(`
      SELECT name 
      FROM sqlite_master 
      WHERE type='table' 
        AND name NOT LIKE 'sqlite_%';
    `);

  if (result.length === 0) {
    return []; // No tables
  }

  // result[0].values might look like [["mytable"], ["othertable"]]
  const tableNameRows = result[0].values;

  // We'll assemble an array of objects, one per table
  const allTables: any = [];

  tableNameRows.forEach((row: any) => {
    const tableName = row[0];
    // Query all rows from this table
    const tableQuery = db.exec(`SELECT * FROM "${tableName}"`);
    // Usually tableQuery.length will be 0 if empty, or 1 if it has results
    if (tableQuery.length > 0) {
      const columns = tableQuery[0].columns;
      const rows = tableQuery[0].values; // array of arrays for row data
      allTables.push({
        tableName,
        columns,
        rows,
      });
    } else {
      // Possibly an empty table with no rows
      allTables.push({
        tableName,
        columns: [],
        rows: [],
      });
    }
  });

  return allTables;
}

function getSchema(db: Database) {
  // 1. Get table names to traverse each of them one by one
  const tblResult = db.exec(`
      SELECT name
      FROM sqlite_master
      WHERE type='table'
        AND name NOT LIKE 'sqlite_%'
    `);
  const tableNames = tblResult[0].values.map((r) => r[0]);

  const allTables = [];

  for (const tableName of tableNames) {
    // 2. table_info => returns the columnd and columnd info
    const colResult = db.exec(`PRAGMA table_info('${tableName}')`);
    const colInfo = colResult.length
      ? colResult[0].values.map((row) => ({
          name: row[1],
          type: row[2],
          pk: row[5] !== 0,
        }))
      : [];

    // 3. foreign_key_list
    const fkResult = db.exec(`PRAGMA foreign_key_list('${tableName}')`);
    let foreignKeys: SQLiteForeignKey[] = [];
    if (fkResult.length) {
      const { columns, values } = fkResult[0];
      foreignKeys = values.map((row) => {
        const rowObj: any = {};
        columns.forEach((colName, idx) => {
          rowObj[colName] = row[idx];
        });
        return rowObj as SQLiteForeignKey;
      });
    }

    allTables.push({
      tableName,
      columns: colInfo,
      foreignKeys: foreignKeys.map((fk) => ({
        from: fk.from,
        to: fk.to,
        references: fk.table,
      })),
    });
  }

  return allTables;
}

function getFullSchemaWithRows(db: Database) {
  // Get the schema info (columns, pk, fks)
  const schema = getSchema(db); // your existing function

  // Get all row data from tables
  const allTables = getAllTables(db); // your existing function

  // Merge them by tableName
  return schema.map((tbl) => {
    // Find the matching table from allTables
    const match = allTables.find((t: any) => t.tableName === tbl.tableName);

    return {
      tableName: tbl.tableName,
      columns: tbl.columns, // from getSchema (has pk/type)
      foreignKeys: tbl.foreignKeys,
      // If found, use its rows; else empty array
      rows: match ? match.rows : [],
    };
  });
}
