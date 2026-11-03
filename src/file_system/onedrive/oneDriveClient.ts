/**
 * OneDrive API Client
 *
 * Purpose
 * -------
 * Provides methods to interact with Microsoft OneDrive API using OAuth 2.0
 * authentication. Supports listing folders, downloading/uploading files,
 * creating/deleting items, and finding items by name.
 *
 * Authentication
 * --------------
 * Uses the OAuth token from the OAuth store. Ensure user is authenticated
 * before calling these methods.
 */

import { getOAuthManager } from "../../auth/oauthManager";

const GRAPH_API_BASE = "https://graph.microsoft.com/v1.0";

/**
 * OneDrive item (file or folder)
 */
export interface OneDriveItem {
  id: string;
  name: string;
  size?: number;
  folder?: {
    childCount: number;
  };
  file?: {
    mimeType: string;
  };
  parentReference?: {
    id: string;
    path: string;
    driveId?: string;
  };
  webUrl?: string;
  createdDateTime?: string;
  lastModifiedDateTime?: string;
  "@microsoft.graph.downloadUrl"?: string;
}

/**
 * Response from OneDrive list children API
 */
export interface OneDriveListResponse {
  value: OneDriveItem[];
  "@odata.nextLink"?: string;
}

/**
 * Get the current access token.
 * If the token has expired but the browser still has a valid Microsoft session,
 * attempts a silent renewal before throwing — matching the behaviour on page reload.
 * @throws Error if not authenticated and silent renewal also fails
 */
export async function getAccessToken(): Promise<string> {
  const manager = getOAuthManager();

  if (!manager.isAuthenticated()) {
    // Token may have expired while the tab was open. Try a silent renewal first.
    const renewed = await manager.renewToken();
    if (!renewed) {
      throw new Error(
        "Not authenticated with Microsoft. Please sign in again.",
      );
    }
  }

  const token = manager.getAccessToken();
  if (!token) {
    throw new Error("No access token available. Please sign in again.");
  }

  return token;
}

/**
 * Get the user's OneDrive information
 * This helps detect if OneDrive is available and gets the drive ID
 */
async function getOneDriveDrive(): Promise<any> {
  const token = await getAccessToken();

  const response = await fetch(`${GRAPH_API_BASE}/me/drive`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: { message: response.statusText } }));
    console.error("Failed to get OneDrive drive:", {
      status: response.status,
      error,
    });
    throw new Error(
      `OneDrive not available: ${error.error?.message || response.statusText}`,
    );
  }

  return await response.json();
}

/**
 * List items in OneDrive root or a specific folder
 *
 * @param folderId - Optional folder ID. If not provided, lists root folder
 * @returns Array of OneDrive items
 */
export async function listOneDriveFolder(
  folderId?: string,
): Promise<OneDriveItem[]> {
  const token = await getAccessToken();

  // Try to get drive info first to verify OneDrive is accessible
  if (!folderId) {
    try {
      const driveInfo = await getOneDriveDrive();
      console.log("OneDrive drive accessible:", {
        id: driveInfo.id,
        driveType: driveInfo.driveType,
        owner: driveInfo.owner?.user?.displayName,
      });
    } catch (e) {
      // Diagnostic only, so it must not abort the listing: GET /me/drive
      // describes the whole drive and is outside Files.ReadWrite.AppFolder,
      // so it is expected to fail with app-folder-only consent.
      console.warn(
        "OneDrive drive metadata unavailable (expected with app-folder scope):",
        e,
      );
    }
  }

  const url = folderId
    ? `${GRAPH_API_BASE}/me/drive/items/${folderId}/children?$select=id,name,size,folder,file,parentReference,webUrl,createdDateTime,lastModifiedDateTime,@microsoft.graph.downloadUrl`
    : `${GRAPH_API_BASE}/me/drive/special/approot/children?$select=id,name,size,folder,file,parentReference,webUrl,createdDateTime,lastModifiedDateTime,@microsoft.graph.downloadUrl`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: { message: response.statusText } }));
    console.error("OneDrive API Error:", {
      status: response.status,
      statusText: response.statusText,
      url,
      error,
    });
    throw new Error(
      `Failed to list OneDrive folder: ${error.error?.message || response.statusText}`,
    );
  }

  const data: OneDriveListResponse = await response.json();
  return data.value;
}

/**
 * Find an item by name in a specific folder
 *
 * @param fileName - Name of the file or folder to find
 * @param parentFolderId - Parent folder ID (optional, defaults to root)
 * @returns OneDrive item or null if not found
 */
