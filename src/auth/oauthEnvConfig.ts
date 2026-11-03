/**
 * OAuth Environment Configuration
 *
 * Purpose
 * -------
 * Environment-specific OAuth configuration for all supported providers.
 * Configuration is loaded from environment variables.
 *
 * SECURITY NOTE
 * -------------
 * Client IDs are NOT secret and can be safely committed to version control.
 * OAuth 2.0 with PKCE works without client secrets in browser applications.
 */

import { OAuthProvider } from "./oauthTypes";

export interface ProviderConfig {
  clientId: string;
  enabled: boolean;
}

export interface MicrosoftConfig extends ProviderConfig {
  tenant: string;
}

export interface OAuthEnvironmentConfig {
  microsoft: MicrosoftConfig;
}

/**
 * Get OAuth configuration for current environment
 */
export function getOAuthConfig(): OAuthEnvironmentConfig {
  return {
    microsoft: {
      clientId: import.meta.env.VITE_MICROSOFT_CLIENT_ID || "",
      tenant: import.meta.env.VITE_MICROSOFT_TENANT || "common",
      enabled: !!import.meta.env.VITE_MICROSOFT_CLIENT_ID,
    },
  };
}

/**
 * Check if a specific provider is configured
 */
export function hasOAuthProvider(provider: OAuthProvider): boolean {
  const config = getOAuthConfig();
  return config[provider]?.enabled ?? false;
}

/**
 * Check if any OAuth provider is configured
 */
export function hasAnyOAuthProvider(): boolean {
  const config = getOAuthConfig();
  return Object.values(config).some((c) => c.enabled);
}
