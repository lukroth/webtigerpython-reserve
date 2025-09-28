<template>
  <v-form ref="form">
    <v-card @keydown.enter="sendBugReport" id="textInputContainer">
      <UserInputTitle :text="$t('UI-dialog.bug-report-title')" />
      <v-card-text>
        <div style="margin-bottom: 1.5em">
          {{ $t("UI-dialog.bug-report-description") }}
        </div>
        <v-text-field
          data-testid="textInputField"
          v-model="InputTitleText"
          autofocus
          :label="$t('UI-dialog.bug-report-title-tag')"
          :rules="notEmpty"
        ></v-text-field>
        <v-textarea
          :label="$t('UI-dialog.bug-report-description-tag')"
          v-model="inputDialogText"
          :rules="notEmpty"
        >
        </v-textarea>
        <iframe :src="captchaUrl" ref="iframeRef"> </iframe>
        <v-text-field label="captcha" v-model="inputCaptcha" :rules="notEmpty">
        </v-text-field>
        <v-text-field
          :label="$t('UI-dialog.bug-report-email-tag')"
          v-model="inputEmail"
        >
        </v-text-field>
      </v-card-text>
      <v-card-actions class="justify-center">
        <v-btn
          color="green"
          @click="sendBugReport"
          id="text-input-confirm"
          variant="flat"
        >
          {{ $t("UI-dialog.confirm") }}
        </v-btn>
        <v-btn
          color="red"
          @click="
            () => {
              userInputStore().onInputCanceled();
            }
          "
          id="text-input-abort"
          variant="flat"
        >
          {{ $t("UI-dialog.abort") }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-form>
</template>

<script lang="ts">
import { i18n } from "@/localisation";
import { exportCodeConfigLink } from "@/utils";
import { storeToRefs } from "pinia";
import { defineComponent, ref, Ref } from "vue";
import { alertStore } from "../Alerts/alertStore";
import { consoleStore } from "../Console/consoleStore";
import { codeStore } from "../Editor/codeStore";
import { userInputStore } from "./userInputStore";
import UserInputTitle from "./UserInputTitle.vue";

export default defineComponent({
  setup() {
    const { inputDialogText } = storeToRefs(userInputStore());

    const InputTitleText = ref("");
    const inputCaptcha = ref("");
    const inputEmail = ref("");
    const iframeRef: Ref<any> = ref(null);

    const confirmed: Ref<boolean> = ref(false);

    const captchaUrl = ref(`${import.meta.env.VITE_CAPTCHA_URL}`);

    let onConfirm = function (value: string): void {
      confirmed.value = true;
      userInputStore().onInputConfirmed(value);
    };

    let sendBugReport = async function (): Promise<void> {
      if (!(await validate())) {
        return;
      }
      let title = InputTitleText.value;
      const { output } = storeToRefs(consoleStore());
      let description =
        "User Description\n" +
        inputDialogText.value +
        "\n\nCode:\n```python\n" +
        codeStore().code +
        "\n```" +
        "\n\nConsole Output:\n```console\n" +
        output.value +
        "\n```" +
        "\n\n" +
        "Link\n" +
        (await exportCodeConfigLink(true)) +
        "\n\n" +
        inputEmail.value;
      let captcha = inputCaptcha.value;
      iframeRef.value.contentWindow.postMessage(
        {
          title,
          description,
          captcha,
        },
        new URL(`${import.meta.env.VITE_CAPTCHA_URL}`).origin + "/*",
      );
      const listener = function (event: any) {
        if (
          event.data == "success" &&
          event.origin == new URL(`${import.meta.env.VITE_CAPTCHA_URL}`).origin
        ) {
          InputTitleText.value = "";
          inputCaptcha.value = "";
          inputEmail.value = "";
          window.removeEventListener("message", listener);
          confirmed.value = true;
          userInputStore().onInputConfirmed("true");
          alertStore().showAlert("success", "UI-dialog.bug-report-success");
        } else {
        }
      };
      window.addEventListener("message", listener, { once: true });
    };

    const form = ref();

    const notEmpty = [
      (value: any) => {
        if (value) return true;
        return i18n.global.t("UI-dialog.not-empty");
      },
    ];

    async function validate() {
      const { valid } = await form.value.validate();

      if (valid) {
        return true;
      } else {
        return false;
      }
    }

    return {
      inputDialogText,
      InputTitleText,
      inputEmail,
      inputCaptcha,
      sendBugReport,
      onConfirm,
      iframeRef,
      notEmpty,
      form,
      captchaUrl,
      userInputStore,
    };
  },
  components: {
    UserInputTitle,
  },
});
</script>

<style></style>
