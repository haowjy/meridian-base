import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "https://esm.sh/react@18.3.1";
import { GraphBlock, GraphView } from "./graph.js";
import {
  attachCodeCopyButtons,
  renderInlineMarkdownHtml,
  renderMarkdownHtml,
  useProseEnhancements,
} from "./sidebar.js";
import { BlockFrame, cardTagGroups, Icon, itemMatches, opensLabel, useAtlas } from "./ui.js";

const h = React.createElement;

const STATUS_TONES = new Map([
  ["published", "teal"],
  ["done", "teal"],
  ["shipped", "teal"],
  ["live", "teal"],
  ["complete", "teal"],
  ["completed", "teal"],
  ["draft", "amber"],
  ["in progress", "amber"],
  ["wip", "amber"],
  ["active", "amber"],
  ["beta", "amber"],
  ["review", "amber"],
  ["planned", "violet"],
  ["next", "violet"],
  ["future", "violet"],
  ["upcoming", "violet"],
  ["roadmap", "violet"],
  ["blocked", "rose"],
  ["removed", "rose"],
  ["deprecated", "rose"],
  ["cut", "rose"],
]);

function getStatusTone(label) {
  if (!label) return "neutral";
  return STATUS_TONES.get(String(label).trim().toLowerCase()) || "neutral";
}

let echartsPromise = null;
function loadECharts() {
  if (!echartsPromise) {
    echartsPromise = import("https://esm.sh/echarts@5.6.0");
  }
  return echartsPromise;
}

let markmapPromise = null;
function loadMarkmap() {
  if (!markmapPromise) {
    markmapPromise = Promise.all([
      import("https://esm.sh/markmap-lib@0.18.12"),
      import("https://esm.sh/markmap-view@0.18.12?deps=d3@7.9.0"),
    ]).then(([lib, view]) => ({ Transformer: lib.Transformer, Markmap: view.Markmap }));
  }
  return markmapPromise;
}

let mermaidPromise = null;
function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("https://esm.sh/mermaid@11.4.1/dist/mermaid.esm.min.mjs").then(
      (mod) => mod.default || mod,
    );
  }
  return mermaidPromise;
}

// Click or Enter on an item surface selects it; links and buttons inside keep their own action.
function selectable(selectItem, id) {
  if (!id) return {};
  return {
    tabIndex: 0,
    "data-item-id": id,
    onClick: (e) => {
      if (!e.target.closest("a, button, input, video, summary")) selectItem(id);
    },
    onKeyDown: (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
        e.preventDefault();
        selectItem(id);
      }
    },
  };
}

export function ChartBlock({ block, focused }) {
  const { theme } = useAtlas();
  const containerRef = useRef(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!block.spec) {
      setError("Chart spec is invalid JSON.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    let instance = null;
    let observer = null;

    loadECharts()
      .then((echarts) => {
        if (cancelled || !containerRef.current) return;
        setLoading(false);
        setError("");
        instance = echarts.init(containerRef.current, theme === "dark" ? "dark" : undefined);
        instance.setOption({ backgroundColor: "transparent", ...block.spec });
        observer = new ResizeObserver(() => instance?.resize());
        observer.observe(containerRef.current);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        setError(`Failed to load chart: ${err.message}`);
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
      instance?.dispose();
    };
  }, [block.spec, theme]);

  return h(
    BlockFrame,
    { block, title: block.title, focused },
    error ? h("div", { className: "atlas-block-error" }, error) : null,
    loading && !error ? h("div", { className: "atlas-block-loading" }, "Loading chart…") : null,
    h("div", {
      ref: containerRef,
      className: "atlas-chart-canvas",
      style: {
        height: focused ? "100%" : `${block.height || 340}px`,
        display: error ? "none" : "block",
      },
    }),
  );
}

export function MindmapBlock({ block, focused }) {
  const svgRef = useRef(null);
  const mmRef = useRef(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    loadMarkmap()
      .then(({ Transformer, Markmap }) => {
        if (cancelled || !svgRef.current) return;
        setLoading(false);
        setError("");
        svgRef.current.innerHTML = "";
        const transformer = new Transformer();
        const { root } = transformer.transform(block.markdown || "");
        mmRef.current = Markmap.create(svgRef.current, { autoFit: true, duration: 220 }, root);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        setError(`Failed to load mindmap: ${err.message}`);
      });

    return () => {
      cancelled = true;
      mmRef.current?.destroy?.();
      mmRef.current = null;
    };
  }, [block.markdown]);

  return h(
    BlockFrame,
    {
      block,
      title: block.title,
      focused,
      bodyClassName: "atlas-mindmap-wrap",
      actions: h(
        "button",
        {
          type: "button",
          className: "atlas-btn atlas-btn-sm",
          onClick: () => mmRef.current?.fit?.(),
        },
        "Fit view",
      ),
    },
    error ? h("div", { className: "atlas-block-error" }, error) : null,
    loading && !error ? h("div", { className: "atlas-block-loading" }, "Loading mindmap…") : null,
    h("svg", {
      ref: svgRef,
      className: "atlas-mindmap-svg",
      style: {
        height: focused ? "100%" : `${block.height || 380}px`,
        display: error ? "none" : "block",
      },
    }),
  );
}

const MERMAID_MIN_ZOOM = 0.15;
const MERMAID_MAX_ZOOM = 4.0;
const MERMAID_ZOOM_STEP = 1.25;
const MERMAID_FIT_PADDING = 24;
const MERMAID_FONT = '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif';

