<!--
  DatabaseViewer: Browse and query SQLite database files
  
  Features a resizable sidebar with table list, sortable/searchable data grid,
  and visual indicators for primary and foreign keys. Supports empty state handling
  and responsive design with collapsible sidebar.
-->
<template>
  <div class="database-viewer">
    <div class="db-main-container" v-if="!loading && !error">
      <div
        class="db-sidebar"
        :style="{ width: sidebarCollapsed ? '0px' : sidebarWidth + 'px' }"
        :class="{ 'sidebar-collapsed': sidebarCollapsed }"
      >
        <div class="db-sidebar-header">
          <v-icon size="20">mdi-database</v-icon>
          <span class="db-title">{{ fileName }}</span>
          <v-btn
            @click="toggleSidebar"
            icon
            size="small"
            variant="text"
            class="collapse-btn"
          >
            <v-icon size="18">mdi-chevron-left</v-icon>
            <v-tooltip activator="parent" location="bottom">
              {{ $t("file-viewer.db-collapse-sidebar") }}
            </v-tooltip>
          </v-btn>
        </div>

        <div class="db-info-section">
          <v-chip variant="outlined" size="small">
            {{ tables.length }} table{{ tables.length !== 1 ? "s" : "" }}
          </v-chip>
          <v-chip variant="outlined" size="small">
            {{ formatFileSize(blob.size) }}
          </v-chip>
        </div>

        <v-divider />

        <div class="db-tables-list">
          <div
            v-for="table in tables"
            :key="table.name"
            :class="[
              'db-table-item',
              { 'db-table-item-active': selectedTable === table.name },
            ]"
            @click="selectTable(table.name)"
          >
            <v-icon size="18">mdi-table</v-icon>
            <div class="db-table-info">
              <span class="db-table-name">{{ table.name }}</span>
              <span class="db-table-count">{{ table.rowCount }} rows</span>
            </div>
          </div>
        </div>
      </div>

      <div
        v-if="!sidebarCollapsed"
        class="db-resize-handle"
        @mousedown="startResize"
        @touchstart="startResize"
      >
        <div class="resize-line"></div>
      </div>

      <div class="db-content">
        <!-- Expand button when sidebar is collapsed -->
        <div v-if="sidebarCollapsed" class="db-expand-btn-container">
          <v-btn
            @click="toggleSidebar"
            icon
            size="small"
            color="primary"
            variant="elevated"
            class="expand-btn"
          >
            <v-icon size="18">mdi-chevron-right</v-icon>
            <v-tooltip activator="parent" location="right">
              {{ $t("file-viewer.db-expand-sidebar") }}
            </v-tooltip>
          </v-btn>
        </div>

        <!-- Table Data View -->
        <div v-if="selectedTable && currentTableData" class="db-table-view">
          <v-data-table
            :headers="currentTableHeaders"
            :items="currentTableData"
            :items-per-page="itemsPerPage"
            :items-per-page-options="[10, 25, 50, 100]"
            :search="search"
            class="db-data-table"
            density="compact"
            hover
            fixed-header
            :height="tableHeight"
          >
            <!-- Custom header -->
            <template
              v-slot:headers="{ columns, isSorted, getSortIcon, toggleSort }"
            >
              <tr>
                <template v-for="(column, index) in columns" :key="index">
                  <th
                    :class="{
                      'primary-key-header':
                        currentTableHeaders[index]?.isPrimaryKey,
                      'foreign-key-header':
                        currentTableHeaders[index]?.isForeignKey &&
                        !currentTableHeaders[index]?.isPrimaryKey,
                    }"
                    class="db-table-header sortable-header"
                    @click="toggleSort(column)"
                    :style="{ cursor: 'pointer' }"
                  >
                    <div class="header-content">
                      <div class="header-row">
                        <div class="column-title-wrapper">
                          <v-icon
                            v-if="currentTableHeaders[index]?.isPrimaryKey"
                            size="14"
                            class="pk-icon"
                            >mdi-key</v-icon
                          >
                          <v-icon
                            v-else-if="currentTableHeaders[index]?.isForeignKey"
                            size="14"
                            class="fk-icon"
                            >mdi-key-link</v-icon
                          >
                          <span class="column-title">{{ column.title }}</span>
                        </div>
                        <v-icon
                          v-if="isSorted(column)"
                          :icon="getSortIcon(column)"
                          size="small"
                          class="sort-icon"
                        />
                      </div>
                    </div>
                    <v-tooltip activator="parent" location="bottom">
                      {{ currentTableHeaders[index]?.type || "UNKNOWN" }}
                      <span v-if="currentTableHeaders[index]?.isPrimaryKey">
                        {{ $t("file-viewer.db-primary-key") }}</span
                      >
                      <span
                        v-else-if="currentTableHeaders[index]?.isForeignKey"
                      >
                        →
                        {{
                          currentTableHeaders[index]?.foreignKeyReference
                        }}</span
                      >
                    </v-tooltip>
                  </th>
                </template>
              </tr>
            </template>

            <!-- Custom cell rendering -->
            <template v-slot:item="{ item, index: rowIndex }">
              <tr :class="{ 'even-row': rowIndex % 2 === 0 }">
                <template
                  v-for="(header, colIndex) in currentTableHeaders"
                  :key="header.key"
                >
                  <td
                    :class="{
                      'primary-key-cell': header.isPrimaryKey,
                      'foreign-key-cell':
                        header.isForeignKey && !header.isPrimaryKey,
                    }"
                    class="db-table-cell"
                    :title="String(item[header.key] ?? '')"
                  >
                    {{ formatCellValue(item[header.key]) }}
                  </td>
                </template>
              </tr>
            </template>

            <!-- Custom top slot for search and controls -->
            <template v-slot:top>
              <div
                class="db-controls"
                :class="{ 'controls-with-expand-btn': sidebarCollapsed }"
              >
                <div class="db-controls-left">
                  <h3 class="table-name-display">
                    <v-icon size="20">mdi-table</v-icon>
                    {{ selectedTable }}
                  </h3>
                </div>
                <v-text-field
                  v-model="search"
                  prepend-inner-icon="mdi-magnify"
                  :label="$t('file-viewer.search-in-table')"
                  variant="outlined"
                  density="compact"
                  hide-details
                  clearable
                  class="search-field"
                />
              </div>
            </template>
          </v-data-table>
        </div>

        <!-- Empty state when no table selected -->
        <div v-else-if="tables.length > 0" class="empty-selection">
          <v-icon size="64" color="primary" class="mb-4">mdi-table</v-icon>
          <h3>{{ $t("file-viewer.db-select-table") }}</h3>
          <p>{{ $t("file-viewer.db-select-table-hint") }}</p>
        </div>

        <!-- Empty database state -->
        <div v-else class="empty-state">
          <v-icon size="64" color="warning" class="mb-4"
            >mdi-database-off</v-icon
          >
          <h3>{{ $t("file-viewer.db-empty") }}</h3>
          <p>{{ $t("file-viewer.db-empty-hint") }}</p>
        </div>
      </div>
    </div>

    <!-- Loading state -->
    <div v-if="loading" class="loading-overlay">
      <v-progress-circular indeterminate color="primary" size="64" />
      <p class="mt-4">{{ $t("file-viewer.db-loading") }}</p>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error-state">
      <v-icon size="64" color="error" class="mb-4">mdi-alert-circle</v-icon>
      <h3>{{ $t("file-viewer.db-error") }}</h3>
      <p>{{ error }}</p>
      <v-btn
        @click="loadDatabase"
        color="primary"
        variant="outlined"
        class="mt-4"
      >
        <v-icon left>mdi-refresh</v-icon>
        {{ $t("file-viewer.db-retry") }}
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import initSqlJs, { Database } from "sql.js";
import { computed, onMounted, ref, watch } from "vue";

