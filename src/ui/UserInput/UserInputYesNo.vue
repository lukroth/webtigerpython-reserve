<template>
  <v-form ref="form" @keydown.enter.prevent>
    <v-card @keydown.enter="onConfirm(inputDialogText)" id="textInputContainer">
      <UserInputTitle />
      <v-card-text v-text="$t(inputDialogPrompt)"> </v-card-text>
      <v-card-actions class="justify-center">
        <v-btn
          primary
          color="green"
          @click="onConfirm('True')"
          id="text-input-accept"
          variant="flat"
          >{{ $t("UI-dialog.yes") }}
        </v-btn>
        <v-btn
          color="red"
          @click="onConfirm('False')"
          id="text-input-deny"
          variant="flat"
          >{{ $t("UI-dialog.no") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-form>
</template>
<script lang="ts">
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
      inputDialogOpen,
    } = storeToRefs(userInputStore());

    const confirmed: Ref<boolean> = ref(false);

    let onConfirm = function (value: string): void {
      confirmed.value = true;
      userInputStore().onInputConfirmed(value || inputPlaceholderText.value);
    };

    const form = ref();

    let open = ref(false);
    if (inputDialogType.value === "bool") {
      open.value = true;
    }

    return {
      open,
      inputDialogText,
      inputDialogPrompt,
      inputDialogOpen,
      onConfirm,
      form,
    };
  },
  components: {
    UserInputTitle,
  },
});
</script>
./userInputStore
