import { type Edge, type Node, MarkerType, Position } from "@vue-flow/core";
//@ts-ignore
import { useTheme } from "vuetify/lib/framework.mjs";

export enum NodeContstants {
  StackHeight = 500,
  MultipleHeight = 300,
  ItemWidth = 200,
  // These are defined by the material design specifications
  TitleItemHeight = 56,
  ItemHeight = 52,
  TitleHeight = 40,
  xGap = 100,
  yGap = 20,
}

const multipleData = [
  "list",
  "instance",
  "tuple",
  "dict",
  "set",
  "frozenset",
  "reference",
  "class",
  "function",
];

export function isMultipleData(string: string): boolean {
  return multipleData.includes(string);
}

// Use custom stringify to properly handle None and booleans in nested structures
export const customStringify = (value: unknown) => {
  if (typeof value === "string") {
    return value;
  } else if (value == null) {
    return "None";
  }
  let result = JSON.stringify(value, null, 2);
  // Correctly handle None (null in JSON) and capitalize booleans
  result = result.replace(/null/g, "None");
  result = result.replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False");
  return result;
};

export const getKeyStyle = (key: string) => {
  const theme = useTheme().global.current.value.colors;
  let styleObject = {
    color: "",
    fontWeight: "",
  };
  if (key === "return") {
    styleObject.color = theme.keyword;
    styleObject.fontWeight = "bold";
  }
  return styleObject;
};

export function colorAndAlign(type: string): string {
  switch (type) {
    case "bool":
    case "NoneType":
      return "text-bool text-center";
    case "string":
      return "text-string text-start";
    case "int":
    case "float":
      return "text-number text-end";
    case "class":
    case "function":
      return "text-keyword";
    default:
      return "";
  }
}

function formatVariables(variables: Record<string, any>) {
  return Object.keys(variables).map((key, index) => {
    let retval = {
      ...variables[key],
      key: key,
      index: index,
    };
    return retval;
  });
}