const props = defineProps<{
  blob: Blob;
  fileName: string;
}>();

interface TableInfo {
  name: string;
  rowCount: number;
}

interface TableHeader {
  title: string;
  key: string;
  sortable: boolean;
  type?: string;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  foreignKeyReference?: string;
}

const loading = ref(true);
const error = ref<string | null>(null);
const db = ref<Database | null>(null);
const tables = ref<TableInfo[]>([]);
const selectedTable = ref<string | null>(null);
const currentTableData = ref<Record<string, any>[] | null>(null);
const currentTableHeaders = ref<TableHeader[]>([]);
const search = ref("");
const itemsPerPage = ref(25);
const sidebarWidth = ref(187);
const isResizing = ref(false);
const sidebarCollapsed = ref(false);

const tableHeight = computed(() => {
  return window.innerHeight - 250;
});
function toggleSidebar() {
  sidebarCollapsed.value = !sidebarCollapsed.value;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function formatCellValue(value: any): string {
  if (value === null || value === undefined) {
    return "NULL";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

async function loadDatabase() {
  loading.value = true;
  error.value = null;
  tables.value = [];
  selectedTable.value = null;
  currentTableData.value = null;
  db.value = null;

  try {
    const SQL = await initSqlJs({
      locateFile: (file) => `https://sql.js.org/dist/${file}`,
    });

    const arrayBuffer = await props.blob.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    db.value = new SQL.Database(uint8Array);

    const tablesResult = db.value.exec(`
      SELECT name FROM sqlite_master 
      WHERE type='table' 
      AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `);

    if (tablesResult.length > 0 && tablesResult[0].values.length > 0) {
      const tableNames = tablesResult[0].values.map((row) => row[0] as string);

      for (const tableName of tableNames) {
        const countResult = db.value.exec(
          `SELECT COUNT(*) FROM "${tableName}"`,
        );
        const rowCount =
          countResult.length > 0 ? (countResult[0].values[0][0] as number) : 0;

        tables.value.push({
          name: tableName,
          rowCount: rowCount,
        });
      }

      if (tables.value.length > 0) {
        selectTable(tables.value[0].name);
      }
    }
  } catch (err) {
    console.error("Error loading database:", err);
    error.value =
      err instanceof Error
        ? err.message
        : "Failed to load database. The file may be corrupted or not a valid SQLite database.";
  } finally {
    loading.value = false;
  }
}

function startResize(e: MouseEvent | TouchEvent) {
  isResizing.value = true;
  e.preventDefault();

  const onMouseMove = (moveEvent: MouseEvent | TouchEvent) => {
    if (!isResizing.value) return;

    const clientX =
      "touches" in moveEvent ? moveEvent.touches[0].clientX : moveEvent.clientX;
    const newWidth = clientX;

    if (newWidth >= 150 && newWidth <= 500) {
      sidebarWidth.value = newWidth;
    }
  };

  const onMouseUp = () => {
    isResizing.value = false;
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("mouseup", onMouseUp);
    document.removeEventListener("touchmove", onMouseMove);
    document.removeEventListener("touchend", onMouseUp);
  };

  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("mouseup", onMouseUp);
  document.addEventListener("touchmove", onMouseMove);
  document.addEventListener("touchend", onMouseUp);
}

function selectTable(tableName: string) {
  if (!db.value) return;

  selectedTable.value = tableName;
  search.value = "";

  try {
    const schemaResult = db.value.exec(`PRAGMA table_info("${tableName}")`);
    const columnInfo = new Map<
      string,
      { type: string; isPrimaryKey: boolean }
    >();

    if (schemaResult.length > 0) {
      schemaResult[0].values.forEach((row) => {
        const colName = row[1] as string;
        const colType = row[2] as string;
        const isPk = row[5] === 1;
        columnInfo.set(colName, { type: colType, isPrimaryKey: isPk });
      });
    }

    const fkResult = db.value.exec(`PRAGMA foreign_key_list("${tableName}")`);
    const foreignKeyInfo = new Map<string, string>();

    if (fkResult.length > 0) {
      fkResult[0].values.forEach((row) => {
        const fromCol = row[3] as string;
        const toTable = row[2] as string;
        const toCol = row[4] as string;
        foreignKeyInfo.set(fromCol, `${toTable}.${toCol}`);
      });
    }

    const result = db.value.exec(`SELECT * FROM "${tableName}"`);

    if (result.length > 0) {
      const columns = result[0].columns;
      const values = result[0].values;

      currentTableHeaders.value = columns.map((col) => {
        const info = columnInfo.get(col);
        const fkRef = foreignKeyInfo.get(col);
        return {
          title: col,
          key: col,
          sortable: true,
          type: info?.type || "UNKNOWN",
          isPrimaryKey: info?.isPrimaryKey || false,
          isForeignKey: !!fkRef,
          foreignKeyReference: fkRef,
        };
      });

      currentTableData.value = values.map((row) => {
        const obj: Record<string, any> = {};
        columns.forEach((col, index) => {
          obj[col] = row[index];
        });
        return obj;
      });
    } else {
      currentTableHeaders.value = [];
      currentTableData.value = [];
    }
  } catch (err) {
    console.error("Error loading table data:", err);
    error.value = `Failed to load table "${tableName}": ${err instanceof Error ? err.message : "Unknown error"}`;
    currentTableData.value = null;
  }
}

watch(
  () => props.blob,
  () => {
    loadDatabase();
  },
);

onMounted(() => {
  loadDatabase();
});
</script>

<style scoped>
.database-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  background: rgb(var(--v-theme-surface));
  position: relative;
  overflow: hidden;
}

.db-main-container {
  display: flex;
  height: 100%;
  width: 100%;
  overflow: hidden;
}

.db-sidebar {
  min-width: 150px;
  max-width: 500px;
  background: rgb(var(--v-theme-surface));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  flex-shrink: 0;
  transition: width 0.3s ease;
}

.sidebar-collapsed {
  min-width: 0 !important;
  border-right: none !important;
  opacity: 0;
  pointer-events: none;
}

.db-expand-btn-container {
  position: absolute;
  left: 10px;
  top: 16px;
  z-index: 5;
}

.expand-btn {
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.db-resize-handle {
  width: 8px;
  cursor: col-resize;
  background: transparent;
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.2s ease;
}

.db-resize-handle:hover {
  background: rgba(var(--v-theme-primary), 0.1);
}

.db-resize-handle:active {
  background: rgba(var(--v-theme-primary), 0.2);
}

.resize-line {
  width: 2px;
  height: 100%;
  background: rgb(var(--v-theme-outline-variant));
  transition: background-color 0.2s ease;
}

.db-resize-handle:hover .resize-line {
  background: rgb(var(--v-theme-primary));
}

.db-sidebar-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem;
  border-bottom: 1px solid rgb(var(--v-theme-outline-variant));
  background: rgb(var(--v-theme-surface));
}

.collapse-btn {
  margin-left: auto;
}

.db-title {
  font-weight: 600;
  font-size: 0.9rem;
  color: rgb(var(--v-theme-on-surface));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-info-section {
  display: flex;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  flex-wrap: wrap;
}

.db-tables-list {
  flex: 1;
  overflow-y: auto;
  padding: 0.5rem;
}

.db-table-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s ease;
  margin-bottom: 0.25rem;
}

.db-table-item:hover {
  background: rgba(var(--v-theme-primary), 0.08);
}

.db-table-item-active {
  background: rgba(var(--v-theme-primary), 0.15);
  border-left: 3px solid rgb(var(--v-theme-primary));
}

.db-table-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  overflow: hidden;
}

.db-table-name {
  font-weight: 500;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-on-surface));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.db-table-count {
  font-size: 0.75rem;
  color: rgb(var(--v-theme-on-surface));
  opacity: 0.8;
}

