# OAuth 2.0 Authentication Module

OAuth 2.0 PKCE authentication for browser-based flows. Currently supports Microsoft Identity Platform (Azure AD) for OneDrive integration, designed to be easily extended to additional providers.

## Architecture

```
User clicks "Sign in"
    ? Pinia Store (oauthStore.ts)
    ? OAuthManager (oauthManager.ts)
    ? Provider config (oauthConfig.ts)  ?  OAuth provider (e.g. Microsoft)
    ? Redirect back to /oauth/callback
    ? OAuthCallback.vue exchanges code for tokens
    ? Tokens stored in localStorage via oidc-client-ts
```

### Module Structure

| File                           | Purpose                                         |
| ------------------------------ | ----------------------------------------------- |
| `oauthConfig.ts`               | Provider-specific `UserManager` creation        |
| `oauthManager.ts`              | Auth lifecycle: login, logout, token management |
| `oauthStore.ts`                | Pinia store. reactive state for Vue components  |
| `oauthTypes.ts`                | Shared TypeScript types                         |
| `oauthEnvConfig.ts`            | Reads `VITE_*` env vars, provider detection     |
| `oauthUtils.ts`                | Storage helpers (return URL, provider key)      |
| `components/OAuthCallback.vue` | Handles redirect callback at `/oauth/callback`  |

## Setup

### 1. Azure AD App Registration

