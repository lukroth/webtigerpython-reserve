/**
 * File Upload and Download Composable
 *
 * Handles uploading files to and downloading files from the virtual file system.
 *
 * Upload Features:
 * - File picker dialog upload with progress tracking
 * - Drag-and-drop file upload with visual feedback
 * - ZIP file extraction support
 * - Progress tracking and user notifications
 * - Auto-expansion of target directories
 * - Automatic file opening via centralized selection logic
 *
 * Download Features:
 * - Download all files as ZIP archive
 * - Automatic single file direct download (no ZIP needed)
 *
 * Integrates with file system for storage and tree updates.
 */

import {
  addFileFS,
  createDirectoryFS,
  existsFS,
  getAllFilesAndDirectoriesFS,
  triggerFileSystemUpdate,
} from "@/file_system/fs_main";
import { getTypeFromExtension, isTextFile } from "@/file_system/fileTypeUtils";
import { alertStore } from "@/ui/Alerts/alertStore";
import { ref } from "vue";
import { codeStore } from "../../Editor/codeStore";
import { getWorkspaceRoot } from "../utils/fileSystemUtils";

export function useFileUpAndDownload() {
  //#region State Management

  // File drag-and-drop state for external files
  const dragOverFiles = ref(false);
  const dragOverCounter = ref(0);

  // Timer for file drag over state cleanup (5 second safety timeout)
  let fileDragOverTimer: NodeJS.Timeout | null = null;

  // Dependencies - will be injected via initialization
  let updateFileTree: (() => Promise<void>) | null = null;
  let expandDirectoryAndParents: ((path: string) => void) | null = null;

  //#endregion

  //#region Initialization

  /**
   * Initialize the file up/download composable with required dependencies
   * @param deps - Object containing required functions from other composables
   */
  function initFileUpAndDownload(deps: {
    updateFileTree: () => Promise<void>;
    expandDirectoryAndParents: (path: string) => void;
  }) {
    updateFileTree = deps.updateFileTree;
    expandDirectoryAndParents = deps.expandDirectoryAndParents;
  }

  //#endregion

  //#region Helper Functions

  /**
   * Helper function to create and manage progress indicator for file uploads
   * @param operation - Name of the operation (e.g., "Uploading files", "Uploading dropped files")
   * @returns Object with progress management functions
   */
  function createProgressIndicator(operation: string = "Uploading files") {
    let hideProgress: (() => void) | null = null;
    let progressRef: any = null;

    return {
      show: () => {
        const [hide, progress] = alertStore().showLoadAlert(
          "info",
          `${operation}...`,
        );
        hideProgress = hide;
        progressRef = progress;
        return progress;
      },
      update: (current: number, total: number, fileName: string) => {
        if (progressRef) {
          const percentage = Math.round((current / total) * 100);
          progressRef.value = percentage;

          // Update alert text to show current file being processed
          const alertItem = alertStore().alertList.find(
            (alert) =>
              "percentage" in alert && alert.percentage === progressRef,
          );
          if (alertItem) {
            alertItem.text = `${operation}... (${current}/${total}) ${fileName}`;
          }
        }
      },
      hide: () => {
        if (hideProgress) {
          hideProgress();
          hideProgress = null;
          progressRef = null;
        }
      },
    };
  }

  //#endregion

  //#region ZIP Operations

  /**
   * Extract and upload files from a ZIP archive to the filesystem
   * @param zipFile - The ZIP file to extract
   * @param targetPath - Optional target directory path (defaults to root)
   * @param onProgress - Optional progress callback function (current, total, fileName)
   * @returns Promise with array of extraction results
   */
  async function extractZipToFileSystem(
    zipFile: File,
    targetPath: string = "",
    onProgress?: (current: number, total: number, fileName: string) => void,
  ): Promise<
    Array<{
      name: string;
      path: string;
      success: boolean;
      error?: string;
    }>
  > {
    // Dynamically import JSZip
    const JSZip = (await import("jszip")).default;

    const results: Array<{
      name: string;
      path: string;
      success: boolean;
      error?: string;
    }> = [];

    try {
      // Load the ZIP file
      const zip = await JSZip.loadAsync(zipFile);

      // Get all files (excluding directories)
      const fileEntries = Object.entries(zip.files).filter(
        ([_, zipEntry]) => !zipEntry.dir,
      );
      const totalFiles = fileEntries.length;
      let currentFileIndex = 0;

      // Process each file in the ZIP
      for (const [relativePath, zipEntry] of fileEntries) {
        currentFileIndex++;
        const fileName = relativePath.split("/").pop() || relativePath;
        onProgress?.(currentFileIndex, totalFiles, fileName);

        try {
          // Calculate the target path
          const fullPath = targetPath
            ? `${targetPath}/${relativePath}`
            : relativePath;

          // Create directories if needed
          const pathParts = relativePath.split("/");
          if (pathParts.length > 1) {
            // Create parent directories
            let currentPath = targetPath;
            for (let i = 0; i < pathParts.length - 1; i++) {
              currentPath = currentPath
                ? `${currentPath}/${pathParts[i]}`
                : pathParts[i];
              try {
                const exists = await existsFS(currentPath);
                if (!exists) {
                  await createDirectoryFS(currentPath, false);
                  await window.electronAPI.createItem(
                    codeStore().localFolderPath,
                    "directory",
                    currentPath,
                  );
                }
              } catch (error) {
                // Directory might already exist, continue
              }
            }
          }

          // Determine if the file should be treated as text or binary
          const fileName = pathParts[pathParts.length - 1];
          const mimeType = getTypeFromExtension(fileName);

          let content: string | ArrayBuffer;
          if (isTextFile(mimeType, fileName)) {
            // Extract as text
            content = await zipEntry.async("text");
            await addFileFS(fullPath, content, false);
          } else {
            // Extract as binary (ArrayBuffer)
            content = await zipEntry.async("arraybuffer");
            await addFileFS(fullPath, content, false);
          }
          if (codeStore().isLocalFolder) {
            await window.electronAPI.writeFile(
              [codeStore().localFolderPath, fullPath].join("/"),
              content,
            );
          }

          results.push({
            name: fileName,
            path: fullPath,
            success: true,
          });
        } catch (error) {
          results.push({
            name: relativePath,
            path: targetPath ? `${targetPath}/${relativePath}` : relativePath,
            success: false,
            error: String(error),
          });
        }
      }

      // Trigger file system tree update after all files are extracted
      triggerFileSystemUpdate();

      return results;
    } catch (error) {
      throw new Error(`Failed to extract ZIP file: ${error}`);
    }
  }

  /**
   * Download all files in the filesystem as a ZIP file, or single file directly if only one file exists
   * @param filename - Optional filename for the zip file (defaults to "filesystem.zip")
   */
  async function downloadAllFilesZip(): Promise<void> {
    // Generate timestamped filename
    const timestamp = new Date()
      .toISOString()
      .slice(0, 16)
      .replace(/[:-]/g, "");
    const filename = `filesystem_${timestamp}.zip`;

    // Save currently open file to IndexedDB to ensure latest changes are included
    try {
      // Import codeStore to access current file content
      const { codeStore } = await import("../../Editor/codeStore");
      const store = codeStore();

      // Save the currently open file if there's content and a filename
      if (store.code && store.currentOpenFile) {
        await addFileFS(store.currentOpenFile, store.code, false);
        console.log(
          `Saved current file ${store.currentOpenFile} before download`,
        );
      }
    } catch (error) {
      console.warn("Could not save current file before download:", error);
      // Continue with download even if save fails
    }

    try {
      // Get all files and directories from the filesystem
      const { files, directories } = await getAllFilesAndDirectoriesFS();

      const fileCount = Object.keys(files).length;
      const directoryCount = directories.length;

      // If there's only one file and no directories, download the file directly
      if (fileCount === 1 && directoryCount === 0) {
        const [filePath, fileData] = Object.entries(files)[0];

        let downloadBlob: Blob;
        let downloadFilename = fileData.name;

        if (fileData.data instanceof Blob) {
          downloadBlob = fileData.data;
        } else if (fileData.data instanceof Uint8Array) {
          downloadBlob = new Blob([new Uint8Array(fileData.data)]);
        } else if (typeof fileData.data === "string") {
          downloadBlob = new Blob([fileData.data], {
            type: "text/plain; charset=utf-8",
          });
        } else {
          throw new Error("Unknown file data type for direct download");
        }

        // Create download link and trigger download
        const downloadLink = document.createElement("a");
        downloadLink.href = URL.createObjectURL(downloadBlob);
        downloadLink.download = downloadFilename;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);

        // Clean up the object URL
        URL.revokeObjectURL(downloadLink.href);

        console.log(`Downloaded single file: ${downloadFilename}`);
        return;
      }

      // Multiple files or directories exist, create ZIP archive
      // Dynamically import JSZip to avoid bundle bloat
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();

      // First, create all directories in the ZIP to ensure proper structure
      directories.forEach((dirPath) => {
        if (dirPath) {
          // JSZip automatically creates directories when we specify a path ending with /
          // But we need to explicitly create empty directories
          zip.folder(dirPath);
        }
      });

      // Add each file to the zip with its full path
      for (const [filePath, fileData] of Object.entries(files)) {
        if (fileData.data instanceof Blob) {
          // For Blob data, add as binary
          const arrayBuffer = await fileData.data.arrayBuffer();
          zip.file(filePath, arrayBuffer);
        } else if (fileData.data instanceof Uint8Array) {
          // For Uint8Array data, add as binary
          zip.file(filePath, fileData.data);
        } else if (typeof fileData.data === "string") {
          // For string data, add as text
          zip.file(filePath, fileData.data);
        }
      }

      // Generate the zip file
      const zipBlob = await zip.generateAsync({ type: "blob" });

      // Create download link and trigger download
      const downloadLink = document.createElement("a");
      downloadLink.href = URL.createObjectURL(zipBlob);
      downloadLink.download = filename;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      // Clean up the object URL
      URL.revokeObjectURL(downloadLink.href);

      console.log(
        `Downloaded ${fileCount} files and ${directoryCount} directories as ${filename}`,
      );
    } catch (error) {
      console.error("Error downloading files:", error);
      throw new Error(`Failed to download files: ${error}`);
    }
  }

  //#endregion
  //#region File Upload Operations

  /**
   * Handles drag over event for external file uploads
   * @param event - DragEvent
   * @param targetPath - Target path for file upload (null for root)
   */
  function handleFileDragOver(event: DragEvent, targetPath: string | null) {
    event.preventDefault();
    event.stopPropagation();

    // Check if this is an external file drag (not internal file tree item)
    if (event.dataTransfer && event.dataTransfer.types.includes("Files")) {
      dragOverCounter.value++;
      dragOverFiles.value = true;
      event.dataTransfer.dropEffect = "copy";

      // Clear any existing timer and start a new 5-second safety timer
      if (fileDragOverTimer) {
        clearTimeout(fileDragOverTimer);
      }
      fileDragOverTimer = setTimeout(() => {
        // Safety cleanup after 5 seconds
        dragOverFiles.value = false;
        dragOverCounter.value = 0;
        fileDragOverTimer = null;
      }, 5000);
    }
  }

  /**
   * Handles drag leave event for external file uploads
   * @param event - DragEvent
   * @param targetPath - Target path for file upload (null for root)
   */
  function handleFileDragLeave(event: DragEvent, targetPath: string | null) {
    event.preventDefault();
    event.stopPropagation();

    // Check if this is an external file drag
    if (event.dataTransfer && event.dataTransfer.types.includes("Files")) {
      dragOverCounter.value--;
      if (dragOverCounter.value <= 0) {
        dragOverCounter.value = 0;
        dragOverFiles.value = false;

        // Clear the safety timer since drag state is properly reset
        if (fileDragOverTimer) {
          clearTimeout(fileDragOverTimer);
          fileDragOverTimer = null;
        }
      }
    }
  }

  /**
   * Handles drop event for external file uploads
   * Can accept either a DragEvent or a FileList directly
   * @param eventOrFiles - DragEvent or FileList
   * @param targetPath - Target path for file upload (null for root)
   */
  async function uploadFilesDrop(
    eventOrFiles: DragEvent | FileList,
    targetPath: string | null,
  ) {
    // Handle DragEvent
    if (eventOrFiles instanceof DragEvent) {
      const event = eventOrFiles;
      event.preventDefault();
      event.stopPropagation();

      // Reset drag state
      dragOverFiles.value = false;
      dragOverCounter.value = 0;

      // Clear the safety timer since drag operation is complete
      if (fileDragOverTimer) {
        clearTimeout(fileDragOverTimer);
        fileDragOverTimer = null;
      }

      // Check if this is an external file drag
      if (
        !event.dataTransfer ||
        !event.dataTransfer.files ||
        event.dataTransfer.files.length === 0
      ) {
        return;
      }

      eventOrFiles = event.dataTransfer.files;

      // Detect dropped folders via DataTransferItem entries and warn the user
      if (event.dataTransfer.items) {
        const items = Array.from(event.dataTransfer.items);
        const folderCount = items.filter((item) => {
          const entry = item.webkitGetAsEntry?.();
          return entry?.isDirectory;
        }).length;
        if (folderCount > 0) {
          alertStore().showAlert(
            "warning",
            `Folders cannot be uploaded directly. Please compress ${folderCount === 1 ? "the folder" : "the folders"} into a ZIP archive and upload the .zip file instead.`,
            8000,
          );
        }
      }
    }

    // Process the files (either from event or passed directly)
    try {
      const fileArray = Array.from(eventOrFiles);
      // Use workspace root if targetPath is null (dropping at root)
      const targetDirectory = targetPath || getWorkspaceRoot();
      await processFileUploads(
        fileArray,
        targetDirectory,
        "Uploading dropped files",
      );
    } catch (error) {
      console.error("Failed to upload dropped files:", error);
      alertStore().showAlert("error", `Failed to upload files: ${error}`);
    }
  }

  /**
   * Upload multiple files using file picker dialog
   * Supports all file types (text, images, audio, etc.) and ZIP archives
   * When uploading to root (workspace replacement), clears the file system first
   * @param targetPath - Target directory path (empty string for root)
   * @param isWorkspaceReplacement - If true, clears the file system before uploading (default: false)
   */
  async function uploadFilesFilePicker(
    targetPath: string = "",
    isWorkspaceReplacement: boolean = false,
  ) {
    // If called as an event handler, targetPath will be an event object
    if (targetPath && typeof targetPath === "object" && "type" in targetPath) {
      targetPath = "";
    }

    try {
      // Create file input for file selection
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "*/*";
      input.multiple = true;

      // Wait for file selection
      const files = await new Promise<FileList | null>((resolve) => {
        input.onchange = () => resolve(input.files);
        input.click();
      });

      // If files were selected, process them
      if (files && files.length > 0) {
        // If this is a workspace replacement, clear the file system first
        if (isWorkspaceReplacement) {
          const { clearAllFS } = await import("../../../file_system/fs_main");
          await clearAllFS();
          // Note: Session storage clearing is handled by ProviderMenu's handleFilesystemImported
        }

        const fileArray = Array.from(files);
        let effectiveTargetPath = targetPath;
        if (!isWorkspaceReplacement) {
          effectiveTargetPath = !targetPath ? getWorkspaceRoot() : targetPath;
        }

        await processFileUploads(
          fileArray,
          effectiveTargetPath,
          isWorkspaceReplacement ? "Importing files" : "Uploading files",
        );
      }
      // If no files selected (cancelled), do nothing - file system stays as is
    } catch (error) {
      alertStore().showAlert("error", `Failed to upload files: ${error}`);
    }
  }

  /**
   * Internal function to process and upload files
   * Handles both regular files and ZIP extraction with progress tracking
   * @param files - Array of files to upload
   * @param targetPath - Target directory path (empty string for root)
   * @param operationName - Name of the operation for progress display
   * @returns Progress indicator object
   */
  async function processFileUploads(
    files: File[],
    targetPath: string,
    operationName: string = "Uploading files",
  ) {
    const progress = createProgressIndicator(operationName);
    progress.show();

    const results: Array<{
      name: string;
      path: string;
      success: boolean;
      error?: string;
    }> = [];

    // Track operation counts for success message
    let zipArchiveCount = 0;
    let regularFileCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileName = file.name;
        progress.update(i + 1, files.length, fileName);

        try {
          // Check if it's a ZIP file and handle accordingly
          if (fileName.toLowerCase().endsWith(".zip")) {
            // Define progress callback for ZIP extraction
            const zipProgress = (
              current: number,
              total: number,
              zipFileName: string,
            ) => {
              progress.update(
                i + 1,
                files.length,
                `${fileName} - ${zipFileName}`,
              );
            };

            const zipResults = await extractZipToFileSystem(
              file,
              targetPath,
              zipProgress,
            );
            results.push(
              ...zipResults.map((r) => ({
                ...r,
                name: `${r.name} (extracted)`,
              })),
            );
            zipArchiveCount++; // Count the ZIP archive, not the files inside
          } else {
            // Regular file upload
            const filePath = targetPath
              ? `${targetPath}/${fileName}`
              : fileName;

            await addFileFS(filePath, file, false);
            if (codeStore().isLocalFolder) {
              await window.electronAPI.writeFile(
                [codeStore().localFolderPath, filePath].join("/"),
                await file.arrayBuffer(),
              );
            }

            results.push({
              name: fileName,
              path: filePath,
              success: true,
            });
            regularFileCount++;
          }
        } catch (error) {
          results.push({
            name: fileName,
            path: targetPath ? `${targetPath}/${fileName}` : fileName,
            success: false,
            error: String(error),
          });
        }
      }

      // Update file tree after all uploads
      if (results.length > 0) {
        // Auto-expand target directory to show uploaded files
        if (targetPath && expandDirectoryAndParents) {
          expandDirectoryAndParents(targetPath);
        }
        updateFileTree && (await updateFileTree());

        // Auto-open the most useful file, but don't pick a run file: no run
        // file means "run the open file", which is the sensible default for
        // freshly uploaded work.
        const { findAndOpenFile } = await import("../utils/fileSystemUtils");
        await findAndOpenFile();

        // Show success/failure messages
        const successful = results.filter((r) => r.success);
        const failed = results.filter((r) => !r.success);

        if (successful.length > 0) {
          let message = "";
          if (zipArchiveCount > 0 && regularFileCount > 0) {
            message = `${regularFileCount} file(s) uploaded and ${zipArchiveCount} ZIP archive(s) extracted successfully`;
          } else if (zipArchiveCount > 0) {
            const extractedFileCount = successful.filter((r) =>
              r.name.includes("extracted"),
            ).length;
            message = `${zipArchiveCount} ZIP archive(s) extracted successfully (${extractedFileCount} file${extractedFileCount !== 1 ? "s" : ""})`;
          } else {
            message = `${successful.length} file(s) uploaded successfully`;
          }

          alertStore().showAlert("success", message);
        }

        if (failed.length > 0) {
          alertStore().showAlert(
            "warning",
            `${failed.length} file(s) failed to upload`,
          );
        }
      }
    } finally {
      progress.hide();
    }

    return results;
  }

  //#endregion

  //#region Return Values
  return {
    // State
    dragOverFiles,

    // Functions
    initFileUpAndDownload,
    handleFileDragOver,
    handleFileDragLeave,
    uploadFilesDrop,
    uploadFilesFilePicker,
    downloadAllFilesZip,
    extractZipToFileSystem,
  };
  //#endregion
}
