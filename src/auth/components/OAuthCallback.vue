<!--
  OAuth Callback Handler Component
  
  Purpose
  -------
  Handles the OAuth redirect callback after user authorization.
  Should be mounted at your OAuth callback route (e.g., /oauth/callback).
  
  Usage
  -----
  Add this component to your router:
  
  {
    path: '/oauth/callback',
    name: 'OAuthCallback',
    component: OAuthCallback
  }
-->

<template>
  <v-container
    class="oauth-callback d-flex align-center justify-center"
    fill-height
  >
    <v-card class="pa-6 text-center" width="500">
      <v-progress-circular
        v-if="isProcessing"
        indeterminate
        color="primary"
        size="64"
        class="mb-4"
      />

      <v-icon v-else-if="success" color="success" size="64" class="mb-4">
        mdi-check-circle
      </v-icon>

      <v-icon v-else color="error" size="64" class="mb-4">
        mdi-alert-circle
      </v-icon>

      <v-card-title class="text-h5 mb-2">
        {{ title }}
      </v-card-title>

      <v-card-text>
        <p v-if="isProcessing" class="text-body-1">
          {{ $t("oauth.completing") }}
        </p>

        <p v-else-if="success" class="text-body-1">
          {{ $t("oauth.success") }}
        </p>

        <p v-else class="text-body-1 mb-4">{{ errorMessage }}</p>

        <v-alert v-if="!isProcessing && !success" type="error" variant="tonal">
          {{ errorDetails }}
        </v-alert>
      </v-card-text>

      <v-card-actions v-if="!isProcessing" class="justify-center">
        <v-btn
          v-if="!success"
          color="primary"
          variant="elevated"
          @click="redirectToApp"
        >
          {{ $t("oauth.return") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { getOAuthConfig } from "../oauthEnvConfig";
import { useOAuthStore } from "../oauthStore";
import { getAndClearReturnUrl, getStoredProvider } from "../oauthUtils";

const oauthStore = useOAuthStore();

const isProcessing = ref(true);
const success = ref(false);
const errorMessage = ref<string>("");
const errorDetails = ref<string>("");

const title = computed(() => {
  if (isProcessing.value) {
    return "Processing...";
  } else if (success.value) {
    return "Authentication Successful";
  } else {
    return "Authentication Failed";
  }
});

onMounted(async () => {
  await handleCallback();
});

async function handleCallback() {
  try {
    isProcessing.value = true;

    // Wait for OAuth to be initialized
    const config = getOAuthConfig();
    const maxRetries = 10;
    let retries = 0;

    while (retries < maxRetries) {
      const storedProvider = getStoredProvider();

      if (storedProvider === "microsoft" && config.microsoft?.enabled) {
        try {
          await oauthStore.initialize(
            config.microsoft.clientId,
            config.microsoft.tenant,
          );
          break;
        } catch (initError) {
          // Already initialized, continue
          break;
        }
      }

      retries++;
      if (retries < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    // Handle the OAuth callback
    const user = await oauthStore.handleCallback();

    if (user && oauthStore.isAuthenticated) {
      success.value = true;

      // Auto-redirect after 2 seconds
      setTimeout(() => {
        redirectToApp();
      }, 2000);
    } else {
      throw new Error("Authentication failed: No user returned");
    }
  } catch (err) {
    success.value = false;
    const error = err as Error;
    errorMessage.value = "Unable to complete authentication.";
    errorDetails.value = error.message || "An unknown error occurred.";

    console.error("OAuth callback error:", err);
  } finally {
    isProcessing.value = false;
  }
}

function redirectToApp() {
  // Force a full page reload to ensure app state is properly initialized
  window.location.href = getAndClearReturnUrl();
}
</script>

<style scoped>
.oauth-callback {
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.v-card {
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
}
</style>
