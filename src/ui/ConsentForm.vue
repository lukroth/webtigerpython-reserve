<template>
  <v-bottom-sheet
    inset
    v-if="window == window.top && !isPlaywrightTesting"
    v-model="isConsentFormOpen"
    class=""
  >
    <v-card>
      <v-card-item>
        <v-card-title>
          {{ $t("options-bar.consent-title") }}
        </v-card-title>
      </v-card-item>
      <v-card-text>
        {{ $t("options-bar.consent-tooltip") }}
      </v-card-text>
      <v-card-actions>
        <v-btn
          @click="
            () => {
              analyticsConsent = 'accepted';
            }
          "
          variant="flat"
          color="green"
          >{{ $t("UI-dialog.yes") }}</v-btn
        >
        <v-btn
          @click="
            () => {
              analyticsConsent = 'denied';
            }
          "
          variant="outlined"
          color="red"
          data-testid="consentDeny"
          >{{ $t("UI-dialog.no") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-bottom-sheet>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { storeToRefs } from "pinia";
import { computed, defineComponent } from "vue";

export default defineComponent({
  setup() {
    const { analyticsConsent } = storeToRefs(appStateStore());
    let isConsentFormOpen = computed(() => {
      return analyticsConsent.value === "unknown";
    });
    //@ts-ignore
    const isPlaywrightTesting = window["isPlaywright"];
    return { isConsentFormOpen, analyticsConsent, isPlaywrightTesting, window };
  },
});
</script>
