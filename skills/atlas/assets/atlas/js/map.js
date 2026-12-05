/*
 * The map view of a level page: its flowchart drawn with React Flow beside a details panel. A
 * box's own arrows stay lit and the rest fade; a box that opens a page is shown as a stacked card.
 * Mermaid subgraphs become structural frames. Boxes drag and the arrows follow; where they were put
 * is remembered for this page on this computer.
 */

import { frameShapes } from "./frames.js";
import { fitZoom, layoutLevel, READABLE_ZOOM } from "./layout.js";
import { item, linksOf, NODE_KINDS, parsePage, pathsOf, positionLines } from "./pages.js";
import { routeLevel } from "./routes.js";

const React = globalThis.React;
const h = React.createElement;
const RF = globalThis.ReactFlow;
const { createContext, Fragment, useContext, useEffect, useMemo, useRef, useState } = React;

/** A small level is drawn no larger than this at Fit. */
const MAX_FIT_ZOOM = 1.1;
/** Room kept round the fitted drawing and the overlays. */
const FIT_PAD = 10;
/** Text width at which an arrow's label wraps. */
const LABEL_WRAP = 124;

let nextMapId = 0;
const memoryLayouts = new Map();

function defaultEl(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value == null || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

/** Lightweight inline markdown renderer for standalone maps (no marked/server needed). */
function defaultPaintInline(node, markdown) {
  if (!markdown) return;
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (let m = re.exec(markdown); m; m = re.exec(markdown)) {
    if (m.index > last) node.append(document.createTextNode(markdown.slice(last, m.index)));
    if (m[1] !== undefined) node.append(defaultEl("code", null, m[1]));
    else if (m[2] !== undefined) node.append(defaultEl("strong", null, m[2]));
    else if (m[3] !== undefined) node.append(defaultEl("em", null, m[3]));
    else if (m[4] !== undefined) {
      const external = /^https?:\/\//i.test(m[5]);
      node.append(
        defaultEl(
          "a",
          {
            href: m[5],
            target: external ? "_blank" : null,
            rel: external ? "noreferrer" : null,
          },
          m[4],
        ),
      );
    }
    last = re.lastIndex;
  }
  if (last < markdown.length) node.append(document.createTextNode(markdown.slice(last)));
}

function defaultAdjustablePanel(host, _panel) {
  const wide = matchMedia("(min-width: 720px)");
  let width = 340;
  const grip = defaultEl("div", {
    class: "panel-grip",
    role: "separator",
    tabindex: "0",
    "aria-orientation": "vertical",
    "aria-label": "Resize the details panel",
    title: "Drag to resize; double-click to reset",
  });
  host.append(grip);
  const fit = (w) => Math.round(Math.max(240, Math.min(w, 720, host.clientWidth - 320)));
  function lay() {
    const on = wide.matches && host.clientWidth >= 720;
    const shown = fit(width);
    host.style.gridTemplateColumns = on ? `minmax(0, 1fr) ${shown}px` : "";
    grip.hidden = !on;
    grip.style.right = `${shown - 4}px`;
    grip.setAttribute("aria-valuenow", String(shown));
  }
  grip.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    grip.setPointerCapture(event.pointerId);
    host.classList.add("resizing");
  });
  grip.addEventListener("pointermove", (event) => {
    if (!grip.hasPointerCapture(event.pointerId)) return;
    width = fit(host.getBoundingClientRect().right - event.clientX);
    lay();
  });
  const drop = () => host.classList.remove("resizing");
  grip.addEventListener("pointerup", drop);
  grip.addEventListener("pointercancel", drop);
  grip.addEventListener("dblclick", () => {
    width = 340;
    lay();
  });
  grip.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: 16, ArrowRight: -16 }[event.key];
    if (!step) return;
    event.preventDefault();
    width = fit(fit(width) + step);
    lay();
  });
  const follow = () => lay();
  wide.addEventListener("change", follow);
  addEventListener("resize", follow);
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(follow) : null;
  observer?.observe(host);
  lay();
  return () => {
    wide.removeEventListener("change", follow);
    removeEventListener("resize", follow);
    observer?.disconnect();
  };
}

const parts = (label) => {
  const [name, ...role] = label.split(/<br\s*\/?>/);
  const text = (html) => html.replace(/<[^>]+>/g, "");
  return { name: text(name), role: text(role.join(" ")) };
};
const plain = (label) => parts(label).name;

/** Where the reader dragged this page's boxes: { id: { x, y } }, or {} (no storage, or nothing saved). */
function savedLayout(key) {
  if (memoryLayouts.has(key)) return memoryLayouts.get(key);
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function saveLayout(key, positions) {
  if (positions) memoryLayouts.set(key, positions);
  else memoryLayouts.delete(key);
  try {
    if (positions) localStorage.setItem(key, JSON.stringify(positions));
    else localStorage.removeItem(key);
  } catch {
    // Not remembered across reloads; memoryLayouts still keeps it for this visit.
  }
}

/**
 * The drawn size of an arrow's label, { width, height }, before it is drawn: layout and routing
 * need it to keep labels clear. The font and padding come from the label's own CSS.
 */
function labelMeasurer(el) {
  const context = document.createElement("canvas").getContext("2d");
  const styleOf = (className) => {
    const probe = el(
      "div",
      { class: className, style: "position:absolute;visibility:hidden" },
      "x",
    );
    document.body.append(probe);
    const s = getComputedStyle(probe);
    const px = (v) => Number.parseFloat(v) || 0;
    const style = {
      font: `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`,
      line: px(s.lineHeight),
      padX: px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth),
      padY: px(s.paddingTop) + px(s.paddingBottom) + px(s.borderTopWidth) + px(s.borderBottomWidth),
    };
    probe.remove();
    return style;
  };
  const styles = { step: styleOf("arrow-label is-step"), side: styleOf("arrow-label") };
  const cache = new Map();
  return (edge) => {
    const key = `${edge.step !== null}:${edge.label}`;
    if (cache.has(key)) return cache.get(key);
    const style = edge.step !== null ? styles.step : styles.side;
    context.font = style.font;
    const lines = [];
    for (const word of edge.label.split(/\s+/)) {
      const tried = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && context.measureText(tried).width <= LABEL_WRAP)
        lines[lines.length - 1] = tried;
      else lines.push(word);
    }
    const text = Math.max(...lines.map((l) => context.measureText(l).width));
    // Two pixels spare, so the browser's own wrapping never breaks a line the canvas kept whole.
    const size = {
      width: Math.ceil(text) + 2 + style.padX,
      height: Math.ceil(lines.length * style.line + style.padY),
    };
    cache.set(key, size);
    return size;
  };
}