// Explicit categorical palettes so Mermaid's base theme doesn't hue-shift neutral grey surfaces
// into grey git branches, near-white pie slices, or flat journey/timeline scales.
const MERMAID_LIGHT_SERIES = [
  "#0f766e",
  "#2563eb",
  "#d97706",
  "#be123c",
  "#6d28d9",
  "#0891b2",
  "#475569",
  "#15803d",
];
const MERMAID_DARK_SERIES = [
  "#2dd4bf",
  "#60a5fa",
  "#fbbf24",
  "#fb7185",
  "#a78bfa",
  "#22d3ee",
  "#94a3b8",
  "#4ade80",
];

function categoricalThemeVars(dark) {
  const colors = dark ? MERMAID_DARK_SERIES : MERMAID_LIGHT_SERIES;
  const labelInk = dark ? "#072622" : "#ffffff";
  const vars = {};
  for (let i = 0; i < 8; i++) {
    vars[`git${i}`] = colors[i];
    vars[`gitBranchLabel${i}`] = labelInk;
    vars[`fillType${i}`] = colors[i];
  }
  for (let i = 0; i < 12; i++) {
    vars[`pie${i + 1}`] = colors[i % colors.length];
    vars[`cScale${i}`] = colors[i % colors.length];
    vars[`cScaleLabel${i}`] = labelInk;
  }
  return vars;
}

let mermaidQueue = Promise.resolve();

function mermaidConfig(theme) {
  const dark = theme === "dark";
  return {
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    theme: "base",
    fontFamily: MERMAID_FONT,
    themeVariables: dark
      ? {
          ...categoricalThemeVars(true),
          darkMode: true,
          background: "#131924",
          fontFamily: MERMAID_FONT,
          fontSize: "14px",
          primaryColor: "#1a2230",
          primaryTextColor: "#e6edf5",
          primaryBorderColor: "#334155",
          secondaryColor: "#112a2b",
          secondaryTextColor: "#e6edf5",
          secondaryBorderColor: "#2dd4bf",
          tertiaryColor: "#0f141d",
          tertiaryTextColor: "#e6edf5",
          tertiaryBorderColor: "#334155",
          lineColor: "#94a3b8",
          textColor: "#e6edf5",
          mainBkg: "#1a2230",
          nodeBorder: "#334155",
          clusterBkg: "#0f141d",
          clusterBorder: "#334155",
          edgeLabelBackground: "#131924",
          actorBkg: "#1a2230",
          actorBorder: "#2dd4bf",
          actorTextColor: "#e6edf5",
          actorLineColor: "#334155",
          signalColor: "#cbd5e1",
          signalTextColor: "#e6edf5",
          labelBoxBkgColor: "#1a2230",
          labelBoxBorderColor: "#334155",
          labelTextColor: "#e6edf5",
          loopTextColor: "#94a3b8",
          noteBkgColor: "#292214",
          noteBorderColor: "#b45309",
          noteTextColor: "#fde68a",
          activationBkgColor: "#134e4a",
          activationBorderColor: "#2dd4bf",
          sequenceNumberColor: "#072622",
        }
      : {
          ...categoricalThemeVars(false),
          darkMode: false,
          background: "#ffffff",
          fontFamily: MERMAID_FONT,
          fontSize: "14px",
          primaryColor: "#f4f4f5",
          primaryTextColor: "#18181b",
          primaryBorderColor: "#d4d4d8",
          secondaryColor: "#e6f4f1",
          secondaryTextColor: "#18181b",
          secondaryBorderColor: "#0f766e",
          tertiaryColor: "#fafaf9",
          tertiaryTextColor: "#18181b",
          tertiaryBorderColor: "#d4d4d8",
          lineColor: "#52525b",
          textColor: "#18181b",
          mainBkg: "#f4f4f5",
          nodeBorder: "#d4d4d8",
          clusterBkg: "#fafaf9",
          clusterBorder: "#d4d4d8",
          edgeLabelBackground: "#ffffff",
          actorBkg: "#f4f4f5",
          actorBorder: "#0f766e",
          actorTextColor: "#18181b",
          actorLineColor: "#d4d4d8",
          signalColor: "#18181b",
          signalTextColor: "#18181b",
          labelBoxBkgColor: "#f4f4f5",
          labelBoxBorderColor: "#d4d4d8",
          labelTextColor: "#18181b",
          loopTextColor: "#52525b",
          noteBkgColor: "#fef3c7",
          noteBorderColor: "#d97706",
          noteTextColor: "#18181b",
          activationBkgColor: "#ccfbf1",
          activationBorderColor: "#0f766e",
          sequenceNumberColor: "#ffffff",
        },
    sequence: {
      useMaxWidth: false,
      actorMargin: 56,
      boxMargin: 12,
      messageMargin: 38,
      noteMargin: 12,
      mirrorActors: true,
      actorFontFamily: MERMAID_FONT,
      messageFontFamily: MERMAID_FONT,
      noteFontFamily: MERMAID_FONT,
      actorFontSize: 13,
      messageFontSize: 13,
      noteFontSize: 12,
    },
    state: { useMaxWidth: false },
    flowchart: { useMaxWidth: false },
    er: { useMaxWidth: false },
    gantt: { useMaxWidth: false },
    class: { useMaxWidth: false },
  };
}