export async function findOneDriveItemByName(
  fileName: string,
  parentFolderId?: string,
): Promise<OneDriveItem | null> {
  const items = await listOneDriveFolder(parentFolderId);
  return items.find((item) => item.name === fileName) || null;
}

/**
 * Download a file from OneDrive
 *
 * @param itemId - OneDrive item ID
 * @returns File content as ArrayBuffer
 */
export async function downloadOneDriveFile(
  itemId: string,
): Promise<ArrayBuffer> {
  const token = await getAccessToken();

  // Get download URL
  const metadataUrl = `${GRAPH_API_BASE}/me/drive/items/${itemId}`;
  const metadataResponse = await fetch(metadataUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!metadataResponse.ok) {
    const error = await metadataResponse
      .json()
      .catch(() => ({ error: { message: metadataResponse.statusText } }));
    console.error("OneDrive API Error (metadata):", {
      status: metadataResponse.status,
      statusText: metadataResponse.statusText,
      url: metadataUrl,
      error,
    });
    throw new Error(
      `Failed to get file metadata: ${error.error?.message || metadataResponse.statusText}`,
    );
  }

  const metadata: OneDriveItem = await metadataResponse.json();
  const downloadUrl = metadata["@microsoft.graph.downloadUrl"];

  if (!downloadUrl) {
    throw new Error("No download URL available for this file");
  }

  // Download file content (no auth needed for download URL)
  const fileResponse = await fetch(downloadUrl);

  if (!fileResponse.ok) {
    throw new Error(`Failed to download file: ${fileResponse.statusText}`);
  }

  return await fileResponse.arrayBuffer();
}

/**
 * Upload a file to OneDrive
 *
 * @param parentFolderId - Parent folder ID (optional, defaults to root)
 * @param fileName - Name of the file
 * @param content - File content (string, Blob, or ArrayBuffer)
 * @returns Created OneDrive item
 */
export async function uploadOneDriveFile(
  fileName: string,
  content: string | Blob | ArrayBuffer,
  parentFolderId?: string,
): Promise<OneDriveItem> {
  const token = await getAccessToken();

  const url = parentFolderId
    ? `${GRAPH_API_BASE}/me/drive/items/${parentFolderId}:/${encodeURIComponent(fileName)}:/content`
    : `${GRAPH_API_BASE}/me/drive/special/approot:/${encodeURIComponent(fileName)}:/content`;

  // Convert content to appropriate format
  let body: Blob | ArrayBuffer;
  if (typeof content === "string") {
    body = new Blob([content], { type: "text/plain" });
  } else {
    body = content;
  }

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
    },
    body,
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: { message: response.statusText } }));
    throw new Error(
      `Failed to upload file: ${error.error?.message || response.statusText}`,
    );
  }

  return await response.json();
}

/**
 * Create a folder in OneDrive
 *
 * @param folderName - Name of the folder
 * @param parentFolderId - Parent folder ID (optional, defaults to root)
 * @returns Created OneDrive item
 */
export async function createOneDriveFolder(
  folderName: string,
  parentFolderId?: string,
): Promise<OneDriveItem> {
  const token = await getAccessToken();

  const url = parentFolderId
    ? `${GRAPH_API_BASE}/me/drive/items/${parentFolderId}/children`
    : `${GRAPH_API_BASE}/me/drive/special/approot/children`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: folderName,
      folder: {},
      "@microsoft.graph.conflictBehavior": "replace",
    }),
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: { message: response.statusText } }));
    throw new Error(
      `Failed to create folder: ${error.error?.message || response.statusText}`,
    );
  }

  return await response.json();
}

/**
 * Delete a file or folder from OneDrive
 *
 * @param itemId - OneDrive item ID to delete
 * @returns void
 */
export async function deleteOneDriveItem(itemId: string): Promise<void> {
  const token = await getAccessToken();

  const url = `${GRAPH_API_BASE}/me/drive/items/${itemId}`;

  const response = await fetch(url, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok && response.status !== 204) {
    const error = await response
      .json()
      .catch(() => ({ error: { message: response.statusText } }));
    throw new Error(
      `Failed to delete item: ${error.error?.message || response.statusText}`,
    );
  }
}

/**
 * Download a file using the direct download URL if available, falling back to the metadata API.
 * Preferred over downloadOneDriveFile when the item object is already in hand.
 */