/** The drawn width of a frame's label, which `.group-frame-label` sets in capitals and spaced letters. */
function titleMeasurer(el) {
  const context = document.createElement("canvas").getContext("2d");
  const probe = el("div", { class: "group-frame-label", style: "visibility:hidden" }, "x");
  const frame = el(
    "div",
    { class: "group-frame", style: "position:absolute;visibility:hidden" },
    probe,
  );
  document.body.append(frame);
  const s = getComputedStyle(probe);
  const font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const spacing = Number.parseFloat(s.letterSpacing) || 0;
  frame.remove();
  return (label) => {
    context.font = font;
    const text = label.toUpperCase();
    return context.measureText(text).width + spacing * text.length;
  };
}

/** What a box needs to draw itself that isn't in its node: the selection. */
const Selection = createContext({ selectedId: null, linked: new Set() });

// Arrows draw their own paths (routes.js); a box keeps one handle each way only because React Flow
// draws no edge without them.
const handles = () => [
  h(RF.Handle, { key: "in", type: "target", position: RF.Position.Top, isConnectable: false }),
  h(RF.Handle, { key: "out", type: "source", position: RF.Position.Bottom, isConnectable: false }),
];

function Box({ data, id }) {
  const { selectedId, linked } = useContext(Selection);
  const { node } = data;
  const { name, role } = parts(node.label);
  const state =
    selectedId === null
      ? ""
      : id === selectedId
        ? "is-selected"
        : linked.has(id)
          ? "is-linked"
          : "is-dim";
  return h(
    "div",
    {
      className: `card kind-${node.kind} ${data.opens ? "opens-page" : ""} ${state}`,
      title: data.opens ? "Opens its own page" : undefined,
    },
    ...handles(),
    h("div", { className: "card-label" }, name),
    role ? h("div", { className: "card-sub" }, role) : null,
  );
}

function Note({ data, id }) {
  const { selectedId, linked } = useContext(Selection);
  return h(
    "div",
    { className: `note-card ${selectedId !== null && !linked.has(id) ? "is-dim" : ""}` },
    ...handles(),
    parts(data.node.label).name,
  );
}

function Frame({ data }) {
  const { selectedId, linked } = useContext(Selection);
  const dim = selectedId !== null && !data.nodes.some((id) => linked.has(id) || id === selectedId);
  const fractured = data.fractured === true;
  return h(
    "div",
    {
      className: `group-frame ${fractured ? "is-fractured" : ""} ${dim ? "is-dim" : ""}`,
      "aria-hidden": true,
    },
    h(
      "div",
      {
        className: "group-frame-label",
        style: data.title && { left: data.title.x, top: data.title.y },
      },
      data.label,
    ),
    fractured &&
      data.members?.map((member) =>
        h("div", {
          key: member.id,
          className: "frame-member-outline",
          style: {
            left: member.x - 4,
            top: member.y - 4,
            width: member.w + 8,
            height: member.h + 8,
          },
        }),
      ),
  );
}

const nodeTypes = { box: Box, note: Note, frame: Frame };

function Arrow({ data, markerEnd, markerStart }) {
  if (!data.route) return null;
  const { d, label } = data.route;
  return h(
    Fragment,
    null,
    h(RF.BaseEdge, { path: d, markerEnd, markerStart, interactionWidth: 0 }),
    label &&
      h(
        RF.EdgeLabelRenderer,
        null,
        h(
          "div",
          {
            className: data.labelClass,
            style: {
              transform: `translate(${label.x}px, ${label.y}px)`,
              width: label.w,
              height: label.h,
            },
          },
          data.text,
        ),
      ),
  );
}

const edgeTypes = { arrow: Arrow };

/** The arrowheads every edge refers to by id, colored from tokens by CSS. */
function Markers({ prefix }) {
  const arrow = (className) =>
    h(
      "marker",
      {
        key: className,
        id: `${prefix}-${className}`,
        viewBox: "0 0 10 10",
        refX: 9,
        refY: 5,
        markerWidth: 7,
        markerHeight: 7,
        orient: "auto-start-reverse",
        markerUnits: "strokeWidth",
      },
      h("path", { d: "M0,0 L10,5 L0,10 Z", className }),
    );
  return h(
    "svg",
    { className: "marker-defs", "aria-hidden": true, width: 0, height: 0 },
    h("defs", null, arrow("arch-arrow"), arrow("arch-arrow-step")),
  );
}

/**
 * The room the map's overlays leave: how far each edge of the drawing is covered by the buttons,
 * the breadcrumb and the legend (read from the page as it is now, so a window of any size and an
 * opened legend both count). Overlays sit in corners, so each covers the full edge it hangs from.
 */
function freeArea(diagram) {
  const outer = diagram.getBoundingClientRect();
  const cover = { top: 0, bottom: 0 };
  for (const overlay of diagram.querySelectorAll(
    ".diagram-tools, .diagram-zoom, .react-flow__controls, .legend, .crumbs",
  )) {
    if (!overlay.checkVisibility()) continue;
    const r = overlay.getBoundingClientRect();
    if (r.top + r.height / 2 < outer.top + outer.height / 2)
      cover.top = Math.max(cover.top, r.bottom - outer.top);
    else cover.bottom = Math.max(cover.bottom, outer.bottom - r.top);
  }
  const top = cover.top + FIT_PAD;
  return {
    x: 0,
    y: top,
    width: outer.width,
    height: Math.max(1, outer.height - top - cover.bottom - FIT_PAD),
  };
}