// Mermaid sequence diagrams emit unscoped <defs> marker IDs like #arrowhead; when the inline
// document stays mounted (hidden) under focus mode or two diagrams share a page, url(#arrowhead)
// resolves to the hidden copy and arrowheads disappear. Prefix any unscoped <defs> IDs.
function scopeMermaidSvgIds(svg, prefix) {
  const defsIds = new Set();
  for (const m of svg.matchAll(/<defs\b[^>]*>([\s\S]*?)<\/defs>/gi)) {
    for (const idm of m[1].matchAll(/\bid="([^"]+)"/g)) {
      if (!idm[1].startsWith(prefix)) defsIds.add(idm[1]);
    }
  }
  if (defsIds.size === 0) return svg;
  let out = svg;
  for (const id of defsIds) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const scoped = `${prefix}-${id}`;
    out = out
      .replace(new RegExp(`\\bid="${escaped}"`, "g"), `id="${scoped}"`)
      .replace(new RegExp(`url\\((['"]?)#${escaped}\\1\\)`, "g"), `url($1#${scoped}$1)`)
      .replace(new RegExp(`\\b(xlink:)?href="#${escaped}"`, "g"), `$1href="#${scoped}"`);
  }
  return out;
}

function renderMermaidQueued(id, code, theme) {
  const run = async () => {
    const mermaid = await loadMermaid();
    mermaid.initialize(mermaidConfig(theme));
    const result = await mermaid.render(id, code);
    return { ...result, svg: scopeMermaidSvgIds(result.svg, id) };
  };
  const next = mermaidQueue.then(run, run);
  mermaidQueue = next.catch(() => {});
  return next;
}

function clampZoom(scale) {
  return Math.min(MERMAID_MAX_ZOOM, Math.max(MERMAID_MIN_ZOOM, scale));
}

function measureSvgSize(svgEl) {
  if (!svgEl) return null;
  const vb = svgEl.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) {
    return { width: vb.width, height: vb.height };
  }
  const vbAttr = svgEl.getAttribute("viewBox");
  if (vbAttr) {
    const parts = vbAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { width: parts[2], height: parts[3] };
    }
  }
  try {
    const bbox = svgEl.getBBox();
    if (bbox && bbox.width > 0 && bbox.height > 0) {
      return { width: bbox.width, height: bbox.height };
    }
  } catch {
    // getBBox can throw when an SVG is not rendered yet.
  }
  const wAttr = svgEl.getAttribute("width") || "";
  const hAttr = svgEl.getAttribute("height") || "";
  if (!wAttr.includes("%") && !hAttr.includes("%")) {
    const w = parseFloat(wAttr);
    const h = parseFloat(hAttr);
    if (Number.isFinite(w) && w > 0 && Number.isFinite(h) && h > 0) {
      return { width: w, height: h };
    }
  }
  return null;
}

function computeMermaidFit(vw, vh, nw, nh, focused) {
  if (vw <= 0 || vh <= 0 || nw <= 0 || nh <= 0) return { x: 0, y: 0, scale: 1 };
  const availW = Math.max(1, vw - MERMAID_FIT_PADDING * 2);
  const availH = Math.max(1, vh - MERMAID_FIT_PADDING * 2);
  const maxScale = focused ? 1.5 : 1.0;
  const scale = clampZoom(Math.min(availW / nw, availH / nh, maxScale));
  return {
    x: (vw - nw * scale) / 2,
    y: (vh - nh * scale) / 2,
    scale,
  };
}

function computeMermaidReset(vw, vh, nw, nh) {
  if (vw <= 0 || vh <= 0 || nw <= 0 || nh <= 0) return { x: 0, y: 0, scale: 1 };
  const x = (vw - nw) / 2;
  const y = nh + MERMAID_FIT_PADDING * 2 <= vh ? (vh - nh) / 2 : MERMAID_FIT_PADDING;
  return { x, y, scale: 1 };
}

function zoomMermaidAt(prev, nextScale, cx, cy) {
  const scale = clampZoom(nextScale);
  const ratio = scale / prev.scale;
  return {
    x: cx - (cx - prev.x) * ratio,
    y: cy - (cy - prev.y) * ratio,
    scale,
  };
}

