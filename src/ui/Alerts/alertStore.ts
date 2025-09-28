import { defineStore } from "pinia";
import { ref, Ref } from "vue";

export interface AlertItem {
  type: "error" | "success" | "warning" | "info" | undefined;
  text: string;
  extras: Record<string, string>;
  id: number;
}

export interface loadAlertItem extends AlertItem {
  percentage: Ref<number>;
}

/**
 * Store that contains alerts to give the User Feedback on the state of the application
 */
export const alertStore = defineStore("alertStore", () => {
  const alertList: Ref<Array<AlertItem | loadAlertItem>> = ref([]);

  /**
   *
   * @param type Type of the error message. Color and Icon of the error will be determined by that (red | green | yellow | blue)
   * @param test Text displayed in the error message
   * @param time Time the message is displayed in miliseconds. Default = 3s
   */
  function showAlert(
    type: "error" | "success" | "warning" | "info" | undefined,
    text: string,
    time: number = 3000,
    extras: Record<string, string> = {},
  ): void {
    var currItem: AlertItem = {
      type,
      text,
      extras,
      id: Date.now(),
    };

    console.log(text);
    console.log(extras);
    alertList.value.push(currItem);

    setTimeout(() => {
      alertList.value.splice(alertList.value.indexOf(currItem), 1);
    }, time);
  }

  /**
   *
   * @param type Type of the error message. Color of the error will be determined by that (red | green | yellow | blue)
   * @param text Text displayed in the error message
   * @returns [deletefunc, percentage] A tuple containing a function to delete the error (use in finally in a try/catch/finally structure) and a reference pointing to the percentage
   */
  function showLoadAlert(
    type: "error" | "success" | "warning" | "info" | undefined,
    text: string,
    time: number = 0,
    extras: Record<string, string> = {},
  ): [() => void, Ref<number>] {
    let percentage = ref(-1);
    var currItem: loadAlertItem = {
      type,
      text,
      percentage,
      extras,
      id: Date.now(),
    };
    alertList.value.push(currItem);

    let deleteFunc = () => {
      setTimeout(() => {
        alertList.value.splice(alertList.value.indexOf(currItem), 1);
      }, time);
    };

    return [deleteFunc, percentage];
  }

  return { alertList, showAlert, showLoadAlert };
});
