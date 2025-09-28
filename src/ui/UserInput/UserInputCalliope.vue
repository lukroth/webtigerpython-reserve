<template>
  <v-form ref="form" @keydown.enter.prevent>
    <v-card @keydown.enter="onConfirm(inputDialogText)" id="textInputContainer">
      <UserInputTitle />
      <v-card-text>
        <p class="text-center text-h6">
          {{ $t(inputDialogPrompt) }}
        </p>
        <v-container>
          <v-row>
            <v-col cols="6">
              <v-btn
                class="pa-5 h-auto"
                @click="onConfirm('Calliope mini 1/2')"
              >
                <template v-slot:default>
                  <v-sheet class="pa-5">
                    <img
                      width="100%"
                      src="/assets/img/calliope_mini_pinout_de_21.svg"
                    />
                    <p class="text-center text-h6">Calliope Mini 1 / 2</p>
                  </v-sheet>
                </template>
              </v-btn>
            </v-col>
            <v-col cols="6">
              <v-btn class="pa-5 h-auto" @click="onConfirm('Calliope mini 3')">
                <template v-slot:default>
                  <v-sheet class="pa-5">
                    <img
                      width="100%"
                      src="/assets/img/calliope-mini-v3-front.svg"
                    />
                    <p class="text-center text-h6">Calliope Mini 3</p>
                  </v-sheet>
                </template>
              </v-btn>
            </v-col>
          </v-row>
        </v-container>
      </v-card-text>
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