export function MermaidBlock({ block, focused }) {
  const { theme } = useAtlas();
  const rawId = useId();
  const safeId = `atlas-mm-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const viewportRef = useRef(null);
  const svgHostRef = useRef(null);
  const naturalRef = useRef({ width: 0, height: 0 });
  const transformRef = useRef({ x: 0, y: 0, scale: 1 });
  const userMovedRef = useRef(false);
  const dragRef = useRef(null);
  const prevCodeRef = useRef(block.code);
  const focusedRef = useRef(focused);
  focusedRef.current = focused;

  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const [dragging, setDragging] = useState(false);

  const setView = useCallback((next) => {
    transformRef.current = next;
    setTransform(next);
  }, []);

  const fitView = useCallback(
    (resetMoved = true) => {
      const vp = viewportRef.current;
      const { width: nw, height: nh } = naturalRef.current;
      if (!vp || nw <= 0 || nh <= 0) return;
      if (resetMoved) userMovedRef.current = false;
      setView(computeMermaidFit(vp.clientWidth, vp.clientHeight, nw, nh, focusedRef.current));
    },
    [setView],
  );

  const resetView = useCallback(() => {
    const vp = viewportRef.current;
    const { width: nw, height: nh } = naturalRef.current;
    if (!vp || nw <= 0 || nh <= 0) return;
    userMovedRef.current = true;
    setView(computeMermaidReset(vp.clientWidth, vp.clientHeight, nw, nh));
  }, [setView]);

  const stepZoom = useCallback(
    (factor) => {
      const vp = viewportRef.current;
      if (!vp) return;
      userMovedRef.current = true;
      const prev = transformRef.current;
      setView(zoomMermaidAt(prev, prev.scale * factor, vp.clientWidth / 2, vp.clientHeight / 2));
    },
    [setView],
  );

  useEffect(() => {
    let cancelled = false;
    const unique = `${safeId}-${Date.now()}`;
    renderMermaidQueued(unique, block.code || "", theme)
      .then((result) => {
        if (!cancelled) {
          setSvg(result.svg);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(`Mermaid render error: ${err.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, [block.code, theme, safeId]);

  useEffect(() => {
    const host = svgHostRef.current;
    if (!svg || error || !host) return;
    host.innerHTML = svg;
    const svgEl = host.querySelector("svg");
    const size = measureSvgSize(svgEl);
    if (size && svgEl) {
      svgEl.setAttribute("width", String(size.width));
      svgEl.setAttribute("height", String(size.height));
      svgEl.style.maxWidth = "none";
      svgEl.style.width = `${size.width}px`;
      svgEl.style.height = `${size.height}px`;
      naturalRef.current = size;
      setNaturalSize(size);
    }
    const codeChanged = prevCodeRef.current !== block.code;
    prevCodeRef.current = block.code;
    if (codeChanged) userMovedRef.current = false;
    if (!userMovedRef.current) fitView(false);
    const raf = requestAnimationFrame(() => {
      if (!userMovedRef.current) fitView(false);
    });
    return () => cancelAnimationFrame(raf);
  }, [svg, error, block.code, fitView]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!svg || error || !vp) return;
    const observer = new ResizeObserver(() => {
      if (!userMovedRef.current) fitView(false);
    });
    observer.observe(vp);

    const onWheel = (e) => {
      if (!focusedRef.current && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= 100;
      const factor = Math.min(2, Math.max(0.5, Math.exp(-dy * (e.ctrlKey ? 0.008 : 0.002))));
      userMovedRef.current = true;
      const prev = transformRef.current;
      setView(zoomMermaidAt(prev, prev.scale * factor, cx, cy));
    };

    vp.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      vp.removeEventListener("wheel", onWheel);
    };
  }, [svg, error, fitView, setView]);

  const inlineHeight = block.height
    ? block.height
    : naturalSize.height > 0
      ? Math.min(Math.max(Math.ceil(naturalSize.height) + 40, 220), 460)
      : 340;

  const pct = Math.round(transform.scale * 100);
  const zoomHint = focused
    ? "Reset to 100% (scroll to zoom, double-click to toggle Fit/100%)"
    : "Reset to 100% (Ctrl/Cmd + scroll to zoom, double-click to toggle Fit/100%)";

  const actions =
    svg && !error
      ? h(
          React.Fragment,
          null,
          h(
            "div",
            { className: "atlas-zoom-group", role: "group", "aria-label": "Diagram zoom" },
            h(
              "button",
              {
                type: "button",
                className: "atlas-zoom-btn",
                onClick: () => stepZoom(1 / MERMAID_ZOOM_STEP),
                disabled: transform.scale <= MERMAID_MIN_ZOOM + 0.001,
                title: "Zoom out",
                "aria-label": "Zoom out",
              },
              h(Icon, { name: "minus", size: 12 }),
            ),
            h(
              "button",
              {
                type: "button",
                className: "atlas-zoom-btn atlas-zoom-pct",
                onClick: resetView,
                title: zoomHint,
                "aria-label": `Zoom ${pct}%, reset to 100%`,
              },
              `${pct}%`,
            ),
            h(
              "button",
              {
                type: "button",
                className: "atlas-zoom-btn",
                onClick: () => stepZoom(MERMAID_ZOOM_STEP),
                disabled: transform.scale >= MERMAID_MAX_ZOOM - 0.001,
                title: "Zoom in",
                "aria-label": "Zoom in",
              },
              h(Icon, { name: "plus", size: 12 }),
            ),
          ),
          h(
            "button",
            {
              type: "button",
              className: "atlas-btn atlas-btn-sm",
              onClick: () => fitView(true),
              title: "Fit diagram to view",
            },
            "Fit",
          ),
        )
      : null;

  const onPointerDown = (e) => {
    if (e.button !== 0 || (!focusedRef.current && e.pointerType !== "mouse")) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: transformRef.current.x,
      origY: transformRef.current.y,
      pointerId: e.pointerId,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) userMovedRef.current = true;
    setView({ ...transformRef.current, x: drag.origX + dx, y: drag.origY + dy });
  };

  const endDrag = (e) => {
    if (!dragRef.current) return;
    const { pointerId } = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(pointerId)) {
      e.currentTarget.releasePointerCapture(pointerId);
    }
  };

  const onDoubleClick = (e) => {
    const vp = viewportRef.current;
    const { width: nw, height: nh } = naturalRef.current;
    if (!vp || nw <= 0 || nh <= 0) return;
    const fit = computeMermaidFit(vp.clientWidth, vp.clientHeight, nw, nh, focusedRef.current);
    const cur = transformRef.current;
    const atFit =
      Math.abs(cur.scale - fit.scale) < 0.02 &&
      Math.abs(cur.x - fit.x) < 4 &&
      Math.abs(cur.y - fit.y) < 4;
    if (atFit && Math.abs(fit.scale - 1) >= 0.02) {
      const rect = vp.getBoundingClientRect();
      userMovedRef.current = true;
      setView(zoomMermaidAt(cur, 1, e.clientX - rect.left, e.clientY - rect.top));
    } else {
      userMovedRef.current = false;
      setView(fit);
    }
  };

  return h(
    BlockFrame,
    { block, title: block.title, focused, bodyClassName: "atlas-mermaid-wrap", actions },
    error
      ? h("div", { className: "atlas-block-error" }, error)
      : svg
        ? h(
            "div",
            {
              ref: viewportRef,
              className: `atlas-mermaid-viewport${dragging ? " is-dragging" : ""}`,
              style: { height: focused ? "100%" : `${inlineHeight}px` },
              onPointerDown,
              onPointerMove,
              onPointerUp: endDrag,
              onPointerCancel: endDrag,
              onLostPointerCapture: endDrag,
              onDoubleClick,
            },
            h(
              "div",
              {
                className: "atlas-mermaid-canvas",
                style: {
                  transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
                },
              },
              h("div", { ref: svgHostRef, className: "atlas-mermaid-svg" }),
            ),
          )
        : h("div", { className: "atlas-block-loading" }, "Rendering diagram…"),
  );
}

