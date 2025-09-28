<template>
  <v-form ref="form" @keydown.enter.prevent>
    <v-card @keydown.enter="onConfirm(inputDialogText)" id="textInputContainer">
      <UserInputTitle />
      <v-card-text v-text="$t(inputDialogPrompt)"> </v-card-text>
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
import { pyodideStore } from "@/pyodide/pyodideStore";
import { storeToRefs } from "pinia";
import { defineComponent, ref, Ref, watch } from "vue";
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
      confirmed.value = true;
      userInputStore().onInputConfirmed(value || inputPlaceholderText.value);
    };

    let open = ref(false);
    if (inputDialogType.value === "None") {
      open.value = true;
    }

    watch(inputDialogType, (newVal, oldVal) => {
      open.value = newVal === "None";
    });

    watch(open, async (newVal, oldVal) => {
      if (!newVal && !confirmed.value) {
        userInputStore().onInputCanceled();
        pyodideStore().abortPyodide();
      }
      confirmed.value = false;
    });
    return {
      open,
      inputDialogText,
      inputDialogPrompt,
      inputPlaceholderText,
      onConfirm,
    };
  },
  components: {
    UserInputTitle,
  },
});
</script>
