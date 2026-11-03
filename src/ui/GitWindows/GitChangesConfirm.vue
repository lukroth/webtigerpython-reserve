<template>
  <v-dialog
    v-model="gitInfo.gitChangesDialogOpen"
    max-width="700px"
    @click:outside="gitInfo.cancelChanges()"
  >
    <v-card @keydown.enter="gitInfo.confirmChanges()">
      <v-card-title class="text-h5 d-flex align-center">
        <v-icon class="mr-2">mdi-source-commit</v-icon>
        {{ $t("git-window.confirm-title") }}
      </v-card-title>

      <v-card-text v-if="gitInfo.gitChangesData" class="pt-4 pb-0">
        <div class="mb-4">
          <strong v-if="gitInfo.gitChangesData.prompt">
            {{ gitInfo.gitChangesData.prompt }}
          </strong>
          <strong v-else>
            {{ $t("git-window.confirm-intro") }}
          </strong>
        </div>

        <div class="file-list-container">
          <v-list density="compact">
            <!-- New Files -->
            <div v-if="gitInfo.gitChangesData.newFiles.length > 0">
              <v-list-subheader class="text-success font-weight-bold">
                <v-icon size="small" class="mr-2">mdi-file-plus</v-icon>
                {{
                  $t("git-window.new-files-count", {
                    n: gitInfo.gitChangesData.newFiles.length,
                  })
                }}
              </v-list-subheader>
              <v-list-item
                v-for="file in gitInfo.gitChangesData.newFiles"
                :key="file"
                class="pl-8"
              >
                <v-list-item-title class="text-success">
                  <v-icon size="small" class="mr-2">mdi-plus-circle</v-icon>
                  {{ file }}
                </v-list-item-title>
              </v-list-item>
              <v-divider class="my-2"></v-divider>
            </div>

            <!-- Modified Files -->
            <div v-if="gitInfo.gitChangesData.modifiedFiles.length > 0">
              <v-list-subheader class="text-warning font-weight-bold">
                <v-icon size="small" class="mr-2">mdi-file-edit</v-icon>
                Modified Files ({{
                  gitInfo.gitChangesData.modifiedFiles.length
                }})
              </v-list-subheader>
              <v-list-item
                v-for="file in gitInfo.gitChangesData.modifiedFiles"
                :key="file"
                class="pl-8"
              >
                <v-list-item-title class="text-warning">
                  <v-icon size="small" class="mr-2">mdi-pencil-circle</v-icon>
                  {{ file }}
                </v-list-item-title>
              </v-list-item>
              <v-divider class="my-2"></v-divider>
            </div>

            <!-- Deleted Files -->
            <div v-if="gitInfo.gitChangesData.deletedFiles.length > 0">
              <v-list-subheader class="text-error font-weight-bold">
                <v-icon size="small" class="mr-2">mdi-file-remove</v-icon>
                {{
                  $t("git-window.deleted-files-count", {
                    n: gitInfo.gitChangesData.deletedFiles.length,
                  })
                }}
              </v-list-subheader>
              <v-list-item
                v-for="file in gitInfo.gitChangesData.deletedFiles"
                :key="file"
                class="pl-8"
              >
                <v-list-item-title class="text-error">
                  <v-icon size="small" class="mr-2">mdi-minus-circle</v-icon>
                  {{ file }}
                </v-list-item-title>
              </v-list-item>
            </div>
          </v-list>
        </div>

        <div class="mt-4 text-caption text-medium-emphasis">
          {{ $t("git-window.total-changes-label") }}
          {{ gitInfo.gitChangesData.totalChanges }}
        </div>

        <!-- Commit Message Input -->
        <div class="mt-6 mb-4">
          <v-text-field
            v-model="gitInfo.commitMessage"
            :label="$t('git-window.commit-message')"
            density="comfortable"
            hide-details
            variant="outlined"
          ></v-text-field>
        </div>
      </v-card-text>

      <v-card-actions class="justify-center">
        <v-btn
          color="success"
          @click="gitInfo.confirmChanges()"
          variant="flat"
          id="git-confirm-yes"
        >
          {{ $t("git-window.confirm-yes") }}
        </v-btn>
        <v-btn
          color="error"
          @click="gitInfo.cancelChanges()"
          variant="flat"
          id="git-confirm-no"
        >
          {{ $t("git-window.confirm-no") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
/**
 * GitChangesConfirm.vue
 *
 * Modal dialog shown before a git commit & push.
 * Lists new, modified, and deleted files so the user can review the diff summary,
 * optionally enter a commit message, and confirm or cancel the operation.
 *
 * State and callbacks are managed by gitInfoStore via showChangesConfirm(),
 * confirmChanges(), and cancelChanges().
 */
import { gitInfoStore as useGitInfoStore } from "./gitInfoStore";

const gitInfo = useGitInfoStore();
</script>

<style scoped>
.v-list-item {
  min-height: 32px;
}

.file-list-container {
  max-height: 400px;
  overflow-y: auto;
  overflow-x: hidden;
}
</style>
