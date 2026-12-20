import React, { useEffect, useId, useMemo, useRef, useState } from "https://esm.sh/react@18.3.1";
import { GraphBlock, GraphView } from "./graph.js";
import {
  attachCodeCopyButtons,
  renderInlineMarkdownHtml,
  renderMarkdownHtml,
  useProseEnhancements,
} from "./sidebar.js";
import { BlockFrame, cardTagGroups, itemMatches, opensLabel, useAtlas } from "./ui.js";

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

export function MermaidBlock({ block, focused }) {
  const { theme } = useAtlas();
  const rawId = useId();
  const safeId = `atlas-mm-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadMermaid()
      .then(async (mermaid) => {
        if (cancelled) return;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "default",
        });
        const unique = `${safeId}-${Date.now()}`;
        const result = await mermaid.render(unique, block.code || "");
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

  return h(
    BlockFrame,
    { block, title: block.title, focused, bodyClassName: "atlas-mermaid-wrap" },
    error
      ? h("div", { className: "atlas-block-error" }, error)
      : svg
        ? h("div", { className: "atlas-mermaid-svg", dangerouslySetInnerHTML: { __html: svg } })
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