/**
 * Fit the whole level in the free area (Fit button), or, when that would drop below a readable
 * zoom (`readable: true`), open at READABLE_ZOOM showing the start of the level: on each axis the
 * layout is centered if it fits and otherwise starts at the free area's edge; when `focus` (the first
 * box of the numbered path) isn't then visible, it moves to bring `focus` to the leading edge, never
 * past the layout's far end. A page with no numbered path opens at its top-left.
 */
function fitLevel(flow, bounds, diagram, options = {}) {
  const free = diagram && freeArea(diagram);
  if (!bounds || !free?.width) return;
  const { readable = false, focus = null, ...viewportOptions } = options;
  const fit = fitZoom(bounds, free);
  if (readable && fit < READABLE_ZOOM) {
    const zoom = READABLE_ZOOM;
    const offset = (start, end, freeStart, freeSize, focusStart, focusSize) => {
      if ((end - start) * zoom <= freeSize - 2 * FIT_PAD)
        return freeStart + (freeSize - (end - start) * zoom) / 2 - start * zoom;
      const fromStart = freeStart + FIT_PAD - start * zoom;
      if (
        focusStart == null ||
        (focusStart + focusSize) * zoom + fromStart <= freeStart + freeSize - FIT_PAD
      )
        return fromStart;
      // Bring the focus in, but never past the layout's far end (step 1 sits there on RL/BT pages).
      const toEnd = freeStart + freeSize - FIT_PAD - end * zoom;
      return Math.max(freeStart + FIT_PAD - focusStart * zoom, toEnd);
    };
    const x = offset(bounds.x0, bounds.x1, free.x, free.width, focus?.x, focus?.w);
    const y = offset(bounds.y0, bounds.y1, free.y, free.height, focus?.y, focus?.h);
    flow.setViewport({ x, y, zoom }, viewportOptions);
    return;
  }
  const zoom = Math.min(fit, MAX_FIT_ZOOM);
  const [w, hgt] = [(bounds.x1 - bounds.x0) * zoom, (bounds.y1 - bounds.y0) * zoom];
  const x = free.x + (free.width - w) / 2;
  const y = free.y + (free.height - hgt) / 2;
  flow.setViewport({ x: x - bounds.x0 * zoom, y: y - bounds.y0 * zoom, zoom }, viewportOptions);
}

function zoomToRect(flow, rect, area, zoom = 1.35, options = {}) {
  if (!rect || !area.width) return;
  flow.setViewport(
    {
      x: area.width / 2 - (rect.x + rect.w / 2) * zoom,
      y: area.height / 2 - (rect.y + rect.h / 2) * zoom,
      zoom,
    },
    options,
  );
}

