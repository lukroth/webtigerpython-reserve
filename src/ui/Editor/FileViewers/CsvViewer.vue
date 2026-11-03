<!--
  CsvViewer: Display CSV files in a sortable, searchable data table
  
  Features automatic delimiter detection (comma/semicolon), color-coded columns,
  Excel-style column labels (A, B, C...), and file statistics display.
-->
<template>
  <div class="csv-viewer">
    <div class="csv-table-container" v-if="parsedData.length > 0">
      <v-data-table
        :headers="headers"
        :items="rows"
        :items-per-page="itemsPerPage"
        :items-per-page-options="[10, 25, 50, 100]"
        :search="search"
        class="csv-data-table"
        density="compact"
        hover
        fixed-header
        :height="tableHeight"
      >
        <!-- Custom header with column indicators and sorting -->
        <template
          v-slot:headers="{ columns, isSorted, getSortIcon, toggleSort }"
        >
          <tr>
            <template
              v-for="(column, index) in columns"
              :key="column.key ?? index"
            >
              <th
                :class="`csv-header-${index % 6}`"
                class="csv-table-header sortable-header"
                @click="toggleSort(column)"
                :style="{
                  cursor: 'pointer',
                  color: getColumnColor(index % 6),
                }"
              >
                <div class="header-content">
                  <div class="header-row">
                    <span class="column-indicator">{{
                      getColumnLabel(index)
                    }}</span>
                    <v-icon
                      v-if="isSorted(column)"
                      :icon="getSortIcon(column)"
                      size="small"
                      class="sort-icon"
                    />
                  </div>
                  <span class="column-title">{{ column.title }}</span>
                </div>
              </th>
            </template>
          </tr>
        </template>

        <!-- Custom cell rendering with column colors -->
        <template v-slot:item="{ item, index: rowIndex }">
          <tr :class="{ 'even-row': rowIndex % 2 === 0 }">
            <template
              v-for="(header, colIndex) in headers"
              :key="header.key ?? colIndex"
            >
              <td
                :class="`csv-cell-${colIndex % 6}`"
                class="csv-table-cell"
                :style="{ color: getColumnColor(colIndex % 6) }"
              >
                {{ item[header.key] }}
              </td>
            </template>
          </tr>
        </template>

        <!-- Custom top slot for search and controls -->
        <template v-slot:top>
          <div class="csv-controls">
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
            <div class="table-info">
              <v-chip variant="outlined" size="small">
                {{ formatFileSize(csvContent.length) }}
              </v-chip>
              <v-chip variant="outlined" size="small">
                {{ $t("file-viewer.csv-rows", { n: parsedData.length }) }}
              </v-chip>
              <v-chip variant="outlined" size="small">
                {{ $t("file-viewer.csv-columns", { n: headers.length }) }}
              </v-chip>
              <v-chip variant="outlined" size="small" :color="separatorColor">
                {{ detectedSeparator === "," ? "Comma" : "Semicolon" }}
                separated
              </v-chip>
            </div>
          </div>
        </template>
      </v-data-table>
    </div>

    <!-- Empty state -->
    <div v-else class="empty-state">
      <v-icon size="48" color="primary">mdi-table-remove</v-icon>
      <h3>{{ $t("file-viewer.csv-no-data") }}</h3>
      <p>{{ $t("file-viewer.csv-empty") }}</p>
    </div>

    <!-- Loading state -->
    <div v-if="loading" class="loading-overlay">
      <v-progress-circular indeterminate color="primary" size="48" />
      <p>{{ $t("file-viewer.csv-parsing") }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { appStateStore } from "@/appStateStore";
import { computed, onMounted, ref, watch } from "vue";

// Column colors matching csvHighlight.ts
const COLUMN_COLORS_LIGHT = [
  "#374151",
  "#059669",
  "#d97706",
  "#7c2d12",
  "#6366f1",
  "#dc2626",
];

const COLUMN_COLORS_DARK = [
  "#d1d5db",
  "#10b981",
  "#fbbf24",
  "#f87171",
  "#818cf8",
  "#f87171",
];

const props = defineProps<{
  csvContent: string;
  fileName: string;
}>();

const parsedData = ref<string[][]>([]);
const search = ref("");
const loading = ref(false);
const itemsPerPage = ref(25);
const detectedSeparator = ref<"," | ";">(",");

function isDarkMode(): boolean {
  const store = appStateStore();
  return store.darkMode;
}

function getColumnColor(index: number): string {
  const colors = isDarkMode() ? COLUMN_COLORS_DARK : COLUMN_COLORS_LIGHT;
  return colors[index % colors.length];
}

const tableHeight = computed(() => {
  return window.innerHeight - 200;
});

const separatorColor = computed(() => {
  return detectedSeparator.value === "," ? "green" : "blue";
});

const headers = computed(() => {
  if (parsedData.value.length === 0) return [];

  const firstRow = parsedData.value[0];
  return firstRow.map((header, index) => ({
    title: header.trim() || `Column ${index + 1}`,
    key: `col_${index}`,
    sortable: true,
    width: "150px",
  }));
});

const rows = computed(() => {
  if (parsedData.value.length <= 1) return [];

  return parsedData.value.slice(1).map((row) => {
    const obj: Record<string, string> = {};
    headers.value.forEach((header, colIndex) => {
      obj[header.key] = row[colIndex] || "";
    });
    return obj;
  });
});

function detectCSVSeparator(content: string): "," | ";" {
  const sample = content.split("\n").slice(0, 5).join("\n").substring(0, 1000);
  let commaCount = 0;
  let semicolonCount = 0;
  let inQuotes = false;

  for (let i = 0; i < sample.length; i++) {
    const char = sample[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (char === ",") commaCount++;
      else if (char === ";") semicolonCount++;
    }
  }

  return semicolonCount > commaCount ? ";" : ",";
}

function parseCSVLine(line: string, separator: "," | ";" = ","): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

function parseCSV(content: string): string[][] {
  const lines = content.split("\n").filter((line) => line.trim() !== "");
  const separator = detectCSVSeparator(content);
  detectedSeparator.value = separator;

  return lines.map((line) => parseCSVLine(line, separator));
}

function getColumnLabel(index: number): string {
  let label = "";
  let num = index;

  while (num >= 0) {
    label = String.fromCharCode(65 + (num % 26)) + label;
    num = Math.floor(num / 26) - 1;
    if (num < 0) break;
  }

  return label;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

async function loadCSVData() {
  if (!props.csvContent) {
    parsedData.value = [];
    return;
  }

  loading.value = true;

  try {
    if (props.csvContent.length > 50000) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    parsedData.value = parseCSV(props.csvContent);
  } catch (error) {
    console.error("Error parsing CSV:", error);
    parsedData.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.csvContent,
  () => {
    parsedData.value = [];
    loadCSVData();
  },
  { immediate: true },
);

onMounted(() => {
  loadCSVData();
});
</script>

<style scoped>
.csv-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  background: rgb(var(--v-theme-surface));
  position: relative;
}

.csv-table-container {
  flex: 1;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.csv-data-table {
  height: 100%;
}

.csv-controls {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  background: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgb(var(--v-theme-outline-variant));
}

.search-field {
  max-width: 300px;
}

.table-info {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.csv-table-header {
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

.sortable-header:hover {
  background: rgba(var(--v-theme-primary), 0.1) !important;
}

.v-theme--dark .sortable-header:hover {
  background: rgba(var(--v-theme-primary), 0.15) !important;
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

.column-indicator {
  font-size: 0.75rem;
  font-weight: 500;
  opacity: 0.7;
  font-family: monospace;
}

.sort-icon {
  opacity: 0.8;
}

.column-title {
  font-size: 0.875rem;
  font-weight: 600;
}

.csv-table-cell {
  padding: 0.5rem !important;
  border-right: 1px solid rgb(var(--v-theme-outline-variant));
  font-family: "Roboto Mono", monospace;
  font-size: 0.875rem;
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.even-row {
  background: rgba(var(--v-theme-primary), 0.02);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 4rem;
  height: 100%;
  gap: 1rem;
  color: rgb(var(--v-theme-on-surface));
}

.empty-state h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
}

.empty-state p {
  margin: 0;
  text-align: center;
  opacity: 0.8;
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(var(--v-theme-surface), 0.8);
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
  .csv-controls {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
  }

  .search-field {
    max-width: none;
  }

  .table-info {
    justify-content: center;
    flex-wrap: wrap;
  }

  .csv-table-cell {
    max-width: 120px;
    font-size: 0.8rem;
  }
}

/* Scrollbar styling */
.csv-table-container :deep(.v-table__wrapper) {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--v-theme-outline-variant)) transparent;
}

.csv-table-container :deep(.v-table__wrapper::-webkit-scrollbar) {
  height: 6px;
  width: 6px;
}

.csv-table-container :deep(.v-table__wrapper::-webkit-scrollbar-track) {
  background: transparent;
}

.csv-table-container :deep(.v-table__wrapper::-webkit-scrollbar-thumb) {
  background: rgb(var(--v-theme-outline-variant));
  border-radius: 3px;
}

.csv-table-container :deep(.v-table__wrapper::-webkit-scrollbar-thumb:hover) {
  background: rgb(var(--v-theme-outline));
}
</style>
