/**
 * Pinia store for OAuth state management
 *
 * Purpose
 * -------
 * Vue/Pinia integration for OAuth authentication state. This store
 * provides reactive state management for OAuth flows and integrates
 * with the OAuthManager service.
 *
 * Usage
 * -----
 * Import and use in Vue components to access OAuth state and actions.
 */

import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { getOAuthManager, OAuthManager } from "./oauthManager";
import {
  OAuthProvider,
  OAuthState,
  OAuthTokens,
  OAuthUser,
} from "./oauthTypes";

export const useOAuthStore = defineStore("oauth", () => {
  // State
  const isAuthenticated = ref(false);
  const user = ref<OAuthUser | null>(null);
  const tokens = ref<OAuthTokens | null>(null);
  const provider = ref<OAuthProvider | null>(null);
  const error = ref<string | null>(null);
  const isLoading = ref(false);

  // OAuth manager instance
  let manager: OAuthManager | null = null;

  // Computed
  const accessToken = computed(() => tokens.value?.access_token || null);
  const isTokenValid = computed(() => {
    if (!tokens.value?.expires_at) return false;
    // Add 60 second buffer
    return tokens.value.expires_at > Date.now() / 1000 + 60;
  });

  /**
   * Initialize OAuth for Microsoft
   *
   * @param clientId - Microsoft Azure AD App client ID
   * @param tenant - Tenant ID ('consumers', 'common', or specific tenant)
   */
  async function initialize(clientId: string, tenant?: string): Promise<void> {
    isLoading.value = true;
    error.value = null;

    try {
      manager = getOAuthManager();
      await manager.initialize(clientId, tenant);

      // Subscribe to state changes
      manager.subscribe(updateFromManager);

      // Load initial state
      updateFromManager(manager.getState());
    } catch (err) {
      error.value = (err as Error).message;
      console.error("OAuth initialization failed:", err);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Start the login flow
   */
  async function login(state?: string): Promise<void> {
    if (!manager) {
      throw new Error("OAuth not initialized. Call initialize() first.");
    }

    isLoading.value = true;
    error.value = null;

    try {
      await manager.login(state);
    } catch (err) {
      error.value = (err as Error).message;
      console.error("Login failed:", err);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Handle OAuth callback after redirect
   */
  async function handleCallback(): Promise<OAuthUser | null> {
    if (!manager) {
      throw new Error("OAuth not initialized. Call initialize() first.");
    }

    isLoading.value = true;
    error.value = null;

    try {
      const oauthUser = await manager.handleCallback();
      return oauthUser;
    } catch (err) {
      error.value = (err as Error).message;
      console.error("Callback handling failed:", err);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Renew the access token silently
   */
  async function renewToken(): Promise<void> {
    if (!manager) {
      throw new Error("OAuth not initialized. Call initialize() first.");
    }

    isLoading.value = true;
    error.value = null;

    try {
      await manager.renewToken();
    } catch (err) {
      error.value = (err as Error).message;
      console.error("Token renewal failed:", err);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Log out the current user
   */
  async function logout(): Promise<void> {
    if (!manager) {
      throw new Error("OAuth not initialized. Call initialize() first.");
    }

    isLoading.value = true;
    error.value = null;

    try {
      await manager.logout();
    } catch (err) {
      error.value = (err as Error).message;
      console.error("Logout failed:", err);
      throw err;
    } finally {
      isLoading.value = false;
    }
  }

  /**
   * Remove user session without redirect
   */
  async function removeUser(): Promise<void> {
    if (!manager) {
      throw new Error("OAuth not initialized. Call initialize() first.");
    }

    try {
      await manager.removeUser();
    } catch (err) {
      error.value = (err as Error).message;
      console.error("Remove user failed:", err);
      throw err;
    }
  }

  /**
   * Clear error state
   */
  function clearError(): void {
    error.value = null;
  }

  /**
   * Update store state from manager
   */
  function updateFromManager(state: OAuthState): void {
    isAuthenticated.value = state.isAuthenticated;
    user.value = state.user;
    tokens.value = state.tokens;
    provider.value = state.provider;
    error.value = state.error;
  }

  /**
   * Get current state snapshot
   */
  function getState(): OAuthState {
    return {
      isAuthenticated: isAuthenticated.value,
      user: user.value,
      tokens: tokens.value,
      provider: provider.value,
      error: error.value,
    };
  }

  return {
    // State
    isAuthenticated,
    user,
    tokens,
    provider,
    error,
    isLoading,
    // Computed
    accessToken,
    isTokenValid,
    // Actions
    initialize,
    login,
    handleCallback,
    renewToken,
    logout,
    removeUser,
    clearError,
    getState,
  };
});
