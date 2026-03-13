import * as d3 from "d3";
import { Link, Node } from "./databaseTypes";
import { drawRoundedOrthLink, drawRoundedRect } from "./drawingHelpers";
import alphaURL from "/assets/sprites/alphabetical-variant.svg";
import shrinkURL from "/assets/sprites/arrow-collapse.svg";
import expandURL from "/assets/sprites/arrow-expand.svg";
import infoUrl from "/assets/sprites/info.svg";
import keyURL from "/assets/sprites/key.svg";
import numericURL from "/assets/sprites/numeric.svg";

/**
 * Handles rendering of database tables (nodes) and foreign key relationships (links)
 * onto an HTML canvas using D3 for the simulation and transformation.
 */
export class DatabaseD3Handler {
  // ----------------------------------------------------------
  // Fields / Properties
  // ----------------------------------------------------------

  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private simulation: d3.Simulation<Node, Link>;
  private nodes: Node[] = [];
  private links: Link[] = [];

  private selectedNode: Node | null = null;
  private highlightGreenColumns: Set<string> = new Set();
  private highlightBlueColumns: Set<string> = new Set();
  private linkColors: Map<Link, string> = new Map();

  // Fixed base coordinate space for logical rendering
  private baseWidth = 2000;
  private baseHeight = 2000;
  private logicalWidth = this.baseWidth;
  private logicalHeight = this.baseHeight;

  // For storing loaded icon images
  private icons: Record<string, HTMLImageElement> = {};

  // Zoom & pan transformations
  private zoomTransform = d3.zoomIdentity;
  private font = "12px Arial";
  private boldFont = "bold 12px Arial";
  private zoomBehavior: d3.ZoomBehavior<HTMLCanvasElement, unknown>;

  // ----------------------------------------------------------
  // Constructor & Initialization
  // ----------------------------------------------------------

  constructor(
    canvas: HTMLCanvasElement,
    nodes: Node[] = [],
    links: Link[] = [],
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not acquire 2-D rendering context.");
    }
    this.context = ctx;

    // Remove fixed logical dimensions - use actual canvas size
    this.canvas.width = canvas.clientWidth;
    this.canvas.height = canvas.clientHeight;

    this.nodes = nodes;
    this.links = links;

