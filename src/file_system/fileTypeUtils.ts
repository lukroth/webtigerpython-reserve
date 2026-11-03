/**
 * Determine if a file should be treated as text based on MIME type and extension
 * @param mimeType - MIME type of the file
 * @param fileName - Name of the file
 * @returns True if file should be treated as text
 */
export function isTextFile(mimeType: string, fileName: string): boolean {
  if (mimeType.startsWith("text/")) return true;

  const textMimeTypes = [
    "application/json",
    "application/xml",
    "application/javascript",
    "application/typescript",
    "application/x-python",
    "application/x-yaml",
    "text/x-python",
    "text/x-yaml",
    "text/yaml",
  ];

  if (textMimeTypes.includes(mimeType)) return true;

  const textExtensions = [
    ".txt",
    ".py",
    ".js",
    ".ts",
    ".html",
    ".css",
    ".json",
    ".xml",
    ".md",
    ".rst",
    ".csv",
    ".tsv",
    ".yaml",
    ".yml",
    ".ini",
    ".cfg",
    ".conf",
    ".log",
    ".sql",
    ".sh",
    ".bat",
    ".ps1",
    ".dockerfile",
    ".gitignore",
    ".gitattributes",
    ".editorconfig",
    ".env",
  ];

  const lowerFileName = fileName.toLowerCase();
  return textExtensions.some((ext) => lowerFileName.endsWith(ext));
}

/**
 * Get MIME type from file extension
 * @param fileName - Name of the file
 * @returns MIME type
 */
export function getTypeFromExtension(fileName: string): string {
  const extension = fileName.toLowerCase().split(".").pop() || "";

  const mimeTypes: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    bmp: "image/bmp",
    webp: "image/webp",
    svg: "image/svg+xml",
    ico: "image/x-icon",

    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    aac: "audio/aac",
    flac: "audio/flac",
    mid: "audio/midi",
    midi: "audio/midi",
    aif: "audio/x-aiff",
    aiff: "audio/x-aiff",

    mp4: "video/mp4",
    webm: "video/webm",
    avi: "video/x-msvideo",
    mov: "video/quicktime",

    txt: "text/plain",
    py: "text/x-python",
    js: "application/javascript",
    ts: "application/typescript",
    html: "text/html",
    css: "text/css",
    json: "application/json",
    xml: "application/xml",
    md: "text/markdown",
    csv: "text/csv",
    yaml: "text/yaml",
    yml: "text/yaml",

    wasm: "application/wasm",

    zip: "application/zip",
    rar: "application/x-rar-compressed",
    "7z": "application/x-7z-compressed",
    tar: "application/x-tar",
    gz: "application/gzip",

    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };

  return mimeTypes[extension] || "application/octet-stream";
}