1. [Azure Portal](https://portal.azure.com) ? **Azure Active Directory** ? **App registrations** ? **New registration**
2. Set **Supported account types** (determines the `tenant` value):
   - Personal + organizational accounts ? `common` _(recommended)_
   - Personal only ? `consumers`
   - Single tenant ? your tenant ID
3. Add the **Redirect URIs** ? Platform: **Single-page application (SPA)**, not
   "Web". The browser redeems the authorization code itself (auth code flow with
   PKCE); a "Web"-typed entry fails redemption with `AADSTS9002326`. Register
   both URIs, per origin - the dev server runs on port 8000 (see
   `vite.config.ts`), and Entra accepts no wildcards:
   - `http://localhost:8000/oauth/callback` and
     `http://localhost:8000/oauth/silent-renew.html` (dev)
   - `https://yourdomain.com/oauth/callback` and
     `https://yourdomain.com/oauth/silent-renew.html` (prod)
4. Under **API permissions**, add the delegated scopes `openid`, `profile`,
   `email`, `offline_access` and `Files.ReadWrite.AppFolder`.
   `Files.ReadWrite.AppFolder` confines the app to its own folder on the user's
   OneDrive - it cannot see or modify anything else. Do not use
   `Files.ReadWrite.All`: that grants read/write over the entire drive, and the
   client addresses files under `/me/drive/special/approot`. `User.Read` is not
   needed - nothing calls Graph `/me`, and the name and email shown in the
   OneDrive panel come from the ID token via `profile`/`email`.
5. Note the **Application (client) ID**

### 2. Environment Variables

```bash
# .env
VITE_MICROSOFT_CLIENT_ID=your-client-id-here
VITE_MICROSOFT_TENANT=common   # common | consumers | organizations | {tenant-id}
```

Types are declared in `src/vite-env.d.ts`.

### 3. Router

`OAuthCallback` must be registered at `/oauth/callback` (see `TutorialRouter.ts`):

```typescript
import OAuthCallback from "@/auth/components/OAuthCallback.vue";

{ path: "/oauth/callback", name: "OAuthCallback", component: OAuthCallback }
```

## Usage

### Initialization (`main.ts`)

```typescript
import { getOAuthConfig } from "@/auth/oauthEnvConfig";
import { useOAuthStore } from "@/auth/oauthStore";
import { getStoredProvider } from "@/auth/oauthUtils";

const oauthStore = useOAuthStore();
const config = getOAuthConfig();

if (config.microsoft.enabled || getStoredProvider() === "microsoft") {
  await oauthStore.initialize(
    config.microsoft.clientId,
    config.microsoft.tenant,
  );
}
```

### Vue Components

```vue
<script setup lang="ts">
import { useOAuthStore } from "@/auth/oauthStore";
const oauthStore = useOAuthStore();
</script>

<template>
  <button v-if="!oauthStore.isAuthenticated" @click="oauthStore.login()">
    Sign in with Microsoft
  </button>
  <div v-else>
    <p>Welcome, {{ oauthStore.user?.profile?.name }}</p>
    <button @click="oauthStore.logout()">Logout</button>
  </div>
</template>
```

### Access Token for API Calls

```typescript
import { useOAuthStore } from "@/auth/oauthStore";

const { accessToken } = useOAuthStore();
const response = await fetch("https://graph.microsoft.com/v1.0/me", {
  headers: { Authorization: `Bearer ${accessToken}` },
});
```

## API Reference

### Pinia Store (`useOAuthStore`)

| Member                          | Type                          | Description                                             |
| ------------------------------- | ----------------------------- | ------------------------------------------------------- |
| `isAuthenticated`               | `Ref<boolean>`                | Whether a valid session exists                          |
| `user`                          | `Ref<OAuthUser \| null>`      | Current user (includes `profile`, `access_token`, etc.) |
| `tokens`                        | `Ref<OAuthTokens \| null>`    | Raw token data                                          |
| `provider`                      | `Ref<OAuthProvider \| null>`  | Active provider                                         |
| `error`                         | `Ref<string \| null>`         | Last error message                                      |
| `isLoading`                     | `Ref<boolean>`                | Async operation in progress                             |
| `accessToken`                   | `ComputedRef<string \| null>` | Shortcut for `tokens.access_token`                      |
| `isTokenValid`                  | `ComputedRef<boolean>`        | True if token expires > 60 s from now                   |
| `initialize(clientId, tenant?)` | action                        | Set up Microsoft provider, restore session              |
| `login(state?)`                 | action                        | Redirect to provider login                              |
| `handleCallback()`              | action                        | Complete callback after redirect                        |
| `renewToken()`                  | action                        | Silent token renewal (iframe)                           |
| `logout()`                      | action                        | Clear state + redirect to provider logout               |
| `removeUser()`                  | action                        | Clear session locally without redirect                  |
| `clearError()`                  | action                        | Reset `error` to null                                   |

### OAuthManager (lower-level)

Use `getOAuthManager()` to get the singleton. Prefer the Pinia store in Vue components; use the manager directly for non-reactive contexts (e.g. workers, raw `fetch` wrappers).

## Adding New Providers

### 1. `oauthTypes.ts` � extend the union

```typescript
export type OAuthProvider = "microsoft" | "google";
```

### 2. `oauthConfig.ts` � add factory + update `createOAuthManager`

```typescript
export interface GoogleOAuthConfig { clientId: string; scopes?: string[] }

export function createGoogleOAuthManager(config: GoogleOAuthConfig): UserManager {
  return new UserManager({
    authority: "https://accounts.google.com",
    client_id: config.clientId,
    redirect_uri: DEFAULT_REDIRECT_URI,
    response_type: "code",
    scope: (config.scopes || ["openid", "profile", "email"]).join(" "),
  });
}

// In createOAuthManager switch:
case "google": return createGoogleOAuthManager(config as GoogleOAuthConfig);
```

### 3. `oauthEnvConfig.ts` � add config shape + env reading

```typescript
export interface GoogleConfig extends ProviderConfig {}

export interface OAuthEnvironmentConfig {
  microsoft: MicrosoftConfig;
  google: GoogleConfig;
}

// In getOAuthConfig():
google: { clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || "", enabled: !!import.meta.env.VITE_GOOGLE_CLIENT_ID }
```

### 4. `src/vite-env.d.ts` � add env var types

```typescript
readonly VITE_GOOGLE_CLIENT_ID?: string;
```

### 5. `oauthManager.ts` � add convenience method (optional)

```typescript
async initializeGoogle(clientId: string): Promise<void> {
  return this.initializeProvider("google", { clientId });
}
```

## Security

- **PKCE** (Proof Key for Code Exchange) � no client secret required for SPAs
- Tokens stored in **localStorage** (persisted across tabs) via `oidc-client-ts`
- **Automatic silent renewal** via hidden iframe (`automaticSilentRenew: true`)
- 60-second expiry buffer to avoid using near-expired tokens
- Never commit `.env` files; client IDs alone are not secret but should not be in public repos

## Troubleshooting

| Symptom                            | Likely cause                       | Fix                                              |
| ---------------------------------- | ---------------------------------- | ------------------------------------------------ |
| Sign-in button disabled            | `VITE_MICROSOFT_CLIENT_ID` not set | Add it to `.env`                                 |
| "Invalid client" error             | Redirect URI mismatch              | Ensure Azure AD SPA redirect URI matches exactly |
| Token not refreshing               | Missing `offline_access` scope     | Add it in Azure AD API permissions               |
| "Tenant does not have SPO license" | Tenant-specific endpoint           | Switch to `VITE_MICROSOFT_TENANT=common`         |

## Resources

- [Microsoft Identity Platform](https://docs.microsoft.com/en-us/azure/active-directory/develop/)
- [Microsoft Graph API](https://docs.microsoft.com/en-us/graph/overview)
- [oidc-client-ts](https://github.com/authts/oidc-client-ts)
- [OAuth 2.0 PKCE](https://oauth.net/2/pkce/)
