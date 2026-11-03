import { appStateStore } from "@/appStateStore";
import { findAndOpenFile } from "@/ui/FileSystem/utils/fileSystemUtils";
import { postToParent } from "@/utils";
import { Edge, Node } from "@vue-flow/core";
import _ from "lodash"; // Import lodash for deep equality checking
import { defineStore } from "pinia";
import { computed, Ref, ref, WritableComputedRef } from "vue";
import { createNodesAndEdges } from "./debuggerUtils";

// Define the type for the variables used in the stack
type DebuggerVariable = {
  id: number;
  type: string;
  value: any;
  class_name?: string;
};

// Define the type for the stack variables
type StackVariables = Record<string, DebuggerVariable>;

export const debuggerStore = defineStore("debuggerStore", () => {
  const breakpointsRef: Ref<Record<string, number[]>> = ref({});
  const breakpoints: WritableComputedRef<Record<string, number[]>> = computed({
    get: () => breakpointsRef.value,
    set: (val) => {
      breakpointsRef.value = val;
      sessionStorage.setItem(
        "breakpoints",
        JSON.stringify(breakpointsRef.value),
      );
    },
  });
  if (sessionStorage.getItem("breakpoints")) {
    breakpointsRef.value = JSON.parse(
      sessionStorage.getItem("breakpoints") || "",
    ) as Record<string, number[]>;
  }

  const currentLinesRef: Ref<
    Record<string, { lineno: number; depth: number }>
  > = ref({});
  const currentLines: WritableComputedRef<
    Record<string, { lineno: number; depth: number }>
  > = computed({
    get: () => currentLinesRef.value,
    set: (val) => {
      currentLinesRef.value = val;
    },
  });

  const stackVariables = ref<
    {
      depth: number;
      functionName: string;
      variables: StackVariables;
      return_value?: string;
    }[]
  >([]);
  const detailedVariables = ref<
    {
      id: number;
      names: string[];
      type: string;
      details: any;
      className?: string;
      fadeLevels: Map<string, number>;
    }[]
  >([]);
  const objectReferences = ref<Map<number, string[]>>(new Map());
  const highlightedVariables = ref<Map<string, number>>(new Map());
  const nodes: Ref<Node[]> = ref([]);
  const edges: Ref<Edge[]> = ref([]);

  let continueExec = (val: unknown) => {};

  type currentMode = "off" | "line_by_line" | "breakpoint";
  const modes: currentMode[] = ["off", "line_by_line", "breakpoint"];
  const currentMode: Ref<currentMode> = ref("breakpoint");

  function deepEqual(obj1: any, obj2: any): boolean {
    return _.isEqual(obj1, obj2); // Use lodash's isEqual function
  }

  async function handleDebugger(data: any) {
    let continuePromise = new Promise((resolve, reject) => {
      continueExec = resolve; // Store the resolve function
    });

    appStateStore().execState = "debug";
    findAndOpenFile(data.filename);

    try {
      const changedVariableNames = new Set<string>();
      // Step 1: Decrease the fade level of existing variables
      highlightedVariables.value.forEach((fadeLevel, variableKey) => {
        if (fadeLevel > 1) {
          highlightedVariables.value.set(variableKey, fadeLevel - 1);
        } else {
          highlightedVariables.value.delete(variableKey);
        }
      });

      // Remove entries with higher stack depth
      stackVariables.value = stackVariables.value.filter(
        (item) => item.depth <= data.depth,
      );

      const existingDepthIndex = stackVariables.value.findIndex(
        (item) => item.depth === data.depth,
      );
      let newEntry;
      if (data.return_value) {
        newEntry = {
          depth: data.depth,
          functionName: data.functionName,
          variables: data.variables as StackVariables,
          return_value: data.return_value,
        };
      } else {
        newEntry = {
          depth: data.depth,
          functionName: data.functionName,
          variables: data.variables as StackVariables,
        };
      }

      const globalStack = stackVariables.value.find(
        (obj) => obj.functionName === "<module>",
      );

      if (globalStack && data.globalVars) {
        if (!globalStack.variables) {
          globalStack.variables = {};
        }

        Object.entries(data.globalVars).forEach(([key, value]) => {
          if (key in globalStack.variables) {
            //@ts-ignore
            globalStack.variables[key] = value;
          }
        });
      }

      currentLines.value[data.filename] = {
        depth: data.depth,
        lineno: data.lineno,
      };
      for (const element of Object.keys(currentLines.value)) {
        if (data.depth < currentLines.value[element].depth) {
          delete currentLines.value[element];
        }
      }

      if (existingDepthIndex !== -1) {
        const existingVariables =
          stackVariables.value[existingDepthIndex].variables;
        // Check for changes in existing variables
        Object.entries(data.variables as StackVariables).forEach(
          ([key, value]) => {
            if (
              !existingVariables[key] ||
              existingVariables[key].type !== value.type ||
              !deepEqual(existingVariables[key].value, value.value)
            ) {
              changedVariableNames.add(key);
              // Set fade levels to 4 for newly updated variables
              const variableId = value.id;
              highlightedVariables.value.set(
                `${key}-${variableId}-${data.depth}`,
                4,
              );
            }
          },
        );
        stackVariables.value[existingDepthIndex] = newEntry;
      } else {
        stackVariables.value.push(newEntry);
        Object.keys(data.variables).forEach((key) => {
          changedVariableNames.add(key);
          // Set initial fade levels for new variables
          const variableId = data.variables[key].id;
          highlightedVariables.value.set(
            `${key}-${variableId}-${data.depth}`,
            4,
          );
        });
      }

      // Step 2: Synchronize fading for detailed variables
      detailedVariables.value.forEach((detail) => {
        detail.fadeLevels.forEach((fadeLevel, detailKey) => {
          if (changedVariableNames.has(detailKey)) {
            detail.fadeLevels.set(detailKey, 4); // Reset updated variables to full intensity
          } else {
            if (fadeLevel > 1) {
              detail.fadeLevels.set(detailKey, fadeLevel - 1);
            } else {
              detail.fadeLevels.delete(detailKey);
            }
          }
        });
      });

      // Step 3: Update or add detailed variables and their fade levels
      Object.entries(data.variables as StackVariables).forEach(
        ([key, value]) => {
          const { id, type, value: details, class_name } = value;

          if (type === "set" || type === "frozenset") {
            handleSetLogic(
              key,
              id,
              details,
              existingDepthIndex,
              data.depth,
              type,
            );
          } else if (type === "dict") {
            handleDictionaryLogic(
              key,
              id,
              details,
              existingDepthIndex,
              data.depth,
            );
          } else if (
            type === "list" ||
            type === "instance" ||
            type === "tuple"
          ) {
            // Handle lists, instances, and tuples
            handleGenericComplexTypeLogic(key, id, type, details, class_name);
          }
        },
      );

      // Step 4: Clean up unreferenced details
      cleanUpUnreferencedDetails();
      if (stackVariables.value[0].depth >= 13) {
        let retval = createNodesAndEdges(stackVariables.value);
        edges.value = retval.edges;
        nodes.value = retval.nodes;
      }
    } catch (error) {
      console.error("Error in handleDebugger:", error);
    } finally {
      if (data.type == "exception" || data.type == "call") {
        continueExec("exception");
      } else {
        postToParent("debug_action", "successful");
      }
      await continuePromise;
      appStateStore().execState = "running";
      const retObj = {
        mode: currentMode.value,
        breakpoints: debuggerStore().breakpoints,
      };
      return retObj;
    }
  }

  function handleSetLogic(
    key: string,
    id: number,
    details: any,
    existingDepthIndex: number,
    depth: number,
    type: string,
  ) {
    const previousDetail = detailedVariables.value.find(
      (item) => item.id === id,
    );

    if (previousDetail) {
      const previousDetailsLength = Object.keys(previousDetail.details).length;
      const newDetailsLength = Object.keys(details).length;

      // If elements are removed from the set, highlight all remaining elements
      if (previousDetailsLength > newDetailsLength) {
        Object.keys(details).forEach((detailKey) => {
          previousDetail.fadeLevels.set(detailKey, 4); // Highlight all elements
        });
      }

      // Update details and fade levels
      Object.entries(details).forEach(([detailKey, detailValue]) => {
        if (!deepEqual(previousDetail.details[detailKey], detailValue)) {
          previousDetail.details[detailKey] = detailValue;
          previousDetail.fadeLevels.set(detailKey, 4); // Reset fade level on update
        }
      });

      detailedVariables.value = detailedVariables.value.map((detail) =>
        detail.id === id
          ? {
              ...previousDetail,
              details,
            }
          : detail,
      );
    } else {
      objectReferences.value.set(id, [key]);
      detailedVariables.value.push({
        id,
        names: [key],
        type, // Use either "set" or "frozenset"
        details,
        fadeLevels: new Map(Object.keys(details).map((k) => [k, 4])), // Set initial fade level to 4
      });
    }
  }

  function handleDictionaryLogic(
    key: string,
    id: number,
    details: any,
    existingDepthIndex: number,
    depth: number,
  ) {
    const previousDetail = detailedVariables.value.find(
      (item) => item.id === id,
    );

    if (previousDetail) {
      const previousDetailsLength = Object.keys(previousDetail.details).length;
      const newDetailsLength = Object.keys(details).length;

      // Special case: Dictionary becomes empty
      if (newDetailsLength === 0) {
        // Highlight the dictionary reference in the stack variables
        highlightedVariables.value.set(`${key}-${id}-${depth}`, 4);
      }

      // Special case: Last element in the ordering is removed but dictionary is not empty
      if (previousDetailsLength > newDetailsLength && newDetailsLength > 0) {
        // Highlight the remaining elements (to show a change occurred)
        Object.keys(details).forEach((detailKey) => {
          previousDetail.fadeLevels.set(detailKey, 4);
        });
        // Also highlight the dictionary reference in the stack variables
        highlightedVariables.value.set(`${key}-${id}-${depth}`, 4);
      }

      // Update details and fade levels
      Object.entries(details).forEach(([detailKey, detailValue]) => {
        if (!deepEqual(previousDetail.details[detailKey], detailValue)) {
          previousDetail.details[detailKey] = detailValue;
          previousDetail.fadeLevels.set(detailKey, 4); // Reset fade level on update
        }
      });

      detailedVariables.value = detailedVariables.value.map((detail) =>
        detail.id === id
          ? {
              ...previousDetail,
              details,
              className: previousDetail.className,
            }
          : detail,
      );
    } else {
      objectReferences.value.set(id, [key]);
      detailedVariables.value.push({
        id,
        names: [key],
        type: "dict",
        details,
        fadeLevels: new Map(Object.keys(details).map((k) => [k, 4])), // Set initial fade level to 4
      });
    }
  }

  function resetDebugger() {
    stackVariables.value.length = 0;
    detailedVariables.value.length = 0;
    cleanUpUnreferencedDetails();
    createNodesAndEdges(stackVariables.value);
  }

  function handleGenericComplexTypeLogic(
    key: string,
    id: number,
    type: string,
    details: any,
    class_name?: string,
  ) {
    const previousDetail = detailedVariables.value.find(
      (item) => item.id === id,
    );

    if (previousDetail) {
      // Update details and fade levels
      Object.entries(details).forEach(([detailKey, detailValue]) => {
        if (!deepEqual(previousDetail.details[detailKey], detailValue)) {
          previousDetail.details[detailKey] = detailValue;
          previousDetail.fadeLevels.set(detailKey, 4); // Reset fade level on update
        }
      });

      detailedVariables.value = detailedVariables.value.map((detail) =>
        detail.id === id
          ? {
              ...previousDetail,
              details,
              className: class_name || previousDetail.className,
            }
          : detail,
      );
    } else {
      objectReferences.value.set(id, [key]);
      detailedVariables.value.push({
        id,
        names: [key],
        type,
        details,
        className: class_name,
        fadeLevels: new Map(Object.keys(details).map((k) => [k, 4])), // Set initial fade level to 4
      });
    }
  }

  function cleanUpUnreferencedDetails() {
    const activeReferences = new Set<number>();

    stackVariables.value.forEach((stack) => {
      Object.values(stack.variables).forEach((variable) => {
        if (
          variable.type === "list" ||
          variable.type === "instance" ||
          variable.type === "tuple" ||
          variable.type === "dict" ||
          variable.type === "set" ||
          variable.type === "frozenset"
        ) {
          activeReferences.add(variable.id);
        }
      });
    });

    detailedVariables.value = detailedVariables.value.filter((detail) =>
      activeReferences.has(detail.id),
    );
    objectReferences.value.forEach((names, id) => {
      if (!activeReferences.has(id)) {
        objectReferences.value.delete(id);
      }
    });
  }

  function debugStep(mode: currentMode) {
    currentMode.value = mode;
    continueExec("next");
  }

  return {
    handleDebugger,
    stackVariables,
    highlightedVariables,
    debugStep,
    objectReferences,
    modes,
    edges,
    nodes,
    resetDebugger,
    breakpoints,
    currentLines,
  };
});