.db-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.db-table-view {
  flex: 1;
  height: 100%;
  overflow: hidden;
}

.db-data-table {
  height: 100%;
}

.db-controls {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgb(var(--v-theme-outline-variant));
}

.controls-with-expand-btn {
  margin-left: 50px;
}

.db-controls-left {
  flex: 1;
}

.table-name-display {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
}

.search-field {
  max-width: 300px;
}

.db-table-header {
  background: rgb(var(--v-theme-primary)) !important;
  font-weight: 600 !important;
  border-bottom: 2px solid rgb(var(--v-theme-primary)) !important;
  position: sticky;
  top: 0;
  z-index: 1;
}

.sortable-header {
  transition: background-color 0.2s ease;
}

.db-table-header.sortable-header:hover:not(.primary-key-header):not(
    .foreign-key-header
  ) {
  background: rgb(var(--v-theme-background)) !important;
}

.primary-key-header.sortable-header:hover {
  background: rgb(255, 160, 50) !important;
}

.foreign-key-header.sortable-header:hover {
  background: rgb(120, 70, 220) !important;
}

.header-content {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  width: 100%;
}

.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.column-title {
  font-size: 0.875rem;
  font-weight: 600;
}

.column-title-wrapper {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.pk-icon {
  color: rgba(var(--v-theme-on-surface));
  opacity: 0.9;
}

.fk-icon {
  color: rgba(var(--v-theme-on-surface));
  opacity: 0.9;
}

.primary-key-header {
  background: rgb(255, 140, 0) !important;
  font-weight: 700 !important;
}

.foreign-key-header {
  background: rgb(144, 88, 255) !important;
  font-weight: 700 !important;
}

.primary-key-cell {
  font-weight: 600;
  background: rgba(255, 140, 0, 0.05) !important;
  border-left: 2px solid rgb(255, 140, 0, 0.75) !important;
}

.foreign-key-cell {
  font-weight: 600;
  background: rgba(76, 0, 255, 0.05) !important;
  border-left: 2px solid rgba(144, 88, 255, 0.5) !important;
}

.sort-icon {
  opacity: 0.8;
}

.db-table-cell {
  padding: 0.5rem !important;
  border-right: 1px solid rgb(var(--v-theme-outline-variant));
  font-family: "Roboto Mono", monospace;
  font-size: 0.875rem;
  max-width: 250px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.even-row {
  background: rgba(var(--v-theme-primary), 0.02);
}

.empty-selection,
.empty-state,
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 4rem;
  height: 100%;
  gap: 0.5rem;
  color: rgb(var(--v-theme-on-surface));
  padding: 2rem;
  text-align: center;
}

.empty-selection h3,
.empty-state h3,
.error-state h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
}

