import * as d3 from "d3";

/** Represents a node (table) in the database diagram. */
export interface Node {
  id: string;
  columns: { name: string; type: string; pk: boolean }[];
  x: number;
  y: number;
  expanded: boolean;
  fx?: number | null;
  fy?: number | null;
  big?: boolean;
  full?: boolean; // whether the node is in full-screen mode
  rows?: any[][];
  scrollY?: number;
  scrollX?: number;
  showColumnTypes?: boolean;
  foreignKeys?: any[];
  isVariable?: boolean; // whether the node is a variable node
}

/** Represents a link (FK relationship) in the database diagram. */
export interface Link extends d3.SimulationLinkDatum<Node> {
  source: string | Node;
  target: string | Node;
}
