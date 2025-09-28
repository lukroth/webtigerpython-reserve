import { defineStore } from "pinia";
import { computed, Reactive, reactive, ref } from "vue";

type TabType = "database" | "canvas" | "simulator" | "turtle";

export type Tab = {
  title: string;
  type: TabType;
  onClose?: () => void;
  handler?: unknown;
  canvas?: HTMLCanvasElement;
  module?: string;
  ready: boolean;
};

export const tabStore = defineStore("tabStore", () => {
  const tabList: Reactive<Reactive<Tab>[]> = reactive([]);
  const activeTab = ref<number>(0);

  const showTabs = computed(() => {
    return (
      tabList.length > 1 ||
      tabList.some((tab) => tab.onClose) ||
      tabList.some((tab) => tab.module != tab.title)
    );
  });

  function size() {
    const element = document.getElementById("canvas");
    let result = [0, 0];
    if (element) {
      result = [element.clientWidth, element.clientHeight];
    }
    if (showTabs.value) {
      result[1] -= 48;
    }
    return result;
  }

  async function addTab(
    name: string,
    type: TabType,
    module?: string,
    onClose?: () => void,
    wait = true,
  ) {
    if (!module) {
      module = type;
    }
    let newTab = reactive({
      title: name,
      type,
      module,
      onClose,
      ready: false,
    }) as Reactive<Tab>;
    tabList.push(newTab);
    // Without this line, the animation looks weird when adding a new tab
    await new Promise((resolve) => setTimeout(resolve, 1));
    activeTab.value = tabList.length - 1;
    if (wait) {
      while (!newTab.ready) {
        await new Promise((resolve) => setTimeout(resolve, 100)); // Wait until the tab is ready
      }
    }
    return newTab;
  }

  function removeTab(index: number) {
    if (index < 0 || index >= tabList.length) return;
    const tab = tabList[index];
    if (tab.onClose) tab.onClose();
    tabList.splice(index, 1);
    if (activeTab.value >= tabList.length) {
      activeTab.value = Math.max(0, tabList.length - 1);
    }
  }

  /**
   * Get a tab by its type. If the tab does not exist, it creates a new one.
   * @param type The type of the tab to get
   */
  async function getTabByType(type: TabType): Promise<Tab> {
    const existingTabIndex = tabList.findIndex((tab) => tab.type === type);
    if (existingTabIndex !== -1) {
      return tabList[existingTabIndex];
    } else {
      return await addTab(type, type, type);
    }
  }

  /**
   *
   * @param name The name of the tab to get
   * @param type
   * @returns
   */
  async function getTabByName(name: string, type: TabType): Promise<Tab> {
    const existingTabIndex = tabList.findIndex(
      (tab) => tab.title === name && tab.type === type,
    );
    if (existingTabIndex !== -1) {
      return tabList[existingTabIndex];
    } else {
      await addTab(name, type);
      return tabList[activeTab.value];
    }
  }

  function clearTabs() {
    tabList.length = 0; // Clear the tab list
    activeTab.value = 0; // Reset active tab to the first one
  }

  return {
    activeTab,
    addTab,
    removeTab,
    tabList,
    getTabByType,
    getTabByName,
    clearTabs,
    size,
    showTabs,
  };
});