export function createNodesAndEdges(stackVariables: any) {
  /**
   * Formats the variables from debuggerstore
   */
  const formattedStackVariables = stackVariables
    .slice()
    .reverse()
    .map((stack: any) => ({
      depth: stack.depth,
      functionName: stack.functionName,
      variables: formatVariables(stack.variables),
      return_value: stack.return_value,
    }));
  let nodes: Node[] = [];
  let edges: Edge[] = [];
  let columnHeights = [0];
  const processedNodes = new Set();
  let yOffset = 0;
  formattedStackVariables.forEach((stackVariable: any) => {
    if (
      stackVariable.return_value &&
      stackVariable.functionName != "<module>"
    ) {
      stackVariable.return_value.key = "return";
      stackVariable.variables.push(stackVariable.return_value);
    }
    const stackHeight =
      stackVariable.variables.length * NodeContstants.ItemHeight;
    const parentId = `${stackVariable.depth}`;

    let children: any[] = [];
    let currParent: Node = {
      id: parentId,
      position: { x: 0, y: yOffset },
      draggable: false,
      type: "parent",
      parentNode: undefined,
      data: {
        type: "stack",
        label: stackVariable.functionName,
        stackHeight: stackHeight + 80,
        children,
      },
      zIndex: 5,
    };

    nodes.push(currParent);

    processedNodes.add(parentId);
    yOffset +=
      stackHeight +
      NodeContstants.TitleHeight +
      NodeContstants.TitleItemHeight +
      NodeContstants.yGap;

    let childYOffset =
      NodeContstants.TitleHeight + NodeContstants.TitleItemHeight;
    stackVariable.variables.forEach((stackElement: any, index: number) => {
      const nodeId = `${index}-${stackVariable.depth}-${stackElement.id}`;
      const isReferenced = processedNodes.has(nodeId);
      if (!isReferenced) {
        processedNodes.add(nodeId);
      }
      const actualNodeId = isReferenced ? `referenced-${nodeId}` : nodeId;

      if (currParent.data.children.includes(actualNodeId)) {
        return;
      }

      if (stackElement.type === "reference") {
        edges.push({
          id: `${actualNodeId}-${stackElement.id}`,
          source: `${actualNodeId}`,
          target: `${stackElement.id}`,
          markerEnd: MarkerType.ArrowClosed,
        });
      }

      function handleMultiple(
        multipleData: any,
        parentId: string,
        offsetX: number,
      ) {
        // Edge To Parent Element
        edges.push({
          id: `edge-${multipleData.id}-${parentId}`,
          source: `${parentId}`,
          target: `${multipleData.id}`,
          zIndex: 10,
          markerEnd: MarkerType.ArrowClosed,
        });
        if (multipleData.type == "reference") {
          return;
        }
        if (
          !columnHeights[
            offsetX / (NodeContstants.ItemWidth + NodeContstants.xGap) - 1
          ]
        ) {
          columnHeights.push(0);
        }
        let label;
        if (multipleData.type === "instance") {
          label = "Instance: " + multipleData.class_name;
        } else {
          label = `${multipleData.type.charAt(0).toUpperCase() + multipleData.type.slice(1)}`;
        }
        if (multipleData.type === "class") {
          label = "Class: " + multipleData.key;
          multipleData.value = Array.from(multipleData.value);
        }
        if (multipleData.type === "function") {
          const isEmpty = multipleData.value.every(
            (obj: any) => obj.value.value === "<class 'inspect._empty'>",
          );
          multipleData.rightSide = isEmpty ? " " : "Default Value";
          label = `Function: ${multipleData.key}`;
        }
        const computeHeight = (data: any) =>
          (Array.isArray(data) ? data.length : Object.keys(data).length) * 55 +
          80;
        const height = computeHeight(multipleData.value);
        let currParentList = nodes.filter(
          (node: any) => node.id === `${multipleData.id}`,
        );
        let currParent;
        if (currParentList.length > 0) {
          currParent = currParentList[0];
        } else {
          currParent = {
            id: `${multipleData.id}`,
            position: {
              x: offsetX,
              y: columnHeights[
                offsetX / (NodeContstants.ItemWidth + NodeContstants.xGap) - 1
              ],
            },
            draggable: true,
            type: "parent",
            parentNode: undefined,
            data: {
              label,
              type: "multiple",
              multipleType: multipleData.type,
              stackHeight: height,
              children: [],
              rightSide: multipleData.rightSide,
            },
            zIndex: 5,
          };
          nodes.push(currParent);

          columnHeights[
            offsetX / (NodeContstants.ItemWidth + NodeContstants.xGap) - 1
          ] +=
            Math.min(height, NodeContstants.MultipleHeight) +
            NodeContstants.yGap;
        }

        if (
          multipleData.type === "instance" &&
          typeof multipleData.value === "object"
        ) {
          multipleData.value = Object.entries(multipleData.value).map(
            ([key, value]: any) => ({
              ...value,
              key,
            }),
          );
        }
        if (Array.isArray(multipleData.value)) {
          let hasChildren = false;
          if (currParent.data.children != 0) {
            hasChildren = true;
          }
          multipleData.value.forEach((element: any, index: number) => {
            const childId = `${index}-${multipleData.id}`;
            if (!currParent.data.children.includes(childId) && !hasChildren) {
              let currChild = {
                id: childId,
                position: { x: 0, y: 0 },
                draggable: false,
                type: "element",
                parentNode: currParent.id,
                selected: false,
                connectable: false,
                data: {
                  multipleElement: element,
                  multipleType: multipleData.type,
                  index,
                },
                zIndex: 5,
              };
              currParent.data.children.push(currChild.id);
              nodes.push(currChild);
            }

            if (element.type === "reference") {
              edges.push({
                id: `${childId}-${element.id}`,
                source: `${childId}`,
                target: `${element.id}`,
                zIndex: 10,
                markerEnd: MarkerType.ArrowClosed,
              });
              return;
            }

            if (
              multipleData.type === "dict" &&
              element.value.type === "reference"
            ) {
              edges.push({
                id: `${childId}-${element.value.id}`,
                source: `${childId}`,
                target: `${element.value.id}`,
                zIndex: 10,
                markerEnd: MarkerType.ArrowClosed,
              });
              return;
            }
            const target =
              multipleData.type === "dict" ||
              multipleData.type === "class" ||
              multipleData.type === "function"
                ? element.value
                : element;
            checkHandleMultiple(target, childId, offsetX);
          });
        }
      }

      const checkHandleMultiple = (
        value: any,
        parentId: string,
        offsetX: number,
      ) => {
        if (isMultipleData(value.type)) {
          handleMultiple(value, parentId, offsetX + 300);
        }
      };

      checkHandleMultiple(stackElement, actualNodeId, 0);
      const childNode = {
        id: actualNodeId,
        position: { x: 0, y: 0 },
        draggable: false,
        type: "element",
        parentNode: currParent.id,
        data: { stackElement },
        selected: false,
        connectable: false,
        zIndex: 5,
        sourcePosition: Position.Right,
      };

      nodes.push(childNode);
      currParent.data.children.push(childNode.id);

      childYOffset += NodeContstants.ItemHeight;
    });
  });
  return { nodes, edges };
}