    // In constructor:
    this.zoomBehavior = d3
      .zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.5, 3])
      .on("zoom", (event) => this.zoomed(event));

    // Create the D3 force simulation with actual canvas dimensions
    this.simulation = d3
      .forceSimulation<Node>()
      .force("charge", d3.forceManyBody().strength(-100))
      .force(
        "center",
        d3.forceCenter(this.logicalWidth / 2, this.logicalHeight / 2),
      )
      .force("collision", d3.forceCollide().radius(0))
      .on("tick", () => {
        this.ticked();
        this.adjustViewToFitNodes();
      })
      .on("end", () => {
        // When the simulation ends, fix the node positions
        this.nodes.forEach((node) => {
          node.fx = node.x;
          node.fy = node.y;
        });
        this.simulation.stop();
        this.recenter();
      });

    this.loadIcons();
    this.attachCanvas(canvas);
  }

  // ----------------------------------------------------------
  // Public Methods
  // ----------------------------------------------------------

  /**
   * Reassign a new <canvas> element to this handler, re-initialize it,
   * and redraw. (Useful when the canvas is re-mounted or replaced.)
   */
  public setCanvasEl(newCanvas: HTMLCanvasElement): void {
    this.attachCanvas(newCanvas);
    this.updateCanvasSize();
    this.ticked(); // ensure immediate redraw
  }

  /**
   * Main entry point to draw a set of tables (nodes) and their links (foreign keys).
   */
  public drawTables(tablesData: any[]): void {
    const processed: any[] = [];
    tablesData.forEach((tbl) => {
      if (tbl.tableName !== "variables_254380") {
        processed.push(tbl); // keep normal tables
        return;
      }

      if (!tbl.rows || tbl.rows.length === 0) {
        return; // skip if empty
      }

      // each row → own node
      tbl.rows.forEach((row: any[]) => {
        const [varName, value] = row;
        processed.push({
          tableName: varName, // node id
          columns: [
            {
              name: "value",
              type: typeof value === "number" ? "INTEGER" : "TEXT",
            },
          ],
          rows: [[value]],
          foreignKeys: [],
          isVariable: true, // flag for colour later
        });
      });
    });

    // Create nodes from the input data
    this.nodes = processed.map((table, i) => ({
      id: table.tableName,
      columns: table.columns ?? [],
      rows: table.rows ?? [],
      foreignKeys: table.foreignKeys ?? [],
      expanded: true,
      x: this.logicalWidth / 2,
      y: this.logicalHeight / 2,
      big: false,
      full: false,
      scrollY: 0,
      scrollX: 0,
      showColumnTypes: false,
      isVariable: table.isVariable || false, // flag for colour later
    }));

    // Create links from the input data
    const allLinks: Link[] = [];
    tablesData.forEach((tbl) => {
      if (!tbl.foreignKeys) return;
      tbl.foreignKeys.forEach((fk: any) => {
        allLinks.push({ source: tbl.tableName, target: fk.references });
      });
    });
    this.links = allLinks;

    // Update the simulation with our new nodes
    this.simulation.nodes(this.nodes);

    // If we have links, set up the forceLink
    if (this.links.length) {
      const linkForce = d3
        .forceLink<Node, Link>(this.links)
        .id((d) => d.id)
        .distance(450)
        .strength(1.0);
      this.simulation.force("link", linkForce);
    }

    // Restart the simulation
    this.simulation.alpha(1).restart();
    this.updateCanvasSize();
  }

  public zoom(factor: number): void {
    if (!this.zoomBehavior) return;

    const canvas = this.canvas;

    // Focal point: center of canvas
    const cx = canvas.clientWidth / 2;
    const cy = canvas.clientHeight / 2;

    d3.select(canvas)
      .transition()
      .duration(120)
      .call(this.zoomBehavior.scaleBy, factor, [cx, cy]);
  }
  public recenter(): void {
    this.adjustViewToFitNodes();
    const recenterK = this.zoomTransform.k;
    const minK = recenterK * 0.5;
    const maxK = 5;
    this.zoomBehavior.scaleExtent([minK, maxK]);
  }

  // ----------------------------------------------------------
  // D3 “Tick” and Rendering
  // ----------------------------------------------------------

  /**
   * Called by D3 on every “tick”. Re-draws the entire canvas.
   */
  private ticked(): void {
    const ctx = this.context;
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);

    // If any node is in full-screen mode, draw only that node
    const fullNode = this.nodes.find((n) => n.full);
    if (fullNode) {
      this.drawSingleFullNode(ctx, fullNode);
      return;
    }

    // Simplified transformation - only apply D3 zoom transform
    ctx.save();
    ctx.translate(this.zoomTransform.x, this.zoomTransform.y);
    ctx.scale(this.zoomTransform.k, this.zoomTransform.k);

    this.drawLinks(ctx);
    this.drawNodes(ctx);

    ctx.restore();
  }

  // ----------------------------------------------------------
  // Node & Link Drawing
  // ----------------------------------------------------------

  /** Draw all links on the canvas. */
  private drawLinks(ctx: CanvasRenderingContext2D) {
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const link of this.links) {
      const source = link.source as Node;
      const target = link.target as Node;
      const horizontalFirst =
        Math.abs(source.x - target.x) > Math.abs(source.y - target.y);
      const color = this.linkColors.get(link) || "#999";

      ctx.beginPath();
      ctx.strokeStyle = color;
      drawRoundedOrthLink(
        ctx,
        source.x,
        source.y,
        target.x,
        target.y,
        horizontalFirst,
      );
      ctx.stroke();
    }
  }

  /** Draw all nodes on the canvas (unless in full-screen mode). */
  private drawNodes(ctx: CanvasRenderingContext2D) {
    for (const node of this.nodes) {
      // measure text for title and columns
      const { nodeWidth, nodeHeight } = this.computeNodeDimensions(ctx, node);

      // clamp node position so it doesn’t wander off
      this.clampNodePosition(node, nodeWidth, nodeHeight);

      // node bounding box
      const x = node.x - nodeWidth / 2;
      const y = node.y - nodeHeight / 2;

      // render background & border
      this.drawNodeBackground(ctx, node, x, y, nodeWidth, nodeHeight);

      // node title
      ctx.fillStyle = "#000";
      ctx.font = "bold 20px Arial";
      ctx.fillText(node.id, x + 15, y + 30);

      // either normal columns or a “big” node table
      if (!node.big && node.expanded) {
        this.drawNodeColumns(ctx, node, x, y);
      } else if (node.big) {
        this.drawBigNodeTable(ctx, node, x, y, nodeWidth, nodeHeight);
      }

      // draw the small “buttons” (e.g., info, expand)
      this.drawNodeButtons(ctx, node, x, y, nodeWidth, nodeHeight);
    }
  }

  /** Draw normal columns in a non-big node. */
  private drawNodeColumns(
    ctx: CanvasRenderingContext2D,
    node: Node,
    x: number,
    y: number,
  ) {
    const headerHeight = 45;
    const lineHeight = 18;
    ctx.font = "18px Arial";

    node.columns.forEach((col, i) => {
      const rowY = y + headerHeight + i * lineHeight;
      const fqName = `${node.id}.${col.name}`;
      const iconOffset = this.drawColumnTypeIcon(ctx, col.type, x, rowY);

      // choose text color if highlighted
      if (this.highlightGreenColumns.has(fqName)) {
        ctx.fillStyle = "#0F9D58"; // green
      } else if (this.highlightBlueColumns.has(fqName)) {
        ctx.fillStyle = "#4285F4"; // blue
      } else {
        ctx.fillStyle = "#333";
      }

      // optionally show col type
      const columnText = node.showColumnTypes
        ? `${col.name} (${col.type})`
        : col.name;

      ctx.fillText(columnText, x + iconOffset + 15, rowY + 10);

      // draw PK icon if col is primary key
      if (col.pk) {
        this.drawPkIcon(ctx, columnText, x + iconOffset + 15, rowY);
      }
    });
  }

  /** Draw a “big” node table (scrollable) when `node.big` is true. */
  private drawBigNodeTable(
    ctx: CanvasRenderingContext2D,
    node: Node,
    x: number,
    y: number,
    nodeWidth: number,
    nodeHeight: number,
  ) {
    const horizontalMargin = 20;
    const topPadding = 60;
    const bottomMargin = 50;

    const visibleContentX = x + horizontalMargin;
    const visibleContentY = y + topPadding;
    const visibleContentW = nodeWidth - horizontalMargin * 2;
    const visibleContentH = nodeHeight - topPadding - bottomMargin;

    ctx.font = this.boldFont;
    const colWidths = this.getColumnWidths(ctx, node);
    const totalTableWidth = colWidths.reduce((sum, w) => sum + w, 0);

    /* ---------- scrolling offsets ---------- */
    const scrollX = node.scrollX || 0;
    const scrollY = node.scrollY || 0;

    const effectiveContentX = visibleContentX - scrollX;
    const headerRowHeight = 20;

    ctx.save();
    ctx.beginPath();
    ctx.rect(
      visibleContentX,
      visibleContentY,
      visibleContentW,
      headerRowHeight,
    );
    ctx.clip();

    ctx.fillStyle = "#DDD";
    ctx.fillRect(
      effectiveContentX,
      visibleContentY,
      totalTableWidth,
      headerRowHeight,
    );

    ctx.fillStyle = "#333";
    let currentX = effectiveContentX;
    node.columns.forEach((col, i) => {
      ctx.fillText(col.name, currentX + 5, visibleContentY + 14);
      currentX += colWidths[i];
    });

    ctx.restore(); /* -------- end header clip ---------- */

    /* ===========================
     DATA ROWS
     =========================== */
    const scrollRegionY = visibleContentY + headerRowHeight;
    const scrollRegionH = visibleContentH - headerRowHeight;

    ctx.save();
    ctx.beginPath();
    ctx.rect(visibleContentX, scrollRegionY, visibleContentW, scrollRegionH);
    ctx.clip();

    const rowStartY = scrollRegionY - scrollY;
    ctx.font = this.font;

    node.rows?.forEach((rowData, rowIndex) => {
      const rowY = rowStartY + rowIndex * headerRowHeight;

      /* zebra-striping */
      if (rowIndex % 2 === 0) {
        ctx.fillStyle = "#F6F6F6";
        ctx.fillRect(visibleContentX, rowY, visibleContentW, headerRowHeight);
      }

      /* cell contents */
      let cellX = effectiveContentX;
      rowData.forEach((cellValue: any, colIndex: number) => {
        ctx.fillStyle = "#333";
        ctx.fillText(String(cellValue), cellX + 5, rowY + 14);

        /* vertical grid line */
        ctx.strokeStyle = "#CCC";
        ctx.beginPath();
        ctx.moveTo(cellX, rowY);
        ctx.lineTo(cellX, rowY + headerRowHeight);
        ctx.stroke();

        cellX += colWidths[colIndex];
      });

      /* horizontal grid line */
      ctx.strokeStyle = "#CCC";
      ctx.beginPath();
      ctx.moveTo(visibleContentX, rowY + headerRowHeight);
      ctx.lineTo(visibleContentX + visibleContentW, rowY + headerRowHeight);
      ctx.stroke();
    });

    ctx.restore(); /* -------- end rows clip ---------- */
  }

  // ----------------------------------------------------------
  // Full-Screen Node Drawing
  // ----------------------------------------------------------

  /** Draw only the specified node in full-screen mode. */
  private drawSingleFullNode(ctx: CanvasRenderingContext2D, node: Node) {
    /* ---------- canvas-scale bookkeeping ---------- */
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;

    /* ---------- backdrop + title ---------- */
    drawRoundedRect(ctx, 0, 0, w, h, 15, "#E5E5E5", "#999");

    ctx.fillStyle = "#000";
    ctx.font = "bold 20px Arial";
    ctx.fillText(node.id, 20, 40);

    /* ---------- table viewport geometry ---------- */
    const contentX = 20;
    const contentY = 70;
    const contentW = w - 40;
    const contentH = h - 120; // leave bottom margin for buttons

    /* ---------- column metrics ---------- */
    ctx.font = this.boldFont;
    const colWidths: number[] = this.getColumnWidths(ctx, node);
    const totalTableWidth = colWidths.reduce((s, w) => s + w, 0);
    const effectiveTableW = Math.max(totalTableWidth, contentW);

    /* ---------- scroll offsets ---------- */
    if (node.scrollX == null) node.scrollX = 0;
    if (node.scrollY == null) node.scrollY = 0;

    const effectiveContentX = contentX - node.scrollX;
    const headerRowHeight = 20;

    /* ====================================
     HEADER ROW
     ==================================== */
    ctx.save();
    ctx.beginPath();
    ctx.rect(contentX, contentY, contentW, headerRowHeight); // clip mask
    ctx.clip();

    ctx.fillStyle = "#DDD";
    ctx.fillRect(effectiveContentX, contentY, effectiveTableW, headerRowHeight);

    ctx.fillStyle = "#333";
    let colX = effectiveContentX;
    node.columns.forEach((col, i) => {
      ctx.fillText(col.name, colX + 5, contentY + 14);
      colX += colWidths[i];
    });

    ctx.restore(); // end header clip

    /* ====================================
     DATA ROWS (same logic as before)
     ==================================== */
    const scrollRegionY = contentY + headerRowHeight;
    const scrollRegionH = contentH - headerRowHeight;

    ctx.save();
    ctx.beginPath();
    ctx.rect(contentX, scrollRegionY, contentW, scrollRegionH);
    ctx.clip();

    const rowStartY = scrollRegionY - node.scrollY;
    ctx.font = this.font;

    node.rows?.forEach((rowData, rowIndex) => {
      const rowY = rowStartY + rowIndex * headerRowHeight;

      /* zebra stripes */
      if (rowIndex % 2 === 0) {
        ctx.fillStyle = "#F6F6F6";
        ctx.fillRect(contentX, rowY, contentW, headerRowHeight);
      }

      /* cells */
      let cellX = effectiveContentX;
      rowData.forEach((cellValue: any, colIndex: number) => {
        ctx.fillStyle = "#333";
        ctx.fillText(String(cellValue), cellX + 5, rowY + 14);

        /* vertical grid line */
        ctx.strokeStyle = "#CCC";
        ctx.beginPath();
        ctx.moveTo(cellX, rowY);
        ctx.lineTo(cellX, rowY + headerRowHeight);
        ctx.stroke();

        cellX += colWidths[colIndex];
      });

      /* horizontal grid line */
      ctx.strokeStyle = "#CCC";
      ctx.beginPath();
      ctx.moveTo(contentX, rowY + headerRowHeight);
      ctx.lineTo(contentX + contentW, rowY + headerRowHeight);
      ctx.stroke();
    });

    ctx.restore(); // ← end rows clip

    /* ---------- “shrink from full” button ---------- */
    const buttonSize = 35;
    const buttonX = w - buttonSize - 20;
    const buttonY = h - buttonSize - 20;

    (node as any)._fullShrinkButtonBounds = {
      x: buttonX,
      y: buttonY,
      w: buttonSize,
      h: buttonSize,
    };

    const shrinkIcon = this.icons["shrink"];
    if (shrinkIcon && shrinkIcon.width > 0) {
      ctx.drawImage(shrinkIcon, buttonX, buttonY, buttonSize, buttonSize);
    }
  }

  // ----------------------------------------------------------
  // Event Handlers
  // ----------------------------------------------------------

  /**
   * Zoom/pan callback from D3. Ignores zoom if any node is in full-screen mode.
   */
  private zoomed(event: d3.D3ZoomEvent<HTMLCanvasElement, unknown>) {
    if (this.nodes.some((n) => n.full)) {
      return; // ignore zoom if in full mode
    }
    this.zoomTransform = event.transform;
    this.ticked();
  }
  /**
   * Convert mouse (client) coordinates to our “logical” diagram coordinates.
   */
  private getLogicalCoords(clientX: number, clientY: number): [number, number] {
    const rect = this.canvas.getBoundingClientRect();

    // Convert to canvas coordinates
    const canvasX = clientX - rect.left;
    const canvasY = clientY - rect.top;

    // Only undo the D3 zoom transform
    const logicalX = (canvasX - this.zoomTransform.x) / this.zoomTransform.k;
    const logicalY = (canvasY - this.zoomTransform.y) / this.zoomTransform.k;

    return [logicalX, logicalY];
  }

  /**
   * Click handler. Deals with full-mode clicks (shrink), node expansion, info toggles, etc.
   */
  private handleNodeClick(event: MouseEvent) {
    const fullNode = this.nodes.find((n) => n.full);
    if (fullNode) {
      // If in full mode, check if the shrink button was clicked
      this.handleFullModeClick(event, fullNode);
      return;
    }
    // Otherwise, handle normal/big node clicks
    this.handleNormalModeClick(event);
  }

  /** Handle clicks when a node is in full mode. */
  private handleFullModeClick(event: MouseEvent, fullNode: Node) {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    const buttonSize = 35; // must match drawSingleFullNode

    // compute expected shrink button bounds
    const shrinkX = w - buttonSize - 20;
    const shrinkY = h - buttonSize - 20;

    // get canvas-relative coords
    const rect = this.canvas.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = event.clientY - rect.top;

    if (
      cx >= shrinkX &&
      cx <= shrinkX + buttonSize &&
      cy >= shrinkY &&
      cy <= shrinkY + buttonSize
    ) {
      // exit full mode
      fullNode.full = false;
      this.ticked();
    }
  }

  /** Handle clicks when no node is in full mode: info toggle, expand/shrink, highlight, etc. */
  private handleNormalModeClick(event: MouseEvent) {
    /* 1 ────────────────────────────────────────────────────────── */
    // logical pointer coords (only calculate once)
    const [lx, ly] = this.getLogicalCoords(event.clientX, event.clientY);

    /* 2 ────────────────────────────────────────────────────────── */
    // try every node until something handles the click
    for (const node of this.nodes) {
      /* --------- BIG-NODE  branch -------------------------------- */
      if (node.big) {
        // shrink button
        if (this.wasButtonClicked(node, lx, ly, "_shrinkButtonBounds")) {
          node.big = false;
          node.scrollY = 0;
          this.ticked();
          return;
        }
        // full-screen button (tables only)
        if (
          !node.isVariable &&
          this.wasButtonClicked(node, lx, ly, "_fullExpandButtonBounds")
        ) {
          node.full = true;
          this.ticked();
          return;
        }
        // (no body-click behaviour for big nodes)
        continue;
      }

      /* --------- NORMAL-NODE branch ------------------------------ */
      // info toggle
      if (this.wasButtonClicked(node, lx, ly, "_infoButtonBounds")) {
        node.showColumnTypes = !node.showColumnTypes;
        this.ticked();
        return;
      }
      // expand → big
      if (this.wasButtonClicked(node, lx, ly, "_expandButtonBounds")) {
        node.big = true;
        node.full = false;
        this.ticked();
        return;
      }
      // click inside the node’s rect → (re)select & highlight
      if (this.wasNodeBodyClicked(node, lx, ly)) {
        this.highlightFKsForNode(node); // also sets selectedNode
        this.ticked();
        return;
      }
    }

    /* 3 ────────────────────────────────────────────────────────── */
    // If we reached this point, the click was NOT on any node/button
    this.selectedNode = null;
    this.highlightGreenColumns.clear();
    this.highlightBlueColumns.clear();
    this.linkColors.clear();

    /* 4 ────────────────────────────────────────────────────────── */
    this.ticked(); // one final repaint
  }

  /** Wheel event for scrolling (either in big node or full node mode). */
  private handleWheel(event: WheelEvent) {
    const fullNode = this.nodes.find((n) => n.full);
    if (fullNode) {
      this.handleWheelFullNode(event, fullNode);
      return;
    }
    // otherwise check for big nodes
    this.handleWheelBigNodes(event);
  }

  /** Handle wheel scrolling when a node is in full-screen mode. */
  private handleWheelFullNode(event: WheelEvent, fullNode: Node) {
    // vertical scroll
    if (fullNode.scrollY == null) fullNode.scrollY = 0;
    fullNode.scrollY += event.deltaY;
    if (fullNode.scrollY < 0) fullNode.scrollY = 0;

    const dpr = window.devicePixelRatio || 1;
    const displayH = this.canvas.height / dpr;
    const lineH = 20;
    const rowCount = fullNode.rows ? fullNode.rows.length : 0;
    const totalHeight = (rowCount + 1) * lineH;
    const visibleH = displayH - 120 - lineH; // same logic from drawSingleFullNode
    const maxScrollY = Math.max(0, totalHeight - visibleH);
    if (fullNode.scrollY > maxScrollY) fullNode.scrollY = maxScrollY;

    // horizontal scroll
    if (fullNode.scrollX == null) fullNode.scrollX = 0;
    const hDelta = event.shiftKey ? event.deltaY : event.deltaX;
    const horizontalFactor = 5;
    fullNode.scrollX += hDelta * horizontalFactor;
    if (fullNode.scrollX < 0) fullNode.scrollX = 0;

    // measure total table width
    const ctx = this.context;
    ctx.font = this.boldFont;

    this.ticked();
    event.preventDefault();
    event.stopPropagation();
  }

  /** Handle wheel scrolling for big nodes (non-full mode). */
  private handleWheelBigNodes(event: WheelEvent) {
    const [lx, ly] = this.getLogicalCoords(event.clientX, event.clientY);

    for (const node of this.nodes) {
      if (!node.big) continue;

      // check if pointer is inside the big node bounding box
      const halfWidth = 600 / 2;
      const halfHeight = 450 / 2;
      if (
        lx >= node.x - halfWidth &&
        lx <= node.x + halfWidth &&
        ly >= node.y - halfHeight &&
        ly <= node.y + halfHeight
      ) {
        // vertical scroll
        if (node.scrollY == null) node.scrollY = 0;
        node.scrollY += event.deltaY;
        if (node.scrollY < 0) node.scrollY = 0;

        const lineH = 20;
        const rowCount = node.rows ? node.rows.length : 0;
        const totalHeight = (rowCount + 1) * lineH;
        const visibleH = 340; // 450 - 60 - 50 from drawBigNodeTable
        const maxScrollY = Math.max(0, totalHeight - visibleH);
        if (node.scrollY > maxScrollY) node.scrollY = maxScrollY;

        // horizontal scroll
        if (node.scrollX == null) node.scrollX = 0;
        const hDelta = event.shiftKey ? event.deltaY : event.deltaX;
        const horizontalFactor = 5;
        node.scrollX += hDelta * horizontalFactor;
        if (node.scrollX < 0) node.scrollX = 0;

        // measure total table width
        this.context.font = this.boldFont;

        this.ticked();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
  }

  // ----------------------------------------------------------
  // Dragging / D3 Integration
  // ----------------------------------------------------------

  /** Returns the node under the pointer if close enough, or null. */
  private dragsubject(
    event: d3.D3DragEvent<HTMLCanvasElement, unknown, unknown>,
  ): Node | null {
    // Use the same coordinate transformation as everywhere else
    const [lx, ly] = this.getLogicalCoords(
      event.sourceEvent.clientX,
      event.sourceEvent.clientY,
    );

    return (
      this.nodes.find(
        (node) => Math.abs(lx - node.x) < 50 && Math.abs(ly - node.y) < 50,
      ) || null
    );
  }

  private dragstarted(event: d3.D3DragEvent<HTMLCanvasElement, Node, Node>) {
    if (!event.subject) return;
    event.sourceEvent.stopPropagation();
    event.subject.fx = event.subject.x;
    event.subject.fy = event.subject.y;
  }
  private dragged(event: d3.D3DragEvent<HTMLCanvasElement, Node, Node>) {
    if (!event.subject) return;

    // Convert the drag coordinates to logical coordinates
    const [logicalX, logicalY] = this.getLogicalCoords(
      event.sourceEvent.clientX,
      event.sourceEvent.clientY,
    );

    event.subject.x = logicalX;
    event.subject.y = logicalY;
    event.subject.fx = logicalX;
    event.subject.fy = logicalY;

    this.ticked();
  }

  private dragended(event: d3.D3DragEvent<HTMLCanvasElement, Node, Node>) {
    if (!event.subject) return;
    event.subject.fx = null;
    event.subject.fy = null;
  }

  // ----------------------------------------------------------
  // Foreign-Key Highlighting
  // ----------------------------------------------------------

  /**
   * Highlight foreign keys (links) for the clicked node, color-coded by direction.
   */
  private highlightFKsForNode(node: Node) {
    this.selectedNode = node;
    this.highlightGreenColumns.clear();
    this.highlightBlueColumns.clear();
    this.linkColors.clear();

    for (const link of this.links) {
      const src = link.source as Node;
      const tgt = link.target as Node;

      // If the clicked node is the source
      if (src === node) {
        this.linkColors.set(link, "#0F9D58"); // green
        const foundFK = this.findFK(src, tgt.id);
        if (foundFK) {
          this.highlightGreenColumns.add(`${src.id}.${foundFK.from}`);
          const pkCol = tgt.columns.find((c) => c.pk);
          if (pkCol) {
            this.highlightGreenColumns.add(`${tgt.id}.${pkCol.name}`);
          }
        }
      }
      // If the clicked node is the target
      else if (tgt === node) {
        this.linkColors.set(link, "#4285F4"); // blue
        const foundFK = this.findFK(src, tgt.id);
        if (foundFK) {
          this.highlightBlueColumns.add(`${src.id}.${foundFK.from}`);
          const pkCol = tgt.columns.find((c) => c.pk);
          if (pkCol) {
            this.highlightBlueColumns.add(`${tgt.id}.${pkCol.name}`);
          }
        }
      }
      // Otherwise, not involved => neutral
      else {
        this.linkColors.set(link, "#CCC");
      }
    }
  }

  /**
   * Finds the FK object in src.foreignKeys referencing targetTableName.
   */
  private findFK(src: Node, targetTableName: string): any | null {
    if (!src.foreignKeys) return null;
    return (
      src.foreignKeys.find((fk) => fk.references === targetTableName) || null
    );
  }

  // ----------------------------------------------------------
  // Utilities: Node Layout, Drawing Helpers, Attach/Resize
  // ----------------------------------------------------------

  /** Attach drag/zoom listeners to the new canvas, set up context, handle resizing. */
  private attachCanvas(canvasEl: HTMLCanvasElement) {
    this.canvas = canvasEl;
    const ctx = canvasEl.getContext("2d");
    if (!ctx) {
      throw new Error("Cannot get 2D context from canvas.");
    }
    this.context = ctx;

    // For high-DPI screens
    const dpr = window.devicePixelRatio || 1;
    const w = canvasEl.clientWidth;
    const h = canvasEl.clientHeight;
    canvasEl.width = w * dpr;
    canvasEl.height = h * dpr;
    ctx.scale(dpr, dpr);

    // reattach D3 drag
    d3.select(canvasEl).call(
      d3
        .drag<HTMLCanvasElement, unknown>()
        .subject((event) => this.dragsubject(event))
        .on("start", (event) => this.dragstarted(event))
        .on("drag", (event) => this.dragged(event))
        .on("end", (event) => this.dragended(event)),
    );

    // Fixed zoom behavior - much simpler approach
    d3.select(canvasEl).call(this.zoomBehavior).on("dblclick.zoom", null);

    // handle clicks & wheel events
    canvasEl.addEventListener("click", (event) => this.handleNodeClick(event));
    canvasEl.addEventListener("wheel", (event) => this.handleWheel(event), {
      passive: false,
      capture: true,
    });

    // handle resizing
    window.addEventListener("resize", () => this.updateCanvasSize());
  }

  /** Load all icon images so we can draw them later. */
  private loadIcons() {
    const numericIcon = new Image();
    numericIcon.src = numericURL;
    this.icons["numeric"] = numericIcon;

    const alphaIcon = new Image();
    alphaIcon.src = alphaURL;
    this.icons["alpha"] = alphaIcon;

    const keyIcon = new Image();
    keyIcon.src = keyURL;
    this.icons["key"] = keyIcon;

    const expandIcon = new Image();
    expandIcon.src = expandURL;
    this.icons["expand"] = expandIcon;

    const shrinkIconObj = new Image();
    shrinkIconObj.src = shrinkURL;
    this.icons["shrink"] = shrinkIconObj;

    const infoIcon = new Image();
    infoIcon.src = infoUrl;
    this.icons["info"] = infoIcon;
  }

  /** Recalculate the canvas size and adjust transformations. */
  private updateCanvasSize() {
    const containerW = this.canvas.clientWidth;
    const containerH = this.canvas.clientHeight;

    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = containerW * dpr;
    this.canvas.height = containerH * dpr;
    this.context.setTransform(1, 0, 0, 1, 0, 0);
    this.context.scale(dpr, dpr);

    // Keep the force center, but don't add custom scaling
    this.simulation.force(
      "center",
      d3.forceCenter(this.logicalWidth / 2, this.logicalHeight / 2),
    );
    this.ticked();
  }

  // ----------------------------------------------------------
  // Minor Helpers
  // ----------------------------------------------------------

  /** Compute node bounding box dimensions (width, height) based on columns, etc. */
  private computeNodeDimensions(ctx: CanvasRenderingContext2D, node: Node) {
    // measure title
    ctx.font = this.boldFont;
    const titleWidth = ctx.measureText(node.id).width;

    // measure columns
    ctx.font = this.font;
    let maxColWidth = 0;
    node.columns.forEach((col) => {
      const text = `${col.name} (${col.type})`;
      const textWidth = ctx.measureText(text).width;
      if (textWidth > maxColWidth) {
        maxColWidth = textWidth;
      }
    });

    const nodeWidthNormal = Math.max(300, titleWidth + 100, maxColWidth + 40);
    const headerHeight = 45;
    const lineHeight = 18;
    const attributesHeight = node.expanded
      ? node.columns.length * lineHeight
      : 0;
    const nodeHeightNormal = headerHeight + attributesHeight + 30;

    let nodeWidth: number;
    let nodeHeight: number;

    if (node.big) {
      nodeWidth = 600;
      nodeHeight = 450;
      if (node.scrollY == null) node.scrollY = 0; // for big nodes
    } else {
      nodeWidth = nodeWidthNormal;
      nodeHeight = nodeHeightNormal;
    }
    return { nodeWidth, nodeHeight };
  }

  /** Clamp a node’s x/y so it doesn’t go out of the logical area. */
  private clampNodePosition(node: Node, width: number, height: number) {
    const halfW = width / 2;
    const halfH = height / 2;
    node.x = Math.max(halfW, Math.min(this.logicalWidth - halfW, node.x));
    node.y = Math.max(halfH, Math.min(this.logicalHeight - halfH, node.y));
  }

  /**
   * Draw the background + border of the node box.
   * Marks a thicker border if the node is selected.
   */
  private drawNodeBackground(
    ctx: CanvasRenderingContext2D,
    node: Node,
    x: number,
    y: number,
    width: number,
    height: number,
  ) {
    const fill = node.isVariable ? "#C8F7C5" : "#E5E5E5"; // → light-green
    const stroke = node === this.selectedNode ? "#333" : "#999";
    const strokeW = node === this.selectedNode ? 3 : 1;
    drawRoundedRect(ctx, x, y, width, height, 15, fill, stroke, strokeW);
  }

  /** Draw “info” / “expand”  (normal mode)
   *   or “shrink” / “full”  (big mode) buttons on the node.
   */
  private drawNodeButtons(
    ctx: CanvasRenderingContext2D,
    node: Node,
    x: number,
    y: number,
    nodeWidth: number,
    nodeHeight: number,
  ) {
    const buttonSize = 25;
    const gap = 5;

    if (!node.big) {
      /* 1-A  normal-size node  — unchanged
         (variables may still go big, that’s fine)          */
      const expandX = x + nodeWidth - buttonSize - 10;
      const expandY = y + nodeHeight - buttonSize - 10;
      (node as any)._expandButtonBounds = {
        x: expandX,
        y: expandY,
        w: buttonSize,
        h: buttonSize,
      };
      this.drawImageIfExists(
        "expand",
        expandX,
        expandY,
        buttonSize,
        buttonSize,
        ctx,
      );

      const infoX = expandX - buttonSize - gap;
      const infoY = expandY;
      (node as any)._infoButtonBounds = {
        x: infoX,
        y: infoY,
        w: buttonSize,
        h: buttonSize,
      };
      this.drawImageIfExists("info", infoX, infoY, buttonSize, buttonSize, ctx);
    } else {
      /* 1-B  BIG node  — always draw “shrink” …
         variables:  no “full” button
         tables   :  keep the “full” button                   */
      const shrinkX = x + nodeWidth - buttonSize - 10;
      const shrinkY = y + nodeHeight - buttonSize - 10;
      (node as any)._shrinkButtonBounds = {
        x: shrinkX,
        y: shrinkY,
        w: buttonSize,
        h: buttonSize,
      };
      this.drawImageIfExists(
        "shrink",
        shrinkX,
        shrinkY,
        buttonSize,
        buttonSize,
        ctx,
      );

      if (!node.isVariable) {
        // ---- full-screen button only for real tables
        const fullX = shrinkX - (buttonSize + gap);
        const fullY = shrinkY;
        (node as any)._fullExpandButtonBounds = {
          x: fullX,
          y: fullY,
          w: buttonSize,
          h: buttonSize,
        };
        this.drawImageIfExists(
          "expand",
          fullX,
          fullY,
          buttonSize,
          buttonSize,
          ctx,
        );
      } else {
        // ensure click-test sees nothing
        (node as any)._fullExpandButtonBounds = null;
      }

      // variables never show column-type info in big mode
      (node as any)._infoButtonBounds = null;
    }
  }

  /** Helper to draw a column-type icon (e.g. numeric, alpha) if available. */
  private drawColumnTypeIcon(
    ctx: CanvasRenderingContext2D,
    colType: string,
    x: number,
    y: number,
  ): number {
    let iconKey = "";
    if (colType === "INTEGER" || colType === "REAL") {
      iconKey = "numeric";
    } else if (colType === "TEXT") {
      iconKey = "alpha";
    }
    if (!iconKey) return 0;

    const img = this.icons[iconKey];
    if (img && img.width > 0) {
      const iconSize = 16;
      ctx.drawImage(img, x + 15, y - 3, iconSize, iconSize);
      return iconSize + 5;
    }
    return 0;
  }

  /** Helper to draw the PK icon next to the column text. */
  private drawPkIcon(
    ctx: CanvasRenderingContext2D,
    columnText: string,
    textX: number,
    rowY: number,
  ) {
    const keyIcon = this.icons["key"];
    if (!keyIcon || keyIcon.width <= 0) return;

    const iconSize = 16;
    const textWidth = ctx.measureText(columnText).width;
    ctx.drawImage(keyIcon, textX + textWidth + 5, rowY - 2, iconSize, iconSize);
  }

  /** Draw an image (if loaded) at the given coords. */
  private drawImageIfExists(
    iconName: string,
    x: number,
    y: number,
    w: number,
    h: number,
    ctx: CanvasRenderingContext2D,
  ) {
    const icon = this.icons[iconName];
    if (icon && icon.width > 0) {
      ctx.drawImage(icon, x, y, w, h);
    }
  }

  /** Checks if the user clicked on a node’s known button bounding box. */
  private wasButtonClicked(
    node: Node,
    lx: number,
    ly: number,
    buttonProp: string,
  ): boolean {
    const btn = (node as any)[buttonProp];
    if (!btn) return false;
    return (
      lx >= btn.x && lx <= btn.x + btn.w && ly >= btn.y && ly <= btn.y + btn.h
    );
  }

  /** Checks if the user clicked within the bounding box of the node’s main body. */
  private wasNodeBodyClicked(node: Node, lx: number, ly: number): boolean {
    // 1.  Use the same measuring logic the painter just used
    const { nodeWidth, nodeHeight } = this.computeNodeDimensions(
      this.context,
      node,
    );

    // 2.  Optional forgiving “halo” (comment out if you don’t want it)
    const halo = 6; // px

    const halfW = nodeWidth / 2;
    const halfH = nodeHeight / 2;

    return (
      lx >= node.x - halfW - halo &&
      lx <= node.x + halfW + halo &&
      ly >= node.y - halfH - halo &&
      ly <= node.y + halfH + halo
    );
  }

  /* ----------------------------------------------------------
   Helper: return an array of column widths that is wide
   enough for *both* the header and the widest cell value.
---------------------------------------------------------- */
  private getColumnWidths(ctx: CanvasRenderingContext2D, node: Node): number[] {
    ctx.font = this.boldFont;
    const widths = node.columns.map(
      (col) => ctx.measureText(col.name).width + 20,
    );

    ctx.font = this.font; // switch to body font
    node.rows?.forEach((row) => {
      row.forEach((val: any, i: number) => {
        const w = ctx.measureText(String(val)).width + 20;
        if (w > widths[i]) widths[i] = w;
      });
    });

    return widths;
  }

  private calculateNodesBounds() {
    let minX = Infinity,
      minY = Infinity;
    let maxX = -Infinity,
      maxY = -Infinity;

    this.nodes.forEach((node) => {
      const dim = this.computeNodeDimensions(this.context, node);
      const halfW = dim.nodeWidth / 2;
      const halfH = dim.nodeHeight / 2;

      minX = Math.min(minX, node.x - halfW);
      minY = Math.min(minY, node.y - halfH);
      maxX = Math.max(maxX, node.x + halfW);
      maxY = Math.max(maxY, node.y + halfH);
    });

    return {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
    };
  }

  private adjustViewToFitNodes() {
    if (this.nodes.length === 0) return;

    // Calculate bounds (as before)
    const bounds = this.calculateNodesBounds();
    const padding = 10;
    const canvasWidth = this.canvas.clientWidth;
    const canvasHeight = this.canvas.clientHeight;

    // Calculate scale and translation
    const scale = Math.min(
      (canvasWidth - padding * 2) / bounds.width,
      (canvasHeight - padding * 2) / bounds.height,
      1, // Don't zoom in more than 100%
    );

    const translateX = canvasWidth / 2 - bounds.centerX * scale;
    const translateY = canvasHeight / 2 - bounds.centerY * scale;

    // Create new transform
    const newTransform = d3.zoomIdentity
      .translate(translateX, translateY)
      .scale(scale);

    // Update both our state and D3's state
    this.zoomTransform = newTransform;

    // Programmatically update the zoom behavior's state
    d3.select(this.canvas).call(this.zoomBehavior.transform, newTransform);
  }
}