.empty-selection p,
.empty-state p,
.error-state p {
  margin: 0;
  opacity: 0.8;
  max-width: 400px;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(var(--v-theme-surface), 0.95);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  z-index: 10;
}

.loading-overlay p {
  margin: 0;
  font-weight: 500;
  color: rgb(var(--v-theme-on-surface-variant));
}

/* Responsive design */
@media (max-width: 768px) {
  .db-sidebar {
    min-width: 120px !important;
    max-width: 250px !important;
  }

  .db-resize-handle {
    width: 6px;
  }

  .db-controls {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }

  .search-field {
    max-width: none;
  }

  .db-table-cell {
    max-width: 150px;
    font-size: 0.8rem;
  }
}

/* Custom scrollbar */
.db-tables-list::-webkit-scrollbar,
.db-content :deep(.v-table__wrapper::-webkit-scrollbar) {
  height: 6px;
  width: 6px;
}

.db-tables-list::-webkit-scrollbar-track,
.db-content :deep(.v-table__wrapper::-webkit-scrollbar-track) {
  background: transparent;
}

.db-tables-list::-webkit-scrollbar-thumb,
.db-content :deep(.v-table__wrapper::-webkit-scrollbar-thumb) {
  background: rgb(var(--v-theme-outline-variant));
  border-radius: 3px;
}

.db-tables-list::-webkit-scrollbar-thumb:hover,
.db-content :deep(.v-table__wrapper::-webkit-scrollbar-thumb:hover) {
  background: rgb(var(--v-theme-outline));
}
</style>