export async function downloadOneDriveFileItem(
  file: OneDriveItem,
): Promise<ArrayBuffer> {
  if (file["@microsoft.graph.downloadUrl"]) {
    const response = await fetch(file["@microsoft.graph.downloadUrl"]);
    if (!response.ok) {
      throw new Error(
        `Failed to download ${file.name}: ${response.statusText}`,
      );
    }
    return response.arrayBuffer();
  }
  return downloadOneDriveFile(file.id);
}

// ============================================================================
// #region Share Link API
// ============================================================================

/**
 * Encode a OneDrive share link for use with the Microsoft Graph shares API.
 */
export function encodeShareLink(shareLink: string): string {
  const url = shareLink.split("?")[0];
  const base64 = btoa(url);
  const urlSafe = base64
    .replace(/=+$/, "")
    .replace(/\//g, "_")
    .replace(/\+/g, "-");
  return "u!" + urlSafe;
}

/**
 * Resolve a public OneDrive share link to a drive item.
 * The returned item is always a folder; throws if the link points to a file.
 */
export async function getDriveItemFromShareLink(
  shareLink: string,
): Promise<OneDriveItem> {
  const encodedUrl = encodeShareLink(shareLink);
  const token = await getAccessToken();

  const response = await fetch(
    `${GRAPH_API_BASE}/shares/${encodedUrl}/driveItem`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!response.ok) {
    const errorText = await response.text();
    if (response.status === 403) {
      throw new Error(
        `Access denied to shared folder. The folder owner needs to explicitly share it with your Microsoft account, or you need to sign in with the account that owns the folder.`,
      );
    }
    if (response.status === 404) {
      throw new Error(
        `Shared folder not found. Please check the link and ensure it is valid.`,
      );
    }
    throw new Error(
      `Failed to access shared item: ${response.status} ${response.statusText}. ${errorText}`,
    );
  }

  const item: OneDriveItem = await response.json();

  if (!item.folder) {
    throw new Error("Shared link must point to a folder, not a file");
  }

  return item;
}

/**
 * List items inside a shared OneDrive folder.
 * For the root of the share use itemId = undefined; for subfolders supply both itemId and driveId.
 */
export async function listSharedOneDriveFolder(
  shareLink: string,
  itemId?: string,
  driveId?: string,
): Promise<OneDriveItem[]> {
  const encodedUrl = encodeShareLink(shareLink);
  const token = await getAccessToken();

  const endpoint =
    itemId && driveId
      ? `${GRAPH_API_BASE}/drives/${driveId}/items/${itemId}/children`
      : `${GRAPH_API_BASE}/shares/${encodedUrl}/driveItem/children`;

  const response = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Failed to list shared folder: ${response.status} ${response.statusText}. ${errorText}`,
    );
  }

  const data = await response.json();
  return data.value || [];
}

/**
 * Download a file from a shared OneDrive folder.
 * Uses the direct download URL on the item when available.
 */
export async function downloadSharedOneDriveFile(
  shareLink: string,
  file: OneDriveItem,
): Promise<ArrayBuffer> {
  if (file["@microsoft.graph.downloadUrl"]) {
    const response = await fetch(file["@microsoft.graph.downloadUrl"]);
    if (!response.ok) {
      throw new Error(`Failed to download file: ${response.statusText}`);
    }
    return response.arrayBuffer();
  }

  // No direct URL on the item — fetch metadata to obtain one
  const encodedUrl = encodeShareLink(shareLink);
  const token = await getAccessToken();

  const metadataResponse = await fetch(
    `${GRAPH_API_BASE}/shares/${encodedUrl}/items/${file.id}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!metadataResponse.ok) {
    const errorText = await metadataResponse.text();
    throw new Error(
      `Failed to get file metadata: ${metadataResponse.status} ${metadataResponse.statusText}. ${errorText}`,
    );
  }

  const fileItem: OneDriveItem = await metadataResponse.json();

  if (fileItem["@microsoft.graph.downloadUrl"]) {
    const response = await fetch(fileItem["@microsoft.graph.downloadUrl"]);
    if (!response.ok) {
      throw new Error(`Failed to download file: ${response.statusText}`);
    }
    return response.arrayBuffer();
  }

  // Last resort: content endpoint
  const contentResponse = await fetch(
    `${GRAPH_API_BASE}/shares/${encodedUrl}/items/${file.id}/content`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!contentResponse.ok) {
    const errorText = await contentResponse.text();
    throw new Error(
      `Failed to download file: ${contentResponse.status} ${contentResponse.statusText}. ${errorText}`,
    );
  }

  return contentResponse.arrayBuffer();
}
// #endregion
