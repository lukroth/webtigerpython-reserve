<template>
  <v-dialog v-model="open" width="auto" minWidth="400" maxWidth="800">
    <UserInputBug v-if="inputDialogType == 'bugreport'" />
    <UserInputMsg v-else-if="inputDialogType == 'None'" />
    <UserInputYesNo v-else-if="inputDialogType == 'bool'" />
    <UserInputCalliope v-else-if="inputDialogType == 'calliopeVersion'" />
    <UserInputText v-else />
  </v-dialog>
</template>

<script lang="ts">
import { storeToRefs } from "pinia";
import { computed, defineComponent } from "vue";
import UserInputBug from "./UserInputBug.vue";
import UserInputCalliope from "./UserInputCalliope.vue";
import UserInputMsg from "./UserInputMsg.vue";
import { userInputStore } from "./userInputStore";
import UserInputText from "./UserInputText.vue";
import UserInputYesNo from "./UserInputYesNo.vue";

export default defineComponent({
  components: {
    UserInputBug,
    UserInputMsg,
    UserInputYesNo,
    UserInputText,
    UserInputCalliope,
  },
  setup() {
    const { inputDialogType } = storeToRefs(userInputStore());

    // this is to handle the case when the dialog is closed by clicking outside of it
    const open = computed({
      get() {
        return userInputStore().inputDialogOpen;
      },
      set(value: boolean) {
        if (!value) {
          userInputStore().onInputCanceled();
        }
      },
    });
    return {
      open,
      inputDialogType,
    };
  },
});
</script>
