import { defineStore } from "pinia";
import { Ref, ref } from "vue";

export type InputDialogRetType =
  | "string"
  | "filename"
  | "foldername"
  | "int"
  | "float"
  | "bool"
  | "bugreport"
  | "calliopeVersion"
  | "None";

/**
 * Store containing functionality to open dialog and ask the user for input
 */
export const userInputStore = defineStore("userInputStore", () => {
  const inputDialogOpen = ref(false);
  const inputDialogPrompt = ref("");
  const inputDialogText = ref("");
  const inputPlaceholderText = ref("");
  const inputDialogType: Ref<InputDialogRetType | null> = ref(null);
  // Pre-formatted, already-localised detail lines shown under the prompt (the
  // prompt itself is a translation key, so it can't carry a generated list
  // such as the files a device switch would move or delete).
  const inputDialogDetails: Ref<string[]> = ref([]);

  let inputDialogSuccessCallback: ((value: string) => void) | undefined;
  let inputDialogFailureCallback: ((reason?: any) => void) | undefined;

  /**
   * this function can be used to create a text input dialog.
   * it will return a promise that is fulfilled when the input is
   * confirmed and rejected when the user aborts the text input
   * @param prompt prompt shown to the user on top of the input field
   * @param placeholder default is ""
   * @param rettype type of the input, can be "string", "filename", "foldername", "int", "float", "bool", "bugreport", "calliopeVersion" or "None". Default is "string"
   * @param usePlaceholderAsDefault if true, the placeholder will be used as default text. Default is false
   */
  function textInput(
    prompt: string,
    placeholder: string = "",
    rettype: InputDialogRetType = "string",
    usePlaceholderAsDefault = false,
    details: string[] = [],
  ): Promise<string> {
    inputDialogText.value = "";
    inputDialogDetails.value = details;
    if (usePlaceholderAsDefault) {
      inputDialogText.value = placeholder;
    } else {
      inputPlaceholderText.value = placeholder;
    }
    return new Promise((resolve, reject) => {
      if (inputDialogOpen.value) {
        throw new Error("can only show one input dialog at a time");
      }
      inputDialogOpen.value = true;
      inputDialogSuccessCallback = resolve;
      inputDialogFailureCallback = reject;
      inputDialogPrompt.value = prompt;
      inputDialogType.value = rettype;
    });
  }

  function closeDialog() {
    inputDialogOpen.value = false;
    inputDialogDetails.value = [];
    inputDialogSuccessCallback = undefined;
    inputDialogFailureCallback = undefined;
  }

  function onInputConfirmed(value: string) {
    inputDialogSuccessCallback!(value);
    closeDialog();
  }

  function onInputCanceled() {
    inputDialogFailureCallback!("input canceled");
    closeDialog();
  }

  return {
    textInput,
    inputDialogOpen,
    inputDialogText,
    inputPlaceholderText,
    onInputConfirmed,
    onInputCanceled,
    inputDialogPrompt,
    inputDialogType,
    inputDialogDetails,
  };
});
