/**
 * OAuth Utility Functions
 *
 * Purpose
 * -------
 * Helper utilities for OAuth authentication flow.
 * Provider-agnostic functions for managing OAuth state and navigation.
 */

import type { OAuthProvider } from "./oauthTypes";

// ---------------------------------------------------------------------------
// Storage key constants (single source of truth)
// ---------------------------------------------------------------------------

const CURRENT_PROVIDER_KEY = "webtiger:oauth:current_provider";
const RETURN_URL_KEY = "webtiger:oauth:return_url";

// ---------------------------------------------------------------------------
// Callback URL
// ---------------------------------------------------------------------------

/**
 * Get OAuth callback URL for the current environment
 *
 * @returns Callback URL
 */
export function getOAuthCallbackUrl(): string {
  return `${window.location.origin}/oauth/callback`;
}

// ---------------------------------------------------------------------------
// Return URL helpers
// ---------------------------------------------------------------------------

/**
 * Store return URL before OAuth redirect
 *
 * @param url - URL to return to after OAuth flow
 */
export function storeReturnUrl(url: string): void {
  try {
    localStorage.setItem(RETURN_URL_KEY, url);
  } catch (e) {
    console.warn("Failed to store return URL:", e);
  }
}

/**
 * Get and clear stored return URL
 *
 * @returns Return URL or default path
 */
export function getAndClearReturnUrl(): string {
  try {
    const url = localStorage.getItem(RETURN_URL_KEY);
    if (url) {
      localStorage.removeItem(RETURN_URL_KEY);
      return url;
    }
  } catch (e) {
    console.warn("Failed to retrieve return URL:", e);
  }
  return "/";
}

// ---------------------------------------------------------------------------
// Provider persistence helpers
// ---------------------------------------------------------------------------

/**
 * Get the OAuth provider that was stored before the redirect
 *
 * @returns Stored provider or null
 */
export function getStoredProvider(): OAuthProvider | null {
  try {
    return (
      (localStorage.getItem(CURRENT_PROVIDER_KEY) as OAuthProvider) || null
    );
  } catch {
    return null;
  }
}

/**
 * Persist the current OAuth provider
 *
 * @param provider - Provider to store
 */
export function storeProvider(provider: OAuthProvider): void {
  try {
    localStorage.setItem(CURRENT_PROVIDER_KEY, provider);
  } catch (e) {
    console.warn("Failed to store OAuth provider:", e);
  }
}

/**
 * Clear the persisted OAuth provider
 */
export function clearStoredProvider(): void {
  try {
    localStorage.removeItem(CURRENT_PROVIDER_KEY);
  } catch (e) {
    console.warn("Failed to clear stored OAuth provider:", e);
  }
}
