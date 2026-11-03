/**
 * OAuth 2.0 and OIDC Type Definitions
 *
 * Purpose
 * -------
 * Type definitions for OAuth 2.0 authentication using oidc-client-ts.
 * Provider-agnostic types that can be used with any OAuth 2.0 provider.
 */

import { User } from "oidc-client-ts";

/**
 * Supported OAuth providers
 */
export type OAuthProvider = "microsoft";

export interface OAuthTokens {
  access_token: string;
  token_type: string;
  expires_at?: number; // Unix timestamp
  refresh_token?: string;
  id_token?: string;
  scope?: string;
}

export interface OAuthUser extends User {
  provider?: OAuthProvider;
}

export interface OAuthState {
  isAuthenticated: boolean;
  user: OAuthUser | null;
  tokens: OAuthTokens | null;
  provider: OAuthProvider | null;
  error: string | null;
}
