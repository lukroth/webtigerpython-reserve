<template>
  <v-form ref="form" @keydown.enter.prevent>
    <v-card @keydown.enter="onConfirm(inputDialogText)" id="textInputContainer">
      <UserInputTitle />
      <v-card-text style="text-align: center">
        <div
          style="margin-bottom: 1.5em"
          v-html="$t(inputDialogPrompt).replace(/\n/g, '<br>')"
        ></div>
        <v-text-field
          data-testid="textInputField"
          v-model="inputDialogText"
          autofocus
          :placeholder="inputPlaceholderText"
          :label="''"
          :rules="rules"
        ></v-text-field>
      </v-card-text>
      <v-card-actions class="justify-center">
        <div>
          <v-btn
            color="green"
            @click="onConfirm(inputDialogText)"
            id="text-input-confirm"
            variant="flat"
            >{{ $t("UI-dialog.confirm") }}
          </v-btn>
        </div>
      </v-card-actions>
    </v-card>
  </v-form>
</template>
<script lang="ts">
import { i18n } from "@/localisation";
import { validateFileName } from "@/ui/FileSystem/utils/fileSystemUtils";
import { storeToRefs } from "pinia";
import { defineComponent, ref, Ref } from "vue";
import { userInputStore } from "./userInputStore";
import UserInputTitle from "./UserInputTitle.vue";
export default defineComponent({
  setup() {
    const {
      inputDialogPrompt,
      inputDialogText,
      inputPlaceholderText,
      inputDialogType,
    } = storeToRefs(userInputStore());

    const confirmed: Ref<boolean> = ref(false);

    let onConfirm = function (value: string): void {
      // Check if the value meets the validation rules
      let isValid = rules[0](value);
      if (typeof isValid === "boolean") {
        confirmed.value = true;
        userInputStore().onInputConfirmed(value || inputPlaceholderText.value);
      }
    };

    let open = ref(false);
    if (
      inputDialogType.value === "string" ||
      inputDialogType.value === "filename" ||
      inputDialogType.value === "foldername" ||
      inputDialogType.value === "int" ||
      inputDialogType.value === "float"
    ) {
      open.value = true;
    }

    const rules = [
      (value: any): boolean | string => {
        if (inputDialogType.value === "int") {
          if (!/\D/.test(value)) return true;
          return i18n.global.t("UI-dialog.input-int");
        }
        if (inputDialogType.value === "float") {
          if (/^\d+(\.\d+)?$/.test(value)) return true;
          return i18n.global.t("UI-dialog.input-float");
        }
        if (
          inputDialogType.value === "filename" ||
          inputDialogType.value === "foldername"
        ) {
          // Empty is allowed: onConfirm falls back to the placeholder.
          if (!value) return true;
          const { isValid, error } = validateFileName(
            value,
            inputDialogType.value === "foldername" ? "folder" : "file",
          );
          return isValid ? true : i18n.global.t(error!);
        }
        return true;
      },
    ];

    return {
      open,
      inputDialogText,
      inputDialogPrompt,
      inputPlaceholderText,
      onConfirm,
      rules,
    };
  },
  components: {
    UserInputTitle,
  },
});
</script>
