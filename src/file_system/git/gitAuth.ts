/**
 * Credential helpers for in-browser git operations (clone, push, …).
 * Credentials are stored in localStorage under `webtiger:git:creds:<host>`.
 * Currently only GitHub token is supported, but could be expanded to support other providers or credential types in the future.
 * WARNING: XSS vulnerability: accessible to any same-origin script (webtigerpython) — sanitize all text inputs.
 */

export interface GitAuthCredentials {
  username?: string; // could be used later e.g. for OAuth flows
  password?: string; // could be used later e.g. for OAuth flows
  token?: string; // GitHub token
}

const STORAGE_PREFIX = "webtiger:git:creds:";

function saveCredentials(host: string, creds: GitAuthCredentials): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + host, JSON.stringify(creds));
  } catch (e) {
    console.warn("gitAuth.saveCredentials: failed to persist credentials", e);
  }
}

function getCredentials(host: string): GitAuthCredentials | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + host);
    if (!raw) return null;
    return JSON.parse(raw) as GitAuthCredentials;
  } catch (e) {
    console.warn("gitAuth.getCredentials: failed to read credentials", e);
    return null;
  }
}

function clearCredentials(host: string): void {
  try {
    localStorage.removeItem(STORAGE_PREFIX + host);
  } catch (e) {
    console.warn("gitAuth.clearCredentials: failed to clear credentials", e);
  }
}

// Token setters and getters for GitHub (host: "github.com"). Can be extended for other providers if needed.
export function saveGitHubToken(token: string): void {
  saveCredentials("github.com", { token });
}

export function getGitHubToken(): string | null {
  const c = getCredentials("github.com");
  return c && c.token ? c.token : null;
}

export function clearGitHubToken(): void {
  clearCredentials("github.com");
}