function icon(d) {
  return h(
    "svg",
    {
      viewBox: "0 0 24 24",
      width: 15,
      height: 15,
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.85,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    h("path", { d }),
  );
}

function Flow({
  page,
  layoutKey,
  markerPrefix,
  selectedId,
  onChoose,
  labelSize,
  titleWidth,
  diagram,
  transition,
  arrangement,
  fullscreen,
  panelToggle,
}) {
  const { nodes: sourceNodes, frames = [], edges: sourceEdges, noteLinks } = page.mermaid;
  const flow = RF.useReactFlow();
  // The legend's "Save layout" / "Copy box positions" reads the boxes where they are now.
  arrangement.current = () =>
    new Map(
      flow
        .getNodes()
        .filter((n) => n.type !== "frame")
        .map((n) => [n.id, n.position]),
    );
  const initial = useMemo(
    () => [
      ...frames.map((frame) => ({
        id: `frame:${frame.id}`,
        type: "frame",
        position: { x: 0, y: 0 },
        data: { id: frame.id, label: frame.label, nodes: frame.nodes },
        draggable: false,
        selectable: false,
        focusable: false,
        style: { visibility: "hidden" },
      })),
      ...sourceNodes.map((node) => ({
        id: node.id,
        type: node.kind === "note" ? "note" : "box",
        position: { x: 0, y: 0 },
        data: {
          node,
          opens: Boolean(
            page.sections.find((s) => s.id === node.id)?.items.some((it) => it.key === "Opens"),
          ),
        },
        style: { visibility: "hidden" },
      })),
    ],
    [sourceNodes, frames],
  );
  const [nodes, setNodes, onNodesChange] = RF.useNodesState(initial);
  const area = RF.useStore(
    (state) => ({ width: state.width, height: state.height }),
    (a, b) => a.width === b.width && a.height === b.height,
  );
  const measured = RF.useNodesInitialized();
  // Laid out once on mount and per Reset; drags and resizes never re-run layout.
  const [placement, setPlacement] = useState({ laid: -1, reset: 0 });
  const [layoutError, setLayoutError] = useState(null);
  const laidOut = placement.laid === placement.reset;
  const areaNow = useRef(area);
  areaNow.current = area;

  useEffect(() => {
    if (!measured || laidOut) return;
    let cancelled = false;
    setLayoutError(null);
    const sizes = new Map(flow.getNodes().map((n) => [n.id, n.measured]));
    const authored = new Map(page.mermaid.positions.map(({ id, x, y }) => [id, { x, y }]));
    const saved = savedLayout(layoutKey);
    const useSaved = sourceNodes.every(
      (n) => Number.isFinite(saved[n.id]?.x) && Number.isFinite(saved[n.id]?.y),
    );
    layoutLevel({
      nodes: sourceNodes,
      frames,
      edges: sourceEdges,
      noteLinks,
      direction: page.mermaid.direction,
      sizes,
      labelSize,
      authored,
    })
      .then(({ positions, frames: layoutFrames }) => {
        if (cancelled) return;
        setNodes((current) =>
          current.map((n) => {
            if (n.type === "frame") {
              const frame = layoutFrames.get(n.data.id);
              return {
                ...n,
                position: frame ? { x: frame.x, y: frame.y } : n.position,
                style: frame ? { width: frame.w, height: frame.h } : {},
              };
            }
            return {
              ...n,
              position: useSaved ? saved[n.id] : positions.get(n.id),
              style: {},
            };
          }),
        );
        setPlacement((p) => ({ ...p, laid: p.reset }));
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Atlas layout failed:", error);
        setLayoutError(error?.message || "Could not lay out this diagram.");
      });
    return () => {
      cancelled = true;
    };
  }, [
    measured,
    laidOut,
    flow,
    page,
    sourceNodes,
    frames,
    sourceEdges,
    noteLinks,
    layoutKey,
    setNodes,
    labelSize,
  ]);

  const linked = useMemo(() => {
    const ids = new Set();
    for (const e of sourceEdges)
      if (e.from === selectedId || e.to === selectedId) ids.add(e.from).add(e.to);
    for (const l of noteLinks)
      if (l.from === selectedId || l.to === selectedId) ids.add(l.from).add(l.to);
    return ids;
  }, [sourceEdges, noteLinks, selectedId]);

  const touches = (e) => selectedId !== null && (e.from === selectedId || e.to === selectedId);
  const rects = useMemo(
    () =>
      laidOut &&
      new Map(
        nodes
          .filter((n) => n.type !== "frame")
          .map((n) => [
            n.id,
            { x: n.position.x, y: n.position.y, w: n.measured.width, h: n.measured.height },
          ]),
      ),
    [laidOut, nodes],
  );
  const frameRects = useMemo(() => {
    if (!laidOut || !rects) return new Map();
    const notes = new Set(
      sourceNodes.filter((node) => node.kind === "note").map((node) => node.id),
    );
    return frameShapes(frames, rects, titleWidth, notes);
  }, [laidOut, frames, rects, sourceNodes, titleWidth]);
  // One routing serves every selection: choosing a box changes which labels show, never where arrows run.
  const routes = useMemo(
    () =>
      rects && routeLevel({ rects, frames: frameRects, edges: sourceEdges, noteLinks, labelSize }),
    [rects, frameRects, sourceEdges, noteLinks, labelSize],
  );
  const bounds = useRef(null);
  bounds.current = routes?.bounds;
  const rectsNow = useRef(rects);
  rectsNow.current = rects;

  useEffect(() => {
    if (!laidOut) return;
    let timer;
    const firstStep = sourceEdges.filter((e) => e.step !== null).sort((a, b) => a.step - b.step)[0];
    const focus = firstStep ? (rectsNow.current?.get(firstStep.from) ?? null) : null;
    const frame = requestAnimationFrame(() => {
      const area = areaNow.current;
      const transitionRect = transition?.box && rectsNow.current?.get(transition.box);
      if (
        transitionRect &&
        transition.direction === "up" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        zoomToRect(flow, transitionRect, area, 1.45);
        timer = setTimeout(
          () => fitLevel(flow, bounds.current, diagram, { duration: 420, readable: true, focus }),
          80,
        );
        return;
      }
      if (
        transition?.direction === "down" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        zoomToRect(
          flow,
          transitionRect ?? {
            x: bounds.current.x0,
            y: bounds.current.y0,
            w: bounds.current.x1 - bounds.current.x0,
            h: bounds.current.y1 - bounds.current.y0,
          },
          area,
          transitionRect ? 1.45 : 1.5,
        );
        timer = setTimeout(
          () => fitLevel(flow, bounds.current, diagram, { duration: 420, readable: true, focus }),
          80,
        );
        return;
      }
      fitLevel(flow, bounds.current, diagram, { readable: true, focus });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [laidOut, placement.reset, sourceEdges, flow, diagram]);

  const renderedNodes = useMemo(
    () =>
      nodes.map((node) => {
        if (node.type !== "frame") return node;
        const frame = frameRects.get(node.data.id);
        return frame
          ? {
              ...node,
              position: { x: frame.x, y: frame.y },
              data: {
                ...node.data,
                fractured: frame.fractured,
                members: frame.members,
                title: { x: frame.title.x - frame.x, y: frame.title.y - frame.y },
              },
              style: { width: frame.w, height: frame.h },
            }
          : node;
      }),
    [nodes, frameRects],
  );

  useEffect(() => {
    const cleanFrames = () =>
      diagram.querySelectorAll(".react-flow__node-frame").forEach((node) => {
        node.tabIndex = -1;
        node.setAttribute("aria-hidden", "true");
      });
    const frame = requestAnimationFrame(cleanFrames);
    return () => cancelAnimationFrame(frame);
  }, [renderedNodes, diagram]);

  const edges = useMemo(
    () => [
      ...sourceEdges.map((edge, i) => {
        const step = edge.step !== null;
        const marker = `${markerPrefix}-${step ? "arch-arrow-step" : "arch-arrow"}`;
        return {
          id: `e${i}`,
          type: "arrow",
          source: edge.from,
          target: edge.to,
          data: {
            route: routes && {
              ...routes.arrows[i],
              label: selectedId === null || touches(edge) ? routes.arrows[i].label : null,
            },
            text: edge.label,
            labelClass: `arrow-label ${step ? "is-step" : ""}`,
          },
          className: [
            "edge",
            step ? "is-step" : "",
            edge.handedIn ? "is-handed-in" : "",
            touches(edge) ? "is-lit" : "",
            selectedId !== null && !touches(edge) ? "is-faded" : "",
          ].join(" "),
          markerEnd: marker,
          markerStart: edge.both ? marker : undefined,
          focusable: false,
          selectable: false,
        };
      }),
      ...noteLinks.map((l, i) => ({
        id: `n${i}`,
        type: "arrow",
        source: l.from,
        target: l.to,
        data: { route: routes && { d: routes.links[i].d, label: null } },
        className: `edge note-link ${selectedId !== null && !linked.has(l.from) && !linked.has(l.to) ? "is-faded" : ""}`,
        focusable: false,
        selectable: false,
      })),
    ],
    [sourceEdges, noteLinks, selectedId, linked, routes],
  );

  const reset = () => {
    saveLayout(layoutKey, null);
    setLayoutError(null);
    setPlacement((p) => ({ ...p, reset: p.reset + 1 }));
  };

  return h(
    Selection.Provider,
    { value: { selectedId, linked } },
    h(
      RF.ReactFlow,
      {
        nodes: renderedNodes,
        edges,
        nodeTypes,
        edgeTypes,
        onNodesChange,
        onNodeClick: (_, node) => node.type === "box" && onChoose(node.id),
        onNodeDragStop: () =>
          saveLayout(
            layoutKey,
            Object.fromEntries(
              flow
                .getNodes()
                .filter((n) => n.type !== "frame")
                .map((n) => [n.id, n.position]),
            ),
          ),
        onPaneClick: () => onChoose(null),
        nodesDraggable: true,
        nodesConnectable: false,
        elementsSelectable: false,
        minZoom: 0.15,
        maxZoom: 2,
        proOptions: { hideAttribution: true },
        "aria-label": `${page.title} diagram`,
      },
      h(RF.Background, { variant: RF.BackgroundVariant.Dots, gap: 20, size: 1 }),
      layoutError && h("div", { className: "diagram-error", role: "alert" }, layoutError),
      h(
        RF.Panel,
        { position: "bottom-right", className: "diagram-zoom" },
        h(
          "button",
          {
            type: "button",
            className: "icon-button",
            onClick: () => flow.zoomIn({ duration: 180 }),
            "aria-label": "Zoom in",
            title: "Zoom in",
          },
          icon("M12 5v14M5 12h14"),
        ),
        h(
          "button",
          {
            type: "button",
            className: "icon-button",
            onClick: () => flow.zoomOut({ duration: 180 }),
            "aria-label": "Zoom out",
            title: "Zoom out",
          },
          icon("M5 12h14"),
        ),
      ),
      h(
        RF.Panel,
        { position: "top-right", className: "diagram-tools" },
        h(
          "button",
          {
            type: "button",
            className: "icon-button",
            onClick: () => fitLevel(flow, bounds.current, diagram),
            "aria-label": "Fit to view",
            title: "Fit to view",
          },
          icon(
            "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2",
          ),
        ),
        h(
          "button",
          {
            type: "button",
            className: "icon-button",
            onClick: reset,
            "aria-label": "Reset layout",
            title: "Reset box positions",
          },
          icon("M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"),
        ),
        fullscreen &&
          h(
            "button",
            {
              type: "button",
              className: "icon-button",
              onClick: fullscreen.toggle,
              "data-atlas-fullscreen": "",
              "aria-pressed": String(Boolean(fullscreen.active)),
              "aria-label": fullscreen.active ? "Exit full screen" : "Full screen",
              title: fullscreen.active ? "Exit full screen (Esc)" : "Full screen",
            },
            fullscreen.active
              ? icon("M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7")
              : icon("M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"),
          ),
        panelToggle &&
          h(
            "button",
            {
              type: "button",
              className: "icon-button",
              onClick: panelToggle.toggle,
              "aria-pressed": String(Boolean(panelToggle.open)),
              "aria-label": panelToggle.open ? "Hide details" : "Show details",
              title: panelToggle.open ? "Hide details" : "Show details",
            },
            icon(
              "M18 3H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h12a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3ZM15 3v18",
            ),
          ),
      ),
    ),
  );
}

/**
 * Mounts the map of `page` (parsed, at repo `path`) into `host`. `nav.go(hash)` opens another
 * route; `nav.replace(hash)` changes the address without a history entry. Returns { select(id), dispose() }.
 */
export function createMap(
  host,
  { page, path = "", nav, screens, transition, crumbs, fullscreen, env = {} },
) {
  const el = env.el ?? defaultEl;
  const paintInline = env.paintInline ?? defaultPaintInline;
  const pathLink = env.pathLink ?? ((p) => el("code", { class: "path" }, p));
  const resolveRoute =
    env.route ?? ((_from, href) => ({ href, external: /^https?:\/\//i.test(href) }));
  const storageKey = env.storageKey ?? ((name) => `atlas-map:${location.pathname}:${name}`);
  const adjustablePanel = env.adjustablePanel ?? defaultAdjustablePanel;
  const showPanel = env.showPanel ?? (() => setPanelOpen(true));
  const shotCrop = env.shotCrop ?? null;
  const shotView = env.shotView ?? null;
  const openLabel = env.openLabel ?? null;
  const canSave = typeof env.savePositions === "function" && Boolean(path);
  let saveTimer = null;

  const markerPrefix = `atlas-m${++nextMapId}`;
  const layoutKey = `${storageKey("layout-v2")}:${path || page.title || markerPrefix}`;
  let selected = null;
  const canvas = el("div", { class: "canvas" });
  const diagram = el("div", { class: "diagram" });
  const panel = el("aside", { class: "panel", "aria-label": "Selected box" });
  canvas.append(diagram);
  host.replaceChildren(canvas, panel);
  const disposePanel = adjustablePanel(host, panel);

  const flowHost = el("div", { class: "flow" });
  diagram.append(...[flowHost, crumbs, legend()].filter(Boolean));
  const root = globalThis.ReactDOM.createRoot(flowHost);
  const arrangement = { current: null };
  const labelSize = labelMeasurer(el);
  const titleWidth = titleMeasurer(el);
  let fsState = fullscreen
    ? { active: Boolean(fullscreen.active), toggle: fullscreen.toggle }
    : null;
  let panelOpen = env.panelOpen !== false;
  host.classList.toggle("is-panel-hidden", !panelOpen);
  const setPanelOpen = (next) => {
    next = Boolean(next);
    if (panelOpen === next) return;
    panelOpen = next;
    host.classList.toggle("is-panel-hidden", !panelOpen);
    drawn();
  };
  // A host with its own panel (the viewer) hands in its toggle; a starter's panel is the map's own.
  const panelToggle =
    env.panelToggle === false
      ? null
      : env.panelToggle
        ? {
            get open() {
              return env.panelToggle.open;
            },
            toggle: () => {
              env.panelToggle.toggle();
              drawn();
            },
          }
        : {
            get open() {
              return panelOpen;
            },
            toggle: () => setPanelOpen(!panelOpen),
          };
  const drawn = () => {
    root.render(
      h(
        RF.ReactFlowProvider,
        null,
        h(Markers, { prefix: markerPrefix }),
        h(Flow, {
          page,
          layoutKey,
          markerPrefix,
          selectedId: selected,
          onChoose: choose,
          labelSize,
          titleWidth,
          diagram,
          transition,
          arrangement,
          fullscreen: fsState,
          panelToggle,
        }),
      ),
    );
  };

  function legend() {
    const kinds = NODE_KINDS.filter((kind) => page.mermaid?.nodes.some((n) => n.kind === kind));
    const summary = el("summary", { "aria-label": "Legend", title: "Legend & box positions" });
    summary.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>';
    return el(
      "details",
      { class: "legend" },
      summary,
      el(
        "p",
        { class: "legend-how" },
        el("strong", null, "How to read this: "),
        "follow numbered arrows in order; thin arrows are side paths. Select a box for detail. Drag boxes to move them.",
      ),
      el(
        "ul",
        null,
        kinds.map((kind) => el("li", null, el("span", { class: `swatch kind-${kind}` }), kind)),
        el("li", null, el("span", { class: "open-swatch" }), "opens a page"),
      ),
      el(
        "button",
        {
          type: "button",
          class: "text-button legend-copy",
          title: canSave
            ? "Save the current box positions into this page's Mermaid block"
            : "Copy the boxes' positions as lines to paste into this page's Mermaid block",
          onclick: canSave ? savePositionsToFile : copyPositions,
        },
        canSave ? "Save layout" : "Copy box positions",
      ),
    );
  }

  async function savePositionsToFile(event) {
    const button = event.currentTarget;
    const positions = arrangement.current?.();
    if (!positions?.size) return;
    if (saveTimer) clearTimeout(saveTimer);
    button.classList.remove("is-error");
    button.disabled = true;
    button.textContent = "Saving…";
    try {
      await env.savePositions(path, positions);
      saveLayout(layoutKey, null);
      button.title = "Save the current box positions into this page's Mermaid block";
      button.textContent = "Saved";
      saveTimer = setTimeout(() => {
        button.textContent = "Save layout";
      }, 1500);
    } catch (error) {
      button.classList.add("is-error");
      button.title = error?.message ?? String(error);
      button.textContent = "Save failed";
      saveTimer = setTimeout(() => {
        button.classList.remove("is-error");
        button.title = "Save the current box positions into this page's Mermaid block";
        button.textContent = "Save layout";
      }, 3000);
    } finally {
      button.disabled = false;
    }
  }

  async function copyPositions(event) {
    const button = event.currentTarget;
    const text = positionLines(arrangement.current());
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Without a secure page the clipboard API is absent; the old route still copies.
      const area = el("textarea", { style: "position:fixed;opacity:0" });
      area.value = text;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    button.textContent = "Copied";
    setTimeout(() => {
      button.textContent = "Copy box positions";
    }, 1500);
  }

  /** A click on a box: a box with Opens goes to that page, any other box is selected (and put in the address). */
  function choose(id) {
    const opens = id && opensOf(id);
    if (opens && nav?.go) return nav.go(opens, { transition: { direction: "down", box: id } });
    nav?.replace?.(
      id ? `${location.hash.split("/")[0]}/${encodeURIComponent(id)}` : location.hash.split("/")[0],
    );
    if (id) showPanel();
    select(id);
  }

  function opensOf(id) {
    const section = page.sections.find((s) => s.id === id);
    const raw = item(section, "Opens")?.value ?? "";
    if (!raw) return null;
    const link = linksOf(raw)[0];
    if (link) return resolveRoute(path, link.href)?.href ?? link.href;
    return raw.trim() || null;
  }

  // ---- The panel ----

  function select(id) {
    selected = id;
    drawn();
    panel.replaceChildren(id ? boxPanel(id) : overview());
    panel.scrollTop = 0;
  }

  function paragraph(markdown, className) {
    const p = el("p", { class: className });
    paintInline(p, markdown, path);
    return p;
  }

  /** Nothing selected: the boxes of this page, each with its one-line role, as a way in. */
  function overview() {
    return el(
      "div",
      { class: "panel-body" },
      el(
        "div",
        { class: "panel-intro" },
        el("h1", null, page.title, page.view && el("span", { class: "view-kind" }, page.view)),
        paragraph(page.intro, "panel-description"),
      ),
      el("h2", null, "Boxes on this page"),
      el(
        "ul",
        { class: "box-list" },
        page.mermaid.nodes
          .filter((n) => n.kind !== "note")
          .map((n) => {
            const section = page.sections.find((s) => s.id === n.id);
            return el(
              "li",
              null,
              el(
                "button",
                { type: "button", class: "link-button", onclick: () => choose(n.id) },
                plain(n.label),
              ),
              section?.paragraphs[0] && paragraph(section.paragraphs[0], "sub-line"),
            );
          }),
      ),
    );
  }

  function boxPanel(id) {
    const section = page.sections.find((s) => s.id === id);
    const node = page.mermaid.nodes.find((n) => n.id === id);
    if (!section || !node)
      return el(
        "div",
        { class: "panel-body" },
        el("p", { class: "doc-note" }, `No box "${id}" on this page.`),
      );
    const [sub, ...about] = section.paragraphs;
    const value = (key) => item(section, key)?.value;
    const paths = pathsOf(value("Paths") ?? "");
    return el("div", { class: "panel-body" }, [
      el(
        "button",
        { type: "button", class: "link-button back", onclick: () => choose(null) },
        "← All boxes",
      ),
      el(
        "div",
        { class: "panel-head" },
        el("h2", null, plain(node.label)),
        el("span", { class: `chip kind-${node.kind}` }, node.kind),
      ),
      sub && paragraph(sub, "sub"),
      ...about.map((text) => paragraph(text)),
      value("Shot") && shotCrop?.(screens, value("Shot")),
      ...section.items
        .filter((it) => it.key === "Breaks" || it.key === "Drift")
        .map((it) =>
          el(
            "div",
            { class: `callout is-${it.key.toLowerCase()}` },
            el(
              "strong",
              null,
              it.key === "Breaks" ? "Breaks a rule: " : "Docs and code disagree: ",
            ),
            inline(it.value),
          ),
        ),
      paths.length
        ? el(
            "section",
            null,
            el("h3", null, "Paths"),
            el(
              "ul",
              { class: "paths" },
              paths.map((p) => el("li", null, pathLink(p))),
            ),
          )
        : null,
      value("Keys") &&
        el("section", null, el("h3", null, "Keys it holds"), paragraph(value("Keys"))),
      links("Machines", value("Machines")),
      links("Docs", value("Docs")),
      connections(id),
      value("Shot") && shotView?.(screens, value("Shot")),
      links("See", value("See")),
      opensSection(id, value("Opens")),
    ]);
  }

  function opensSection(id, value) {
    if (!value) return null;
    const list = linksOf(value);
    if (list.length) return links("Opens", value);
    const target = value.trim();
    if (!target || !nav?.go) return null;
    const label = openLabel?.(target) ?? target;
    return el(
      "section",
      null,
      el("h3", null, "Opens"),
      el(
        "button",
        {
          type: "button",
          class: "link-button",
          onclick: () => nav.go(target, { transition: { direction: "down", box: id } }),
        },
        `Open ${label} →`,
      ),
    );
  }

  function inline(markdown) {
    const span = el("span");
    paintInline(span, markdown, path);
    return span;
  }

  function links(heading, value) {
    const list = linksOf(value ?? "");
    if (!list.length) return null;
    return el(
      "section",
      null,
      el("h3", null, heading),
      el(
        "ul",
        null,
        list.map((l) => {
          const to = resolveRoute(path, l.href);
          return el(
            "li",
            null,
            el(
              "a",
              {
                href: to?.href ?? l.href,
                target: to?.external ? "_blank" : null,
                rel: to?.external ? "noreferrer" : null,
              },
              l.label,
            ),
          );
        }),
      ),
    );
  }

  function connections(id) {
    const { nodes, edges } = page.mermaid;
    const label = (nid) => plain(nodes.find((n) => n.id === nid)?.label ?? nid);
    const rows = [];
    for (const e of edges) {
      if (e.from !== id && e.to !== id) continue;
      const other = e.from === id ? e.to : e.from;
      const arrow = e.both
        ? "↔"
        : e.from === id
          ? e.handedIn
            ? "⇢"
            : "→"
          : e.handedIn
            ? "⇠"
            : "←";
      rows.push(
        el(
          "li",
          null,
          `${arrow} `,
          el(
            "button",
            { type: "button", class: "link-button", onclick: () => choose(other) },
            label(other),
          ),
          el("div", { class: "edge-label" }, e.label),
        ),
      );
    }
    return rows.length
      ? el("section", null, el("h3", null, "Arrows"), el("ul", { class: "edges" }, rows))
      : null;
  }

  drawn();
  select(null);

  return {
    select(id) {
      if (id !== selected) select(id);
    },
    setFullscreen(active) {
      if (!fsState) return;
      fsState = { ...fsState, active: Boolean(active) };
      drawn();
    },
    setPanelOpen,
    dispose() {
      disposePanel();
      root.unmount();
    },
  };
}

// ---- Shared map navigation & fullscreen host ----

let activeFullscreen = null;
let fullscreenEscWired = false;

function wireFullscreenEsc() {
  if (fullscreenEscWired) return;
  fullscreenEscWired = true;
  // Window bubble phase runs after document-level modal/palette/lightbox Esc handlers.
  addEventListener("keydown", (event) => {
    if (
      event.key !== "Escape" ||
      event.defaultPrevented ||
      !activeFullscreen ||
      !activeFullscreen.esc ||
      event.target?.closest?.("dialog, [role='dialog']")
    ) {
      return;
    }
    event.preventDefault();
    activeFullscreen.set(false);
  });
}

/**
 * Coordinates full-screen state across a page: at most one host is full screen at a time,
 * focus returns to the trigger on exit, and Esc exits unless a dialog or document handler consumed it.
 */
export function createFullscreen({ target, bodyClass = null, onChange = null, esc = true } = {}) {
  wireFullscreenEsc();
  let active = false;
  let returnFocus = null;
  const listeners = new Set();
  if (onChange) listeners.add(onChange);

  function set(next) {
    next = Boolean(next);
    if (active === next) return;
    if (next) {
      returnFocus = document.activeElement;
      if (activeFullscreen && activeFullscreen !== api) activeFullscreen.set(false);
    }
    active = next;
    target?.classList.toggle("is-fullscreen", next);
    if (bodyClass) document.body.classList.toggle(bodyClass, next);
    activeFullscreen = next ? api : null;
    for (const fn of listeners) fn(next);
    if (!next) {
      // A drill-down unmounts the trigger, and a click in Safari never focuses it.
      const focusTarget =
        returnFocus?.isConnected && returnFocus !== document.body
          ? returnFocus
          : target?.querySelector("[data-atlas-fullscreen]");
      returnFocus = null;
      if (focusTarget && typeof focusTarget.focus === "function") {
        focusTarget.focus({ preventScroll: true });
      }
    }
  }

  const api = {
    get active() {
      return active;
    },
    esc,
    set,
    toggle: () => set(!active),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    dispose() {
      if (active) set(false);
      listeners.clear();
    },
  };
  return api;
}

/** Parses every `<script type="text/atlas-map">` under `root` into a Map of id -> { id, title, caption, page }. */
export function parseMapScripts(root = document) {
  const pages = new Map();
  for (const script of root.querySelectorAll('script[type="text/atlas-map"]')) {
    const id = script.dataset.id;
    if (!id) continue;
    const title = script.dataset.title || id;
    const caption = script.dataset.caption || "";
    const raw = script.textContent.trim();
    const text = raw.startsWith("# ")
      ? raw
      : `# ${title}\n\n${caption ? `${caption}\n\n` : ""}${raw}`;
    const page = parsePage(text);
    if (page.problems.length) {
      console.warn(`Map "${id}" parse notes:`, page.problems);
    }
    pages.set(id, { id, title: page.title || title, caption, page });
  }
  return pages;
}

/**
 * Mounts an interactive map host into `host` over `pages` (Map or plain object of id -> { title?, page }),
 * owning the drill-down trail, overlay breadcrumbs, parent-box lookup for zoom-out transitions,
 * single-active full screen with focus return, and Esc handling.
 */
export function mountMaps(host, pages, rootId, options = {}) {
  const pageMap = pages instanceof Map ? pages : new Map(Object.entries(pages ?? {}));
  const pageEntry = (id) => {
    const entry = pageMap.get(id);
    return entry?.page ? entry : null;
  };
  if (!host) return null;
  if (rootId && !pageEntry(rootId) && !options.lazy) return null;

  let trail = rootId && pageEntry(rootId) ? [rootId] : [];
  let currentMap = null;
  let mounted = false;

  let fs = null;
  let ownsFullscreen = false;
  let unsubFs = null;

  if (options.fullscreen !== false) {
    if (options.fullscreen && typeof options.fullscreen.set === "function") {
      fs = options.fullscreen;
      unsubFs = fs.subscribe((next) => currentMap?.setFullscreen(next));
    } else {
      const target = options.fullscreenTarget ?? host.closest?.(".map-frame") ?? host;
      const bodyClass =
        options.fullscreenBodyClass === undefined
          ? "has-fullscreen-map"
          : options.fullscreenBodyClass;
      fs = createFullscreen({
        target,
        bodyClass,
        onChange(next) {
          currentMap?.setFullscreen(next);
        },
      });
      ownsFullscreen = true;
    }
  }

  function findParentBox(parentId, childId) {
    const parent = pageEntry(parentId)?.page;
    if (!parent) return null;
    const section = parent.sections.find((s) =>
      s.items.some((it) => it.key === "Opens" && it.value.trim() === childId),
    );
    return section?.id ?? null;
  }

  function pathTo(targetId) {
    if (!rootId || !pageEntry(rootId) || !pageEntry(targetId)) return null;
    if (targetId === rootId) return [rootId];
    const visited = new Set([rootId]);
    const queue = [[rootId]];
    while (queue.length) {
      const path = queue.shift();
      const page = pageEntry(path.at(-1))?.page;
      if (!page) continue;
      for (const s of page.sections) {
        const opens = s.items.find((it) => it.key === "Opens")?.value?.trim();
        if (!opens || !pageEntry(opens) || visited.has(opens)) continue;
        const next = [...path, opens];
        if (opens === targetId) return next;
        visited.add(opens);
        queue.push(next);
      }
    }
    return null;
  }

  function buildCrumbs() {
    if (options.crumbs === false || trail.length < 2) return null;
    const nav = document.createElement("nav");
    nav.className = "crumbs";
    nav.setAttribute("aria-label", "Map breadcrumb");
    trail.forEach((id, index) => {
      if (index > 0) {
        const sep = document.createElement("span");
        sep.setAttribute("aria-hidden", "true");
        sep.textContent = "›";
        nav.append(sep);
      }
      const label = pageEntry(id)?.title || id;
      if (index === trail.length - 1) {
        const span = document.createElement("span");
        span.setAttribute("aria-current", "page");
        span.textContent = label;
        nav.append(span);
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = label;
        btn.addEventListener("click", () => {
          const box = findParentBox(trail[index], trail[index + 1]);
          openTrail(trail.slice(0, index + 1), { direction: "up", box });
        });
        nav.append(btn);
      }
    });
    return nav;
  }

  function openTrail(nextTrail, transition, selectBoxId = null) {
    if (!nextTrail?.length) return;
    const currentId = nextTrail.at(-1);
    const entry = pageEntry(currentId);
    if (!entry) return;
    trail = [...nextTrail];
    currentMap?.dispose();
    const env = {
      openLabel: (id) => pageEntry(id)?.title ?? id,
      ...(options.panelOpen !== undefined ? { panelOpen: options.panelOpen } : {}),
      ...(typeof options.env === "function" ? options.env() : options.env),
    };
    currentMap = createMap(host, {
      page: entry.page,
      path: currentId,
      crumbs: buildCrumbs(),
      transition,
      fullscreen: fs
        ? {
            active: fs.active,
            toggle: () => fs.toggle(),
          }
        : null,
      nav: {
        go: (target, opts) => {
          if (options.onOpen?.(target, opts) === true) return;
          if (!pageEntry(target)) return;
          const idx = trail.indexOf(target);
          const next = idx >= 0 ? trail.slice(0, idx + 1) : [...trail, target];
          openTrail(next, opts?.transition);
        },
        replace: options.replace,
      },
      env,
    });
    mounted = true;
    if (selectBoxId) currentMap.select(selectBoxId);
    options.onNavigate?.([...trail], { transition, selectBoxId });
  }

  function open(targetId, { transition, selectBoxId = null, trail: explicitTrail } = {}) {
    const targetTrail =
      explicitTrail ?? pathTo(targetId) ?? (pageEntry(targetId) ? [targetId] : null);
    if (!targetTrail) return false;
    if (mounted && currentMap && trail.at(-1) === targetId && !transition) {
      currentMap.select(selectBoxId);
    } else {
      openTrail(targetTrail, transition, selectBoxId);
    }
    return true;
  }

  const api = {
    get currentId() {
      return trail.at(-1) ?? null;
    },
    get isFullscreen() {
      return Boolean(fs?.active);
    },
    findParentBox,
    owns: (id) => Boolean(pathTo(id)),
    open,
    openTrail,
    select(boxId) {
      currentMap?.select(boxId);
    },
    setFullscreen(next) {
      fs?.set(next);
    },
    setPanelOpen(next) {
      currentMap?.setPanelOpen(next);
    },
    ensureMounted() {
      if (!mounted) {
        if (trail.length) openTrail(trail);
      } else {
        requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
      }
    },
    unmountMap() {
      currentMap?.dispose();
      currentMap = null;
      mounted = false;
    },
    dispose() {
      unsubFs?.();
      unsubFs = null;
      if (ownsFullscreen) fs?.dispose();
      currentMap?.dispose();
      currentMap = null;
      mounted = false;
    },
  };

  if (!options.lazy && trail.length) openTrail(trail);
  return api;
}
