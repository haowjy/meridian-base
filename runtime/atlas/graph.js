import dagre from "https://esm.sh/@dagrejs/dagre@1.1.4";
import {
  applyNodeChanges,
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodes,
  useReactFlow,
  useViewport,
  ViewportPortal,
} from "https://esm.sh/@xyflow/react@12.6.0?deps=react@18.3.1,react-dom@18.3.1";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "https://esm.sh/react@18.3.1";
import { EdgeLabelSpots, LABEL_FONT_SIZE, LabeledEdge } from "./edge-labels.js";
import {
  BlockFrame,
  FileLink,
  matchingItemIds,
  OpenLink,
  opensLabel,
  safeHref,
  useAtlas,
  useCopy,
} from "./ui.js";

const h = React.createElement;

function estimateNodeSize(node) {
  let width = 220;
  let height = node.subtitle ? 74 : 56;
  if (node.img) {
    width = 256;
    height = 196;
  } else if (node.video) {
    width = 264;
    height = 198;
  } else if (node.code || node.codeSnippet) {
    width = 276;
    height = 184;
  } else if (node.card) {
    width = 248;
    height = node.subtitle ? 96 : 80;
  }
  if (node.href || node.file) height += 26;
  if (node.opens) height += 34;
  return { width, height };
}

function stripInlineMd(text) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,;:!?]|$)/g, "$1$2")
    .trim();
}

function extractBullets(md, max = 3) {
  if (!md) return [];
  const bullets = [];
  for (const line of md.split("\n")) {
    const m = /^\s*[-*]\s+(.+)$/.exec(line);
    if (m) {
      bullets.push(stripInlineMd(m[1]));
      if (bullets.length >= max) break;
    }
  }
  return bullets;
}

function runDagre(graph, useCompound) {
  const g = new dagre.graphlib.Graph({ compound: useCompound });
  g.setGraph({
    rankdir: graph.layout === "LR" ? "LR" : "TB",
    nodesep: 52,
    ranksep: 72,
    marginx: 36,
    marginy: 36,
  });
  g.setDefaultEdgeLabel(() => ({}));

  const nonEmptyGroups = new Set();
  if (useCompound) {
    for (const n of graph.nodes) {
      if (n.group) nonEmptyGroups.add(n.group);
    }
    for (const gid of nonEmptyGroups) {
      g.setNode(`__layout_g_${gid}`, { label: gid, clusterLabelPos: "top" });
    }
  }

  for (const n of graph.nodes) {
    const size = estimateNodeSize(n);
    g.setNode(n.id, size);
    if (useCompound && n.group && nonEmptyGroups.has(n.group)) {
      g.setParent(n.id, `__layout_g_${n.group}`);
    }
  }
  for (const e of graph.edges) {
    g.setEdge(e.source, e.target);
  }
  dagre.layout(g);

  const positions = new Map();
  for (const n of graph.nodes) {
    const pos = g.node(n.id);
    const size = estimateNodeSize(n);
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      positions.set(n.id, {
        x: Math.round(pos.x - size.width / 2),
        y: Math.round(pos.y - size.height / 2),
      });
    } else {
      positions.set(n.id, { x: 0, y: 0 });
    }
  }
  return positions;
}

// Sparse graphs (a card set with few relations) read better as a grid per group than as
// dagre's single rank, which lays every unconnected node out in one long row.
function computeGridLayout(graph) {
  const positions = new Map();
  const blocks = [];
  for (const g of graph.groups) {
    const members = graph.nodes.filter((n) => n.group === g.id);
    if (members.length > 0) blocks.push(members);
  }
  const ungrouped = graph.nodes.filter((n) => !n.group);
  if (ungrouped.length > 0) blocks.push(ungrouped);

  const gapX = 36;
  const gapY = 30;
  const blockGap = 96;
  let x = 0;
  for (const members of blocks) {
    const cols = Math.max(1, Math.ceil(Math.sqrt(members.length / 1.5)));
    const sizes = members.map(estimateNodeSize);
    const colW = Math.max(...sizes.map((s) => s.width));
    const rowH = Math.max(...sizes.map((s) => s.height));
    members.forEach((n, i) => {
      positions.set(n.id, {
        x: x + (i % cols) * (colW + gapX),
        y: Math.floor(i / cols) * (rowH + gapY),
      });
    });
    x += cols * (colW + gapX) - gapX + blockGap;
  }
  return positions;
}

