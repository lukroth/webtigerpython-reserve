<template>
  <v-expansion-panel
    :title="$t('options-bar.developer-settings')"
    value="dev_panel"
  >
    <v-expansion-panel-text>
      <v-list class="pl-0">
        <v-list-item
          prepend-icon="mdi-alert-circle-outline"
          @click.stop="
            () => {
              showFullTraceback = !showFullTraceback;
            }
          "
        >
          {{ $t("options-bar.full-traceback") }}
          <template #append>
            <v-switch
              v-model="showFullTraceback"
              density="comfortable"
              style="position: absolute; top: 0%; bottom: 0%; right: 8%"
              :color="'rgb(var(--v-theme-success)'"
            />
          </template>
        </v-list-item>
        <v-list-item
          @click.stop="copyConfigUrl"
          prepend-icon="mdi-application-export"
        >
          {{ $t("options-bar.export-config") }}
        </v-list-item>
      </v-list>
    </v-expansion-panel-text>
  </v-expansion-panel>
</template>

<script lang="ts">
import { appStateStore } from "@/appStateStore";
import { createFileSystemShareLink } from "@/fileSystemLinkSharing";
import { copyLinkToClipboard } from "@/utils";
import { storeToRefs } from "pinia";
import { defineComponent } from "vue";
import { alertStore } from "../Alerts/alertStore";

export default defineComponent({
  setup() {
    const { showFullTraceback } = storeToRefs(appStateStore());
    async function copyConfigUrl() {
      const linkPromise = createFileSystemShareLink();
      await copyLinkToClipboard(linkPromise);
      const link = await linkPromise;
      alertStore().showAlert("success", "top-bar.share-code-success");
      if (link.length > 8192) {
        alertStore().showAlert("warning", "top-bar.share-code-warning");
      }
    }
    return {
      showFullTraceback,
      copyConfigUrl,
    };
  },
});
</script>
