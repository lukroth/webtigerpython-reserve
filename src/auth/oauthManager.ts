/**
 * OAuth 2.0 Manager
 *
 * Purpose
 * -------
 * Provides OAuth 2.0 authentication using PKCE for browser-based applications.
 * Handles login, logout, token management, and user session persistence.
 * Designed to support multiple OAuth providers.
 */

import { User, UserManager } from "oidc-client-ts";
import type { MicrosoftOAuthConfig } from "./oauthConfig";
import { createOAuthManager } from "./oauthConfig";
import {
  OAuthProvider,
  OAuthState,
  OAuthTokens,
  OAuthUser,
} from "./oauthTypes";
import {
  clearStoredProvider,
  getStoredProvider,
  storeProvider,
  storeReturnUrl,
} from "./oauthUtils";

export class OAuthManager {
  private userManager: UserManager | null = null;
  private currentProvider: OAuthProvider | null = null;
  private state: OAuthState = {
    isAuthenticated: false,
    user: null,
    tokens: null,
    provider: null,
    error: null,
  };

  private listeners: Array<(state: OAuthState) => void> = [];

  constructor() {
    this.loadPersistedState();
  }

  /**
   * Initialize OAuth for a specific provider
   *
   * @param provider - OAuth provider to use
   * @param config - Provider-specific configuration
   */
  async initializeProvider(
    provider: "microsoft",
    config: MicrosoftOAuthConfig,
  ): Promise<void> {
    try {
      this.currentProvider = provider;
      this.userManager = createOAuthManager(provider, config);
      storeProvider(provider);

      // Try to load existing user session from oidc-client-ts storage
      const user = await this.userManager.getUser();
      if (user && !user.expired) {
        this.handleUserLoaded(user, provider);
      } else if (user && user.expired) {
        // Try to renew silently if expired
        try {
          const renewedUser = await this.userManager.signinSilent();
          if (renewedUser) {
            this.handleUserLoaded(renewedUser, provider);
          }
        } catch (renewError) {
          console.warn("Silent token renewal failed:", renewError);
          // Clear expired session
          await this.userManager.removeUser();
          this.clearState();
        }
      }
    } catch (error) {
      console.error("Failed to initialize OAuth:", error);
      this.updateState({ error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Initialize OAuth for Microsoft (convenience method)
   *
   * @param clientId - Microsoft Azure AD App client ID
   * @param tenant - Tenant ID ('consumers', 'common', or specific tenant)
   */
  async initialize(clientId: string, tenant?: string): Promise<void> {
    return this.initializeProvider("microsoft", {
      clientId,
      tenant: tenant || "common",
    });
  }

  /**
   * Start the login flow (redirects to provider)
   *
   * @param state - Optional state parameter for OAuth
   */
  async login(state?: string): Promise<void> {
    if (!this.userManager) {
      throw new Error("OAuth manager not initialized");
    }

    try {
      storeReturnUrl(window.location.href);
      await this.userManager.signinRedirect({
        state,
        prompt: "select_account", // Force account selection screen
      });
    } catch (error) {
      console.error("Login failed:", error);
      this.updateState({ error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Handle the OAuth callback after redirect
   *
   * @returns User object if successful
   */
  async handleCallback(): Promise<OAuthUser | null> {
    if (!this.userManager) {
      throw new Error(
        "OAuth manager not initialized. Please initialize before handling callback.",
      );
    }

    try {
      const user = await this.userManager.signinRedirectCallback();

      if (user) {
        const provider =
          this.currentProvider || getStoredProvider() || "microsoft";

        this.handleUserLoaded(user, provider);
        return user as OAuthUser;
      }
      return null;
    } catch (error) {
      console.error("Callback handling failed:", error);
      this.updateState({ error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Silent token renewal (iframe-based)
   * Only works if the provider supports it and user is still logged in
   */
  async renewToken(): Promise<User | null> {
    if (!this.userManager) {
      throw new Error("OAuth manager not initialized");
    }

    try {
      const user = await this.userManager.signinSilent();
      if (user && this.currentProvider) {
        this.handleUserLoaded(user, this.currentProvider);
      }
      return user;
    } catch (error) {
      console.error("Token renewal failed:", error);
      this.updateState({ error: (error as Error).message });
      return null;
    }
  }

  /**
   * Log out the current user
   */
  async logout(): Promise<void> {
    if (!this.userManager) {
      throw new Error("OAuth manager not initialized");
    }

    try {
      // Clear local state first
      this.clearState();

      // Then sign out (this will redirect to provider and back)
      await this.userManager.signoutRedirect();
    } catch (error) {
      console.error("Logout failed:", error);
      this.updateState({ error: (error as Error).message });
      throw error;
    }
  }

  /**
   * Remove the user session without redirect
   */
  async removeUser(): Promise<void> {
    if (!this.userManager) {
      throw new Error("OAuth manager not initialized");
    }

    await this.userManager.removeUser();
    this.clearState();
  }

  /**
   * Get the current access token
   *
   * @returns Access token or null
   */
  getAccessToken(): string | null {
    return this.state.tokens?.access_token || null;
  }

  /**
   * Get the current user
   *
   * @returns User object or null
   */
  getUser(): OAuthUser | null {
    return this.state.user;
  }

  /**
   * Check if user is authenticated and token is valid
   *
   * @returns True if authenticated
   */
  isAuthenticated(): boolean {
    return this.state.isAuthenticated && this.isTokenValid();
  }

  /**
   * Get the current authentication state
   *
   * @returns Current OAuth state
   */
  getState(): OAuthState {
    return { ...this.state };
  }

  /**
   * Subscribe to state changes
   *
   * @param listener - Callback function
   * @returns Unsubscribe function
   */
  subscribe(listener: (state: OAuthState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  /**
   * Check if the current token is still valid
   */
  private isTokenValid(): boolean {
    if (!this.state.tokens?.expires_at) {
      return false;
    }
    // Add 60 second buffer
    return this.state.tokens.expires_at > Date.now() / 1000 + 60;
  }

  /**
   * Handle user loaded from OAuth flow
   */
  private handleUserLoaded(user: User, provider: OAuthProvider): void {
    const oauthUser: OAuthUser = {
      ...(user as any),
      provider,
    };

    const tokens: OAuthTokens = {
      access_token: user.access_token,
      token_type: user.token_type,
      expires_at: user.expires_at,
      refresh_token: user.refresh_token,
      id_token: user.id_token,
      scope: user.scope,
    };

    this.updateState({
      isAuthenticated: true,
      user: oauthUser,
      tokens,
      provider,
      error: null,
    });

    storeProvider(provider);
  }

  /**
   * Update state and notify listeners
   */
  private updateState(updates: Partial<OAuthState>): void {
    this.state = { ...this.state, ...updates };
    this.notifyListeners();
  }

  /**
   * Notify all state listeners
   */
  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.state));
  }

  /**
   * Clear authentication state
   */
  private clearState(): void {
    this.state = {
      isAuthenticated: false,
      user: null,
      tokens: null,
      provider: null,
      error: null,
    };
    this.clearPersistedState();
    this.notifyListeners();
  }

  /**
   * Load persisted provider from localStorage.
   * Note: User session is automatically loaded by oidc-client-ts UserManager.
   * We only restore the provider identifier here so subsequent calls know
   * which provider to initialise without requiring explicit configuration.
   */
  private loadPersistedState(): void {
    const provider = getStoredProvider();
    if (provider) {
      this.currentProvider = provider;
    }
  }

  /**
   * Clear persisted provider from localStorage.
   * Note: oidc-client-ts UserManager clears its own storage via removeUser().
   */
  private clearPersistedState(): void {
    clearStoredProvider();
  }
}

// Singleton instance
let oauthManagerInstance: OAuthManager | null = null;

/**
 * Get the singleton OAuth manager instance
 *
 * @returns OAuth manager instance
 */
export function getOAuthManager(): OAuthManager {
  if (!oauthManagerInstance) {
    oauthManagerInstance = new OAuthManager();
  }
  return oauthManagerInstance;
}