function computeLayout(graph) {
  if (graph.layout === "grid") return computeGridLayout(graph);
  if (graph.groups.length > 0) {
    try {
      return runDagre(graph, true);
    } catch {
      return runDagre(graph, false);
    }
  }
  return runDagre(graph, false);
}

function AtlasNode({ data, selected }) {
  const { openLightbox } = useAtlas();
  const [copied, copy] = useCopy();
  const [bulletsOpen, setBulletsOpen] = useState(false);
  const isLR = data.layout === "LR";
  const targetPos = isLR ? Position.Left : Position.Top;
  const sourcePos = isLR ? Position.Right : Position.Bottom;
  const bullets = useMemo(
    () => (data.card ? extractBullets(data.detailMd, 3) : []),
    [data.card, data.detailMd],
  );
  const codePreview = data.codeSnippet || "";
  const safeLink = safeHref(data.href);

  return h(
    "div",
    {
      className: `atlas-node${selected ? " is-selected" : ""}${data.dimmed ? " is-dimmed" : ""}`,
      "data-kind": data.kind || "neutral",
      "data-node-id": data.nodeId,
    },
    h(Handle, { type: "target", position: targetPos, className: "atlas-handle" }),
    h(
      "div",
      { className: "atlas-node-head" },
      h(
        "div",
        { className: "atlas-node-titles" },
        h("div", { className: "atlas-node-title" }, data.title),
        data.subtitle ? h("div", { className: "atlas-node-sub" }, data.subtitle) : null,
      ),
      data.card ? h("span", { className: "atlas-node-badge" }, data.card) : null,
      data.img
        ? h(
            "button",
            {
              type: "button",
              className: "atlas-node-btn nodrag nopan",
              onClick: (e) => {
                e.stopPropagation();
                openLightbox({ src: data.img, caption: data.title });
              },
            },
            "Zoom ↗",
          )
        : null,
      !data.img && (data.code || codePreview)
        ? h(
            "button",
            {
              type: "button",
              className: "atlas-node-btn nodrag nopan",
              onClick: (e) => {
                e.stopPropagation();
                copy(codePreview || data.title);
              },
            },
            copied ? "Copied" : "Copy",
          )
        : null,
    ),
    data.img
      ? h(
          "div",
          { className: "atlas-node-media" },
          h("img", {
            src: data.img,
            alt: data.title,
            draggable: false,
            onDoubleClick: (e) => {
              e.stopPropagation();
              openLightbox({ src: data.img, caption: data.title });
            },
          }),
        )
      : null,
    data.video
      ? h(
          "div",
          { className: "atlas-node-media nodrag nopan" },
          h("video", { src: data.video, controls: true, muted: true, playsInline: true }),
        )
      : null,
    codePreview
      ? h(
          "pre",
          { className: "atlas-node-code nodrag nopan" },
          h("code", null, codePreview.split("\n").slice(0, 5).join("\n")),
        )
      : null,
    bullets.length > 0
      ? h(
          "div",
          { className: "atlas-node-card-body" },
          h(
            "button",
            {
              type: "button",
              className: "atlas-node-preview-toggle nodrag nopan",
              "aria-expanded": bulletsOpen,
              title: bulletsOpen ? "Collapse notes" : "Expand notes",
              onClick: (e) => {
                e.stopPropagation();
                setBulletsOpen((v) => !v);
              },
            },
            h(
              "span",
              { className: "atlas-node-preview-caret", "aria-hidden": "true" },
              bulletsOpen ? "▾" : "▸",
            ),
            h(
              "span",
              { className: "atlas-node-preview-text" },
              bulletsOpen ? "Hide notes" : bullets[0],
            ),
            !bulletsOpen && bullets.length > 1
              ? h("span", { className: "atlas-node-preview-count" }, `+${bullets.length - 1}`)
              : null,
          ),
          bulletsOpen
            ? h(
                "ul",
                { className: "atlas-node-bullets" },
                ...bullets.map((b, i) => h("li", { key: i }, b)),
              )
            : null,
        )
      : null,
    safeLink || data.file
      ? h(
          "div",
          { className: "atlas-node-links nodrag nopan" },
          safeLink
            ? h(
                "a",
                {
                  href: safeLink,
                  target: "_blank",
                  rel: "noopener noreferrer",
                  className: "atlas-node-link",
                  onClick: (e) => e.stopPropagation(),
                },
                safeLink.replace(/^https?:\/\//, "").slice(0, 32),
              )
            : null,
          data.file ? h(FileLink, { file: data.file, compact: true }) : null,
        )
      : null,
    data.opens
      ? h(OpenLink, {
          opens: data.opens,
          className: "atlas-node-drill nodrag nopan",
          label: `Open ${data.opensLabel || data.opens} ↘`,
        })
      : null,
    h(Handle, { type: "source", position: sourcePos, className: "atlas-handle" }),
  );
}

function CollapsedGroupNode({ data }) {
  const { toggleGroup } = useAtlas();
  const isLR = data.layout === "LR";
  return h(
    "div",
    { className: "atlas-group-pill", "data-collapsed-group": data.groupId },
    h(Handle, {
      type: "target",
      position: isLR ? Position.Left : Position.Top,
      className: "atlas-handle",
    }),
    h(
      "div",
      { className: "atlas-group-pill-body" },
      h("span", { className: "atlas-group-pill-title" }, data.label),
      h("span", { className: "atlas-group-pill-count" }, `${data.count} nodes`),
      h(
        "button",
        {
          type: "button",
          className: "atlas-group-toggle nodrag nopan",
          "aria-label": `Expand ${data.label}`,
          title: `Expand ${data.label}`,
          onClick: (e) => {
            e.stopPropagation();
            toggleGroup(data.viewId, data.groupId);
          },
        },
        "+",
      ),
    ),
    h(Handle, {
      type: "source",
      position: isLR ? Position.Right : Position.Bottom,
      className: "atlas-handle",
    }),
  );
}

const GROUP_PILL_PREFIX = "__group__";
const EMPTY = new Set();

// A collapsed group's pill sits at its hidden members' top-left corner, so moving the pill
// moves the members and expanding needs no saved anchor.
function groupOrigin(nodes, gid) {
  let x = Number.POSITIVE_INFINITY;
  let y = Number.POSITIVE_INFINITY;
  for (const n of nodes) {
    if (n.data?.group !== gid) continue;
    x = Math.min(x, n.position.x);
    y = Math.min(y, n.position.y);
  }
  return Number.isFinite(x) ? { x, y } : null;
}

function translateMembers(nodes, gid, dx, dy) {
  return nodes.map((n) =>
    n.data?.group === gid ? { ...n, position: { x: n.position.x + dx, y: n.position.y + dy } } : n,
  );
}

const NODE_TYPES = {
  atlas: AtlasNode,
  collapsedGroup: CollapsedGroupNode,
};

const EDGE_TYPES = { default: LabeledEdge };

function GroupBackdrops({ groups, onTranslateGroup, onToggleGroup }) {
  const nodes = useNodes();
  const { zoom } = useViewport();
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const dragCleanupRef = useRef(null);
  useEffect(() => () => dragCleanupRef.current?.(), []);

  const boxes = useMemo(() => {
    const map = new Map();
    for (const n of nodes) {
      const gid = n.data?.group;
      if (!gid || n.type === "collapsedGroup") continue;
      const b = map.get(gid) || {
        minX: Number.POSITIVE_INFINITY,
        minY: Number.POSITIVE_INFINITY,
        maxX: Number.NEGATIVE_INFINITY,
        maxY: Number.NEGATIVE_INFINITY,
      };
      const w = n.measured?.width || n.data?.estWidth || 220;
      const ht = n.measured?.height || n.data?.estHeight || 72;
      b.minX = Math.min(b.minX, n.position.x);
      b.minY = Math.min(b.minY, n.position.y);
      b.maxX = Math.max(b.maxX, n.position.x + w);
      b.maxY = Math.max(b.maxY, n.position.y + ht);
      map.set(gid, b);
    }
    return map;
  }, [nodes]);

  const pad = 22;
  const topPad = 42;

  const startGroupDrag = (gid) => (e) => {
    if (e.target.closest("button")) return;
    e.stopPropagation();
    e.preventDefault();
    dragCleanupRef.current?.();
    let lastX = e.clientX;
    let lastY = e.clientY;
    const onMove = (mv) => {
      const z = zoomRef.current || 1;
      const dx = (mv.clientX - lastX) / z;
      const dy = (mv.clientY - lastY) / z;
      lastX = mv.clientX;
      lastY = mv.clientY;
      onTranslateGroup(gid, dx, dy);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      dragCleanupRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    dragCleanupRef.current = onUp;
  };

  return h(
    ViewportPortal,
    null,
    ...groups
      .filter((g) => boxes.has(g.id))
      .map((g) => {
        const b = boxes.get(g.id);
        const width = Math.round(b.maxX - b.minX + pad * 2);
        const height = Math.round(b.maxY - b.minY + topPad + pad);
        const x = Math.round(b.minX - pad);
        const y = Math.round(b.minY - topPad);
        return h(
          "div",
          {
            key: g.id,
            className: "atlas-group-backdrop",
            "data-group-backdrop": g.id,
            style: {
              transform: `translate(${x}px, ${y}px)`,
              width: `${width}px`,
              height: `${height}px`,
            },
          },
          h(
            "div",
            {
              className: "atlas-group-header nodrag nopan",
              "data-group-handle": g.id,
              onPointerDown: startGroupDrag(g.id),
            },
            h("span", { className: "atlas-group-title" }, g.label),
            h(
              "button",
              {
                type: "button",
                className: "atlas-group-toggle nodrag nopan",
                "aria-label": `Collapse ${g.label}`,
                title: `Collapse ${g.label}`,
                onPointerDown: (e) => e.stopPropagation(),
                onClick: (e) => {
                  e.stopPropagation();
                  onToggleGroup(g.id);
                },
              },
              "−",
            ),
          ),
        );
      }),
  );
}

function buildNodes(graph, doc, model) {
  const positions = computeLayout(graph);
  return graph.nodes.map((n) => {
    const size = estimateNodeSize(n);
    return {
      id: n.id,
      type: "atlas",
      position: positions.get(n.id) || { x: 0, y: 0 },
      data: {
        nodeId: n.id,
        title: n.title,
        subtitle: n.subtitle,
        kind: n.kind,
        group: n.group,
        img: n.img,
        video: n.video,
        code: n.code,
        codeSnippet: n.codeSnippet,
        href: n.href,
        file: n.file,
        card: n.card,
        opens: n.opens,
        opensLabel: n.opens ? opensLabel(n.opens, doc, model) : "",
        detailMd: n.detailMd,
        layout: graph.layout,
        estWidth: size.width,
        estHeight: size.height,
      },
    };
  });
}

/**
 * A pure React Flow canvas. The shell owns the outline, header and inspector; this reads
 * the selection, search and group collapse state from the shell and reports clicks back.
 * When `canvasCmdRef` is passed (the focused canvas), it exposes `centerNode` and
 * `focusGroup` so the outline can steer the viewport.
 */
function GraphCanvasInner({ graph, viewId = graph.id, focused = false, canvasCmdRef = null }) {
  const rf = useReactFlow();
  const {
    doc,
    model,
    selection,
    selectItem,
    selectEdge,
    clearSelection,
    search,
    collapsedFor,
    toggleGroup,
    setGroupOpen,
    relayoutTick,
  } = useAtlas();
  const collapsedGroups = collapsedFor(viewId) || EMPTY;

  const [allNodes, setAllNodes] = useState(() => buildNodes(graph, doc, model));
  const allNodesRef = useRef(allNodes);
  allNodesRef.current = allNodes;
  // React Flow hides a node, and its arrows, until it is handed back the size it measured.
  const [pillSizes, setPillSizes] = useState({});
  const builtForRef = useRef(graph);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  const nodeIds = useMemo(() => new Set(graph.nodes.map((n) => n.id)), [graph.nodes]);
  const selectedNodeId =
    selection?.kind === "item" && nodeIds.has(selection.id) ? selection.id : null;
  const selectedEdge = useMemo(() => {
    if (selection?.kind !== "edge") return null;
    const edge = graph.edges.find((e) => e.id === selection.id);
    return edge || null;
  }, [selection, graph.edges]);

  const centerNode = useCallback(
    (nodeId) => {
      const target = allNodesRef.current.find((n) => n.id === nodeId);
      if (!target) return false;
      const gid = target.data?.group;
      const center = () => {
        const w = target.measured?.width || target.data?.estWidth || 220;
        const ht = target.measured?.height || target.data?.estHeight || 72;
        rf.setCenter(target.position.x + w / 2, target.position.y + ht / 2, {
          zoom: Math.max(rf.getZoom(), 0.95),
          duration: 280,
        });
      };
      if (gid && collapsedGroups.has(gid)) {
        setGroupOpen(viewId, gid, true);
        setTimeout(center, 60);
      } else {
        center();
      }
      return true;
    },
    [rf, collapsedGroups, setGroupOpen, viewId],
  );

  const focusGroup = useCallback(
    (gid) => {
      const memberIds = graph.nodes.filter((n) => n.group === gid).map((n) => n.id);
      if (memberIds.length === 0) return false;
      const fit = () =>
        rf.fitView({ nodes: memberIds.map((id) => ({ id })), padding: 0.25, duration: 280 });
      if (collapsedGroups.has(gid)) {
        setGroupOpen(viewId, gid, true);
        setTimeout(fit, 60);
      } else {
        fit();
      }
      return true;
    },
    [graph.nodes, collapsedGroups, rf, setGroupOpen, viewId],
  );

  useEffect(() => {
    if (!canvasCmdRef) return;
    const cmd = { centerNode, focusGroup };
    canvasCmdRef.current = cmd;
    return () => {
      if (canvasCmdRef.current === cmd) canvasCmdRef.current = null;
    };
  }, [canvasCmdRef, centerNode, focusGroup]);

  // A new graph (another view, or a card set's synthesized graph) gets a fresh layout, then
  // frames the selected node when it has one.
  useEffect(() => {
    if (builtForRef.current !== graph) {
      builtForRef.current = graph;
      setAllNodes(buildNodes(graph, doc, model));
    }
    const timer = setTimeout(() => {
      const sel = selectionRef.current;
      if (focused && sel?.kind === "item" && nodeIds.has(sel.id)) centerNode(sel.id);
      else rf.fitView({ padding: 0.16, duration: 220 });
    }, 80);
    return () => clearTimeout(timer);
    // Only a graph change re-frames; selection changes center through the shell.
  }, [graph]);

  const relayoutTickRef = useRef(relayoutTick);
  useEffect(() => {
    if (relayoutTick === relayoutTickRef.current) return;
    relayoutTickRef.current = relayoutTick;
    if (!focused) return;
    const positions = computeLayout(graph);
    setAllNodes((nds) => nds.map((n) => ({ ...n, position: positions.get(n.id) || n.position })));
    const timer = setTimeout(() => rf.fitView({ padding: 0.16, duration: 240 }), 40);
    return () => clearTimeout(timer);
  }, [relayoutTick, focused, graph, rf]);

  const translateGroup = useCallback((gid, dx, dy) => {
    setAllNodes((nds) => translateMembers(nds, gid, dx, dy));
  }, []);

  const onNodesChange = useCallback((changes) => {
    const regularChanges = [];
    const pillMoves = [];
    for (const ch of changes) {
      if (!ch.id?.startsWith(GROUP_PILL_PREFIX)) regularChanges.push(ch);
      else if (ch.type === "position" && ch.position) {
        pillMoves.push({ gid: ch.id.slice(GROUP_PILL_PREFIX.length), position: ch.position });
      } else if (ch.type === "dimensions" && ch.dimensions) {
        setPillSizes((sizes) => ({ ...sizes, [ch.id]: ch.dimensions }));
      }
    }
    if (regularChanges.length === 0 && pillMoves.length === 0) return;
    setAllNodes((nds) => {
      let next = regularChanges.length > 0 ? applyNodeChanges(regularChanges, nds) : nds;
      for (const { gid, position } of pillMoves) {
        const origin = groupOrigin(next, gid);
        if (origin)
          next = translateMembers(next, gid, position.x - origin.x, position.y - origin.y);
      }
      return next;
    });
  }, []);

  // What the selection or a selected relation brings forward; everything else dims.
  const focusSet = useMemo(() => {
    if (selectedEdge) {
      return {
        nodes: new Set([selectedEdge.source, selectedEdge.target]),
        edges: new Set([selectedEdge.id]),
      };
    }
    if (!selectedNodeId) return null;
    const nodes = new Set([selectedNodeId]);
    const edges = new Set();
    for (const e of graph.edges) {
      if (e.source === selectedNodeId || e.target === selectedNodeId) {
        nodes.add(e.source);
        nodes.add(e.target);
        edges.add(e.id);
      }
    }
    return { nodes, edges };
  }, [selectedEdge, selectedNodeId, graph.edges]);

  const q = search.trim().toLowerCase();
  const matchSet = useMemo(() => {
    if (!q) return null;
    const nodes = matchingItemIds(nodeIds, model.items, graph.edges, q);
    const edges = new Set();
    for (const e of graph.edges) {
      if (e.label?.toLowerCase().includes(q) || nodes.has(e.source) || nodes.has(e.target)) {
        edges.add(e.id);
      }
    }
    return { nodes, edges };
  }, [q, nodeIds, graph.edges, model.items]);

  const visibleNodes = useMemo(() => {
    const out = [];
    for (const n of allNodes) {
      if (n.data?.group && collapsedGroups.has(n.data.group)) continue;
      const dimmed =
        (matchSet && !matchSet.nodes.has(n.id)) || (focusSet && !focusSet.nodes.has(n.id));
      out.push({
        ...n,
        selected: n.id === selectedNodeId,
        data: { ...n.data, dimmed: Boolean(dimmed) },
      });
    }
    for (const g of graph.groups) {
      if (!collapsedGroups.has(g.id)) continue;
      const origin = groupOrigin(allNodes, g.id);
      if (!origin) continue;
      out.push({
        id: `${GROUP_PILL_PREFIX}${g.id}`,
        type: "collapsedGroup",
        position: origin,
        measured: pillSizes[`${GROUP_PILL_PREFIX}${g.id}`],
        data: {
          viewId,
          groupId: g.id,
          label: g.label,
          count: allNodes.filter((n) => n.data?.group === g.id).length,
          layout: graph.layout,
        },
      });
    }
    return out;
  }, [
    allNodes,
    pillSizes,
    collapsedGroups,
    graph.groups,
    graph.layout,
    matchSet,
    focusSet,
    selectedNodeId,
    viewId,
  ]);

  const nodeGroupMap = useMemo(() => {
    const m = new Map();
    for (const n of graph.nodes) {
      if (n.group) m.set(n.id, n.group);
    }
    return m;
  }, [graph.nodes]);

  const visibleEdges = useMemo(() => {
    const seen = new Set();
    const out = [];

    for (const e of graph.edges) {
      const sg = nodeGroupMap.get(e.source);
      const tg = nodeGroupMap.get(e.target);
      const source = sg && collapsedGroups.has(sg) ? `${GROUP_PILL_PREFIX}${sg}` : e.source;
      const target = tg && collapsedGroups.has(tg) ? `${GROUP_PILL_PREFIX}${tg}` : e.target;
      if (source === target) continue;

      const dedupKey = `${source}->${target}:${e.label}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const isSelected = selectedEdge?.id === e.id;
      const isFocused = Boolean(focusSet?.edges.has(e.id));
      const dimmed = (focusSet && !isFocused) || (matchSet && !matchSet.edges.has(e.id));
      const stroke = isFocused || e.style === "thick" ? "var(--accent)" : "var(--edge)";
      out.push({
        id: `${e.id}-${source}-${target}`,
        source,
        target,
        data: { edgeId: e.id },
        label: e.label || undefined,
        type: "default",
        selected: isSelected,
        animated: isSelected || (e.style === "dashed" && isFocused),
        interactionWidth: 18,
        markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 16, height: 16 },
        className: isSelected ? "is-selected-edge" : undefined,
        style: {
          stroke,
          strokeWidth: isSelected ? 3.2 : e.style === "thick" || isFocused ? 2.4 : 1.75,
          strokeDasharray: e.style === "dashed" ? "6 4" : undefined,
          opacity: dimmed ? 0.18 : 1,
        },
        labelStyle: {
          fill: "var(--edge-label)",
          fontSize: LABEL_FONT_SIZE,
          fontWeight: isSelected ? 700 : 500,
          opacity: dimmed ? 0.25 : 1,
        },
        labelBgStyle: { fill: "var(--surface)", fillOpacity: 0.9 },
        labelBgBorderRadius: 4,
      });
    }
    return out;
  }, [graph.edges, nodeGroupMap, collapsedGroups, selectedEdge, focusSet, matchSet]);

  const ownsSelection = Boolean(selectedNodeId || selectedEdge);

  return h(
    ReactFlow,
    {
      nodes: visibleNodes,
      edges: visibleEdges,
      nodeTypes: NODE_TYPES,
      edgeTypes: EDGE_TYPES,
      onNodesChange,
      onNodeClick: (_, node) => {
        if (node.type !== "collapsedGroup") selectItem(node.id);
      },
      onEdgeClick: (_, edge) => selectEdge(edge.data?.edgeId || edge.id),
      onPaneClick: () => {
        if (ownsSelection) clearSelection();
      },
      fitView: true,
      fitViewOptions: { padding: 0.16 },
      minZoom: 0.15,
      maxZoom: 2.2,
      proOptions: { hideAttribution: true },
    },
    h(Background, { color: "var(--canvas-dot)", gap: 22, size: 1.2 }),
    h(GroupBackdrops, {
      groups: graph.groups,
      onTranslateGroup: translateGroup,
      onToggleGroup: (gid) => toggleGroup(viewId, gid),
    }),
    h(Controls, { showInteractive: false }),
    focused
      ? h(MiniMap, {
          pannable: true,
          zoomable: true,
          nodeColor: "var(--accent)",
          maskColor: "color-mix(in srgb, var(--bg) 72%, transparent)",
        })
      : null,
  );
}

export function GraphView(props) {
  return h(ReactFlowProvider, null, h(EdgeLabelSpots, null, h(GraphCanvasInner, props)));
}

export function GraphBlock({ block, focused = false }) {
  const { canvasCmdRef } = useAtlas();
  return h(
    BlockFrame,
    {
      block,
      title: block.title,
      meta: `${block.nodes.length} nodes · ${block.edges.length} edges`,
      focused,
      bodyClassName: "atlas-graph-stage",
    },
    h(GraphView, { graph: block, focused, canvasCmdRef: focused ? canvasCmdRef : null }),
  );
}
