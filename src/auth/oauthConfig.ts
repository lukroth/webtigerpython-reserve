/**
 * OAuth 2.0 Configuration
 *
 * Purpose
 * -------
 * Centralized configuration for OAuth 2.0 authentication with various providers.
 * Currently supports Microsoft Identity Platform (Azure AD).
 * Designed to be easily extensible for additional providers.
 */

import {
  UserManager,
  UserManagerSettings,
  WebStorageStateStore,
} from "oidc-client-ts";

/**
 * Default redirect URIs for OAuth callbacks
 */
const DEFAULT_REDIRECT_URI = `${window.location.origin}/oauth/callback`;
const DEFAULT_SILENT_REDIRECT_URI = `${window.location.origin}/oauth/silent-renew.html`;
const DEFAULT_POST_LOGOUT_REDIRECT_URI = window.location.origin;

/**
 * Microsoft Identity Platform provider configuration
 */
export interface MicrosoftOAuthConfig {
  clientId: string;
  tenant: string;
  scopes?: string[];
}

/**
 * Creates a UserManager instance for Microsoft Identity Platform
 *
 * @param config - Microsoft OAuth configuration
 * @param redirectUri - Optional custom redirect URI
 * @returns Configured UserManager instance
 */
export function createMicrosoftOAuthManager(
  config: MicrosoftOAuthConfig,
  redirectUri?: string,
): UserManager {
  const { clientId, tenant, scopes } = config;
  const baseAuthority = `https://login.microsoftonline.com/${tenant}`;

  const defaultScopes = [
    "openid",
    "profile",
    "email",
    "offline_access",
    "Files.ReadWrite.AppFolder",
  ];

  const settings: UserManagerSettings = {
    authority: baseAuthority,
    client_id: clientId,
    redirect_uri: redirectUri || DEFAULT_REDIRECT_URI,
    response_type: "code",
    response_mode: "fragment", // Avoids proxy stripping of query parameters
    scope: (scopes || defaultScopes).join(" "),
    automaticSilentRenew: true,
    loadUserInfo: true,
    silent_redirect_uri: DEFAULT_SILENT_REDIRECT_URI,
    post_logout_redirect_uri: DEFAULT_POST_LOGOUT_REDIRECT_URI,

    // Enable persistent storage across sessions
    userStore: new WebStorageStateStore({ store: window.localStorage }),
    // Persist in-flight PKCE state across redirects (survives sessionStorage clears)
    stateStore: new WebStorageStateStore({ store: window.localStorage }),

    // Microsoft OIDC discovery - use v2.0 endpoints
    metadata: {
      issuer: `${baseAuthority}/v2.0`,
      authorization_endpoint: `${baseAuthority}/oauth2/v2.0/authorize`,
      token_endpoint: `${baseAuthority}/oauth2/v2.0/token`,
      userinfo_endpoint: "https://graph.microsoft.com/oidc/userinfo",
      end_session_endpoint: `${baseAuthority}/oauth2/v2.0/logout`,
    },
  };

  return new UserManager(settings);
}

/**
 * Factory function to create OAuth manager for supported providers
 *
 * @param provider - Provider type (currently only 'microsoft')
 * @param config - Provider-specific configuration
 * @returns Configured UserManager instance
 */
export function createOAuthManager(
  provider: "microsoft",
  config: MicrosoftOAuthConfig,
): UserManager {
  switch (provider) {
    case "microsoft":
      return createMicrosoftOAuthManager(config);
    default:
      throw new Error(`Unsupported OAuth provider: ${provider}`);
  }
}
