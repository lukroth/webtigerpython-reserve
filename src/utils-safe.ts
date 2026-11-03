/**
 * This file contains only utility functions that are safe to use in both the main and renderer processes.
 */

/**
 * @returns true if the app runs inside electron
 */
export function isElectron() {
  return navigator.userAgent.toLowerCase().includes("electron");
}

/**
 * @returns the current session id
 */
export function getSessionId(): string {
  if (isElectron()) {
    if (!window.name) {
      window.name = `wtp_win_${crypto.randomUUID()}`;
    }
    return window.name;
  }
  let id = sessionStorage.getItem("WTPsessionID");
  if (!id) {
    id = new Date().getTime().toString();
    sessionStorage.setItem("WTPsessionID", id);
  }
  return id;
}
