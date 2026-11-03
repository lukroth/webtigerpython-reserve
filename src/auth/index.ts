/**
 * OAuth 2.0 Authentication Module
 *
 * Provides OAuth 2.0 authentication for supported providers.
 * Currently supports Microsoft Identity Platform with extensibility for additional providers.
 */

// Types
export type {
  OAuthProvider,
  OAuthState,
  OAuthTokens,
  OAuthUser,
} from "./oauthTypes";

// Configuration
export { createMicrosoftOAuthManager, createOAuthManager } from "./oauthConfig";
export type { MicrosoftOAuthConfig } from "./oauthConfig";

// Manager
export { getOAuthManager, OAuthManager } from "./oauthManager";

// Pinia Store
export { useOAuthStore } from "./oauthStore";

// Environment Configuration
export {
  getOAuthConfig,
  hasAnyOAuthProvider,
  hasOAuthProvider,
} from "./oauthEnvConfig";
export type {
  MicrosoftConfig,
  OAuthEnvironmentConfig,
  ProviderConfig,
} from "./oauthEnvConfig";

// Utilities
export {
  clearStoredProvider,
  getAndClearReturnUrl,
  getOAuthCallbackUrl,
  getStoredProvider,
  storeProvider,
  storeReturnUrl,
} from "./oauthUtils";

// Components
export { default as OAuthCallback } from "./components/OAuthCallback.vue";