export function CompareBlock({ block, focused }) {
  const { openLightbox } = useAtlas();
  const [pct, setPct] = useState(50);
  const stageRef = useRef(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const next = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    setPct(Math.round(next * 10) / 10);
  };

  return h(
    BlockFrame,
    {
      block,
      title: block.title || `${block.beforeLabel} vs ${block.afterLabel}`,
      focused,
      bodyClassName: "atlas-compare-body",
      actions: h(
        "button",
        {
          type: "button",
          className: "atlas-btn atlas-btn-sm",
          onClick: () =>
            openLightbox({
              src: block.after,
              caption: `${block.title || "Comparison"} (${block.afterLabel})`,
            }),
        },
        "Zoom ↗",
      ),
    },
    h(
      "div",
      {
        ref: stageRef,
        className: "atlas-compare-stage",
        onPointerDown: (e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          updateFromClientX(e.clientX);
        },
        onPointerMove: (e) => {
          if (draggingRef.current) updateFromClientX(e.clientX);
        },
        onPointerUp: () => {
          draggingRef.current = false;
        },
        onPointerCancel: () => {
          draggingRef.current = false;
        },
      },
      h("img", {
        src: block.after,
        alt: block.afterLabel,
        className: "atlas-compare-img",
        draggable: false,
      }),
      h(
        "div",
        { className: "atlas-compare-before", style: { clipPath: `inset(0 ${100 - pct}% 0 0)` } },
        h("img", {
          src: block.before,
          alt: block.beforeLabel,
          className: "atlas-compare-img",
          draggable: false,
        }),
      ),
      h(
        "div",
        { className: "atlas-compare-handle", style: { left: `${pct}%` } },
        h("span", { className: "atlas-compare-knob", "aria-hidden": "true" }, "↔"),
      ),
      h("span", { className: "atlas-compare-tag atlas-compare-tag-left" }, block.beforeLabel),
      h("span", { className: "atlas-compare-tag atlas-compare-tag-right" }, block.afterLabel),
    ),
    h("input", {
      type: "range",
      min: 0,
      max: 100,
      step: 1,
      value: Math.round(pct),
      className: "atlas-compare-range",
      "aria-label": `Compare ${block.beforeLabel} and ${block.afterLabel}`,
      onChange: (e) => setPct(Number(e.target.value)),
    }),
  );
}

