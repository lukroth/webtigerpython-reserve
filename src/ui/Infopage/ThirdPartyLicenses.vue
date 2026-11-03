<template>
  <v-dialog v-model="open" max-width="800" location="bottom" scrollable>
    <v-card>
      <v-card-title class="bg-primary">{{
        $t("info-page.libraries.licenses-dialog-title")
      }}</v-card-title>
      <v-card-text>
        <v-text-field
          v-model="search"
          density="compact"
          variant="outlined"
          :label="$t('info-page.libraries.filter')"
          clearable
          class="mt-2"
        ></v-text-field>
        <div v-if="loading">{{ $t("info-page.libraries.loading") }}</div>
        <v-expansion-panels v-else variant="accordion">
          <v-expansion-panel v-for="entry in filteredEntries" :key="entry.name">
            <v-expansion-panel-title>
              {{ entry.name }}@{{ entry.version }}
              <v-chip class="ml-2" size="small" density="compact">{{
                entry.license
              }}</v-chip>
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <a
                v-if="entry.repository"
                :href="entry.repository"
                target="_blank"
                rel="noopener noreferrer"
                >{{ entry.repository }}</a
              >
              <pre v-if="entry.licenseText" class="license-text">{{
                entry.licenseText
              }}</pre>
              <span v-else>{{
                $t("info-page.libraries.no-license-file")
              }}</span>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </v-card-text>
      <v-card-actions class="justify-center">
        <v-btn color="blue" variant="flat" @click="open = false">{{
          $t("info-page.close")
        }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import { defineComponent, ref, watch } from "vue";
import YAML from "yaml";

interface LicenseEntry {
  name: string;
  version: string;
  license: string;
  repository: string | null;
  licenseText: string | null;
}

export default defineComponent({
  props: {
    modelValue: { type: Boolean, required: true },
  },
  emits: ["update:modelValue"],
  setup(props, { emit }) {
    const open = ref(props.modelValue);
    const entries = ref<LicenseEntry[]>([]);
    const loading = ref(true);
    const search = ref("");

    watch(
      () => props.modelValue,
      (value) => (open.value = value),
    );
    watch(open, (value) => emit("update:modelValue", value));

    watch(
      open,
      async (value) => {
        if (value && entries.value.length === 0) {
          const data = await import("./thirdPartyLicenses.yaml?raw");
          entries.value = YAML.parse(data.default) as LicenseEntry[];
          loading.value = false;
        }
      },
      { immediate: true },
    );

    const filteredEntries = ref<LicenseEntry[]>([]);
    watch(
      [entries, search],
      () => {
        const term = search.value?.toLowerCase() ?? "";
        filteredEntries.value = entries.value.filter((entry) =>
          entry.name.toLowerCase().includes(term),
        );
      },
      { immediate: true },
    );

    return { open, loading, search, filteredEntries };
  },
});
</script>

<style scoped>
.license-text {
  white-space: pre-wrap;
  font-size: 0.75rem;
  max-height: 300px;
  overflow-y: auto;
}
</style>