export function ShotBlock({ block, focused }) {
  const { model, selection, selectItem, openLightbox } = useAtlas();
  const [manifestData, setManifestData] = useState(null);
  const [error, setError] = useState("");
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [activeIdx, setActiveIdx] = useState(null);

  useEffect(() => {
    if (!block.manifest) return;
    let cancelled = false;
    fetch(block.manifest)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (cancelled) return;
        const shotKey = block.shotId || Object.keys(json)[0];
        const entry = shotKey ? json[shotKey] : null;
        if (!entry) {
          setError(`Shot "${shotKey || ""}" not found in ${block.manifest}`);
          return;
        }
        // Resolve manifest-relative image path against manifest directory
        let resolvedImage = entry.image || "";
        if (resolvedImage && !/^(https?:|data:|\/)/i.test(resolvedImage)) {
          const base = block.manifest.includes("/")
            ? block.manifest.slice(0, block.manifest.lastIndexOf("/") + 1)
            : "";
          resolvedImage = `${base}${resolvedImage}`;
        }
        setManifestData({ ...entry, resolvedImage });
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(`Failed to load shot manifest: ${err.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, [block.manifest, block.shotId]);

  const imgSrc = block.src || manifestData?.resolvedImage || "";
  const title = block.title || manifestData?.title || "Annotated Screenshot";
  const imgW = manifestData?.width || naturalSize.width;
  const imgH = manifestData?.height || naturalSize.height;
  const regions = [...(manifestData?.regions || []), ...(block.regions || [])];

  const isActive = (r, idx) =>
    activeIdx === idx || Boolean(r.id && selection?.kind === "item" && selection.id === r.id);
  const activate = (r, idx) => {
    setActiveIdx(activeIdx === idx ? null : idx);
    if (r.id && model.items.has(r.id)) selectItem(r.id);
  };

  return h(
    BlockFrame,
    {
      block,
      title,
      meta: regions.length > 0 ? `${regions.length} regions` : "",
      focused,
      bodyClassName: "atlas-shot-body",
      actions: imgSrc
        ? h(
            "button",
            {
              type: "button",
              className: "atlas-btn atlas-btn-sm",
              onClick: () => openLightbox({ src: imgSrc, caption: title }),
            },
            "Zoom ↗",
          )
        : null,
    },
    error ? h("div", { className: "atlas-block-error" }, error) : null,
    imgSrc
      ? h(
          "div",
          { className: "atlas-shot-stage" },
          h("img", {
            src: imgSrc,
            alt: title,
            className: "atlas-shot-img",
            onLoad: (e) =>
              setNaturalSize({
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              }),
          }),
          imgW > 0 && imgH > 0
            ? regions.map((r, idx) =>
                h(
                  "button",
                  {
                    key: r.id || idx,
                    type: "button",
                    className: `atlas-shot-hotspot${isActive(r, idx) ? " is-active" : ""}`,
                    style: {
                      left: `${(r.x / imgW) * 100}%`,
                      top: `${(r.y / imgH) * 100}%`,
                      width: `${(r.w / imgW) * 100}%`,
                      height: `${(r.h / imgH) * 100}%`,
                      borderColor: r.color || undefined,
                    },
                    title: r.label,
                    "aria-label": `${idx + 1}. ${r.label}`,
                    onClick: () => activate(r, idx),
                  },
                  h("span", { className: "atlas-shot-num" }, String(idx + 1)),
                ),
              )
            : null,
        )
      : null,
    regions.length > 0
      ? h(
          "ol",
          { className: "atlas-shot-list" },
          ...regions.map((r, idx) =>
            h(
              "li",
              {
                key: r.id || idx,
                className: `atlas-shot-item${isActive(r, idx) ? " is-active" : ""}`,
                "data-item-id": r.id || undefined,
              },
              h(
                "button",
                {
                  type: "button",
                  className: "atlas-shot-item-btn",
                  onClick: () => activate(r, idx),
                },
                h("span", { className: "atlas-shot-badge" }, String(idx + 1)),
                h(
                  "span",
                  { className: "atlas-shot-item-text" },
                  h("strong", null, r.label),
                  r.note ? h("span", { className: "atlas-shot-note" }, r.note) : null,
                  r.code ? h("code", { className: "atlas-shot-code" }, r.code) : null,
                ),
              ),
            ),
          ),
        )
      : null,
  );
}

function FilterToolbar({ values, active, onChange, label, alwaysShowDot = false }) {
  if (values.length < 2) return null;
  return h(
    "div",
    { className: "atlas-cards-toolbar", role: "group", "aria-label": label },
    h(
      "button",
      {
        type: "button",
        className: `atlas-filter-chip${active === "all" ? " is-active" : ""}`,
        "aria-pressed": active === "all",
        onClick: () => onChange("all"),
      },
      "All",
    ),
    ...values.map((val) => {
      const tone = getStatusTone(val);
      const isSelected = active === val;
      return h(
        "button",
        {
          key: val,
          type: "button",
          className: `atlas-filter-chip${isSelected ? " is-active" : ""}`,
          "data-tone": tone,
          "aria-pressed": isSelected,
          onClick: () => onChange(isSelected ? "all" : val),
        },
        alwaysShowDot || tone !== "neutral"
          ? h("span", { className: "atlas-tone-dot", "data-tone": tone, "aria-hidden": "true" })
          : null,
        val,
      );
    }),
  );
}

export function CalloutBlock({ block }) {
  const { openLightbox } = useAtlas();
  const ref = useRef(null);
  useProseEnhancements(ref, [block.markdown], openLightbox);

  return h(
    "aside",
    { className: "atlas-callout" },
    block.title ? h("div", { className: "atlas-callout-title" }, block.title) : null,
    h("div", {
      ref,
      className: "atlas-prose",
      dangerouslySetInnerHTML: { __html: renderMarkdownHtml(block.markdown) },
    }),
  );
}

export function TabsBlock({ block }) {
  const { openLightbox } = useAtlas();
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const current = block.tabs[active] || block.tabs[0];

  useProseEnhancements(ref, [active, current?.markdown], openLightbox);

  if (!current) return null;

  return h(
    "div",
    { className: "atlas-card atlas-tabs" },
    h(
      "div",
      { className: "atlas-tabs-bar", role: "tablist" },
      ...block.tabs.map((tab, idx) =>
        h(
          "button",
          {
            key: tab.title + idx,
            type: "button",
            role: "tab",
            "aria-selected": idx === active,
            className: `atlas-tab-btn${idx === active ? " is-active" : ""}`,
            onClick: () => setActive(idx),
          },
          tab.title,
        ),
      ),
    ),
    h("div", {
      ref,
      className: "atlas-card-body atlas-prose",
      role: "tabpanel",
      dangerouslySetInnerHTML: { __html: renderMarkdownHtml(current.markdown) },
    }),
  );
}

export function TimelineBlock({ block, focused }) {
  const { model, selection, selectItem, search } = useAtlas();
  const [activeStatus, setActiveStatus] = useState("all");
  const [expanded, setExpanded] = useState(() => ({}));
  const q = search.trim().toLowerCase();

  const { statuses, totalCount } = useMemo(() => {
    const seen = new Set();
    let count = 0;
    for (const group of block.groups || []) {
      for (const item of group.items || []) {
        count++;
        if (item.status) seen.add(item.status);
      }
    }
    return { statuses: [...seen], totalCount: count };
  }, [block.groups]);

  const visibleGroups = useMemo(() => {
    const out = [];
    for (const [gIdx, group] of (block.groups || []).entries()) {
      const items = [];
      for (const [iIdx, item] of (group.items || []).entries()) {
        if (activeStatus !== "all" && item.status !== activeStatus) continue;
        if (q && !itemMatches(model.items.get(item.id), q)) continue;
        items.push({ item, key: `${gIdx}-${iIdx}` });
      }
      if (items.length > 0) out.push({ heading: group.heading, items, gIdx });
    }
    return out;
  }, [block.groups, activeStatus, q, model.items]);

  const visibleCount = visibleGroups.reduce((acc, g) => acc + g.items.length, 0);
  const isFiltered = activeStatus !== "all" || Boolean(q);
  const selectedId = selection?.kind === "item" ? selection.id : null;

  return h(
    BlockFrame,
    {
      block,
      title: block.title || "Timeline",
      meta: isFiltered ? `${visibleCount} of ${totalCount}` : `${totalCount} milestones`,
      focused,
      className: "atlas-timeline-card",
      bodyClassName: "atlas-timeline-body",
      toolbar: h(FilterToolbar, {
        values: statuses,
        active: activeStatus,
        onChange: setActiveStatus,
        label: "Filter timeline by status",
        alwaysShowDot: true,
      }),
    },
    visibleGroups.length === 0
      ? h(
          "div",
          { className: "atlas-empty-state" },
          h("span", null, "No milestones match."),
          activeStatus !== "all"
            ? h(
                "button",
                {
                  type: "button",
                  className: "atlas-btn atlas-btn-sm",
                  onClick: () => setActiveStatus("all"),
                },
                "Show all statuses",
              )
            : null,
        )
      : visibleGroups.map((group) =>
          h(
            "section",
            { key: `${group.heading}-${group.gIdx}`, className: "atlas-timeline-group" },
            group.heading ? h("h3", { className: "atlas-timeline-era" }, group.heading) : null,
            h(
              "ol",
              { className: "atlas-timeline-list" },
              ...group.items.map(({ item, key }) => {
                const tone = getStatusTone(item.status);
                const detailCount = item.details?.length || 0;
                const isOpen = Boolean(expanded[key]);
                const isSelected = Boolean(item.id) && item.id === selectedId;
                return h(
                  "li",
                  {
                    key,
                    className: `atlas-timeline-item${item.id ? " is-selectable" : ""}${isSelected ? " is-selected" : ""}`,
                    ...selectable(selectItem, item.id),
                  },
                  h("span", {
                    className: "atlas-timeline-dot",
                    "data-tone": tone,
                    "aria-hidden": "true",
                  }),
                  h(
                    "div",
                    { className: "atlas-timeline-content" },
                    h(
                      "div",
                      { className: "atlas-timeline-row" },
                      item.status
                        ? h(
                            "span",
                            { className: "atlas-status-pill", "data-tone": tone },
                            item.status,
                          )
                        : null,
                      h("span", {
                        className: "atlas-timeline-title",
                        dangerouslySetInnerHTML: { __html: renderInlineMarkdownHtml(item.title) },
                      }),
                    ),
                    item.body
                      ? h("div", {
                          className: "atlas-timeline-desc",
                          dangerouslySetInnerHTML: { __html: renderInlineMarkdownHtml(item.body) },
                        })
                      : null,
                    detailCount > 0
                      ? h(
                          "div",
                          { className: "atlas-timeline-details-wrap" },
                          h(
                            "button",
                            {
                              type: "button",
                              className: "atlas-timeline-toggle",
                              "aria-expanded": isOpen,
                              onClick: () =>
                                setExpanded((prev) => ({ ...prev, [key]: !prev[key] })),
                            },
                            h(
                              "span",
                              { className: "atlas-timeline-caret", "aria-hidden": "true" },
                              isOpen ? "▾" : "▸",
                            ),
                            `${detailCount} ${detailCount === 1 ? "detail" : "details"}`,
                          ),
                          isOpen
                            ? h(
                                "ul",
                                { className: "atlas-timeline-details" },
                                ...item.details.map((d, dIdx) =>
                                  h("li", {
                                    key: dIdx,
                                    dangerouslySetInnerHTML: {
                                      __html: renderInlineMarkdownHtml(d),
                                    },
                                  }),
                                ),
                              )
                            : null,
                        )
                      : null,
                  ),
                );
              }),
            ),
          ),
        ),
  );
}

/**
 * A card set as a graph: each card hydrated from its page item, grouped by first tag, with
 * every page relation whose two ends are both cards in the set.
 */
function cardsGraph(block, model, edges) {
  const { groups } = cardTagGroups(block.cards);
  const groupOf = new Map();
  for (const g of groups) for (const id of g.itemIds) groupOf.set(id, g.id);
  const ids = new Set(block.cards.map((c) => c.id));
  const nodes = block.cards.map((card) => {
    const item = model.items.get(card.id);
    return {
      id: card.id,
      title: item?.title || card.title,
      subtitle: item?.subtitle || "",
      kind: item?.kind || card.kind || "neutral",
      group: groupOf.get(card.id) ?? null,
      img: item?.img || "",
      video: item?.video || "",
      code: item?.code || "",
      codeSnippet: item?.codeSnippet || "",
      href: item?.link || card.link,
      file: item?.file || card.file,
      card: card.tags[0] || "",
      opens: item?.opens || card.opens,
      detailMd: item?.md || card.markdown,
    };
  });
  const seen = new Set();
  const graphEdges = edges.filter((e) => {
    if (!ids.has(e.source) || !ids.has(e.target) || seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
  return {
    type: "graph",
    id: block.id,
    title: block.title,
    layout: graphEdges.length >= nodes.length / 2 ? "TB" : "grid",
    groups: groups.map((g) => ({ id: g.id, label: g.label, collapsed: false })),
    nodes,
    edges: graphEdges,
  };
}

export function CardsBlock({ block, focused }) {
  const {
    doc,
    model,
    selection,
    selectItem,
    resolve,
    search,
    focusLayout,
    setFocusLayout,
    canvasCmdRef,
  } = useAtlas();
  const [activeTag, setActiveTag] = useState("all");
  const gridRef = useRef(null);
  const canvas = focused && focusLayout === "canvas";
  const q = search.trim().toLowerCase();

  const cards = block.cards || [];
  const allTags = useMemo(() => {
    const seen = new Set();
    for (const card of cards) {
      for (const tag of card.tags || []) {
        if (tag) seen.add(tag);
      }
    }
    return [...seen];
  }, [cards]);

  const filteredCards = useMemo(
    () =>
      cards.filter(
        (card) =>
          (activeTag === "all" || (card.tags || []).includes(activeTag)) &&
          (!q || itemMatches(model.items.get(card.id), q)),
      ),
    [cards, activeTag, q, model.items],
  );

  const graph = useMemo(
    () => (canvas ? cardsGraph(block, model, doc.edges) : null),
    [canvas, block, model, doc.edges],
  );

  useEffect(() => {
    attachCodeCopyButtons(gridRef.current);
  }, [filteredCards, canvas]);

  const isFiltered = activeTag !== "all" || Boolean(q);
  const gridStyle = block.cols ? { "--atlas-cards-cols": String(block.cols) } : undefined;
  const selectedId = selection?.kind === "item" ? selection.id : null;

  const layoutToggle = focused
    ? h(
        "div",
        { className: "atlas-segmented", role: "group", "aria-label": "Cards layout" },
        ...["grid", "canvas"].map((mode) =>
          h(
            "button",
            {
              key: mode,
              type: "button",
              "aria-pressed": focusLayout === mode,
              className: `atlas-seg-btn${focusLayout === mode ? " is-active" : ""}`,
              onClick: () => setFocusLayout(mode),
            },
            mode === "grid" ? "Grid" : "Canvas",
          ),
        ),
      )
    : null;

  const tagToolbar = canvas
    ? null
    : h(FilterToolbar, {
        values: allTags,
        active: activeTag,
        onChange: setActiveTag,
        label: "Filter cards by tag",
      });

  return h(
    BlockFrame,
    {
      block,
      title: block.title || "Cards",
      meta: canvas
        ? `${graph.nodes.length} cards · ${graph.edges.length} relations`
        : isFiltered
          ? `${filteredCards.length} of ${cards.length}`
          : `${cards.length} cards`,
      focused,
      className: "atlas-cards-card",
      bodyClassName: canvas ? "atlas-graph-stage" : "atlas-cards-body",
      bodyRef: gridRef,
      actions: layoutToggle,
      toolbar: tagToolbar,
    },
    canvas
      ? h(GraphView, { graph, viewId: block.id, focused: true, canvasCmdRef })
      : filteredCards.length === 0
        ? h(
            "div",
            { className: "atlas-empty-state" },
            h("span", null, "No cards match."),
            activeTag !== "all"
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "atlas-btn atlas-btn-sm",
                    onClick: () => setActiveTag("all"),
                  },
                  "Show all tags",
                )
              : null,
          )
        : h(
            "div",
            { className: `atlas-cards-grid${block.cols ? " has-cols" : ""}`, style: gridStyle },
            ...filteredCards.map((card) => {
              const item = model.items.get(card.id);
              const opens = item?.opens || card.opens || "";
              const targetLabel = opens ? opensLabel(opens, doc, model) : "";
              return h(
                "article",
                {
                  key: card.id,
                  className: `atlas-grid-card${card.id === selectedId ? " is-selected" : ""}`,
                  ...selectable(selectItem, card.id),
                },
                h(
                  "div",
                  { className: "atlas-grid-card-head" },
                  h("h3", { className: "atlas-grid-card-title" }, card.title),
                  card.tags.length > 0
                    ? h(
                        "div",
                        { className: "atlas-grid-card-tags" },
                        ...card.tags.map((tag) =>
                          h(
                            "span",
                            {
                              key: tag,
                              className: "atlas-status-pill",
                              "data-tone": getStatusTone(tag),
                            },
                            tag,
                          ),
                        ),
                      )
                    : null,
                ),
                card.markdown
                  ? h("div", {
                      className: "atlas-grid-card-body atlas-prose",
                      dangerouslySetInnerHTML: { __html: renderMarkdownHtml(card.markdown) },
                    })
                  : null,
                card.meta.length > 0
                  ? h(
                      "dl",
                      { className: "atlas-grid-card-meta" },
                      ...card.meta.map((m, mIdx) =>
                        h(
                          "div",
                          { key: `${m.key}-${mIdx}`, className: "atlas-meta-row" },
                          h("dt", null, m.key),
                          h("dd", {
                            dangerouslySetInnerHTML: { __html: renderInlineMarkdownHtml(m.value) },
                          }),
                        ),
                      ),
                    )
                  : null,
                opens
                  ? h(
                      "button",
                      {
                        type: "button",
                        className: "atlas-grid-card-open",
                        onClick: (e) => {
                          e.stopPropagation();
                          resolve(opens);
                        },
                      },
                      `Open ${targetLabel} ↘`,
                    )
                  : null,
              );
            }),
          ),
  );
}

export function StatsBlock({ block, focused }) {
  const items = block.items || [];
  return h(
    BlockFrame,
    { block, title: block.title || "Key metrics", focused, bodyClassName: "atlas-stats" },
    h(
      "div",
      { className: "atlas-stats-grid" },
      ...items.map((item, idx) =>
        h(
          "div",
          { key: `${item.value}-${item.line}-${idx}`, className: "atlas-stat-card" },
          h(
            "div",
            { className: "atlas-stat-top" },
            h("span", { className: "atlas-stat-value" }, item.value),
            item.delta ? h("span", { className: "atlas-stat-delta" }, item.delta) : null,
          ),
          item.label
            ? h("div", {
                className: "atlas-stat-label",
                dangerouslySetInnerHTML: { __html: renderInlineMarkdownHtml(item.label) },
              })
            : null,
        ),
      ),
    ),
  );
}

const VIEW_COMPONENTS = {
  graph: GraphBlock,
  cards: CardsBlock,
  timeline: TimelineBlock,
  stats: StatsBlock,
  shot: ShotBlock,
  compare: CompareBlock,
  chart: ChartBlock,
  mermaid: MermaidBlock,
  mindmap: MindmapBlock,
};

/** Renders any visual block (a view), inline in the document or focused in the stage. */
export function ViewBlock({ block, focused = false }) {
  const Component = VIEW_COMPONENTS[block.type];
  return Component ? h(Component, { block, focused }) : null;
}
