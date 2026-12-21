import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "https://esm.sh/react@18.3.1";

const h = React.createElement;

// The shell's state and actions; every block, the outline, the inspector and canvas nodes
// read it instead of threading callbacks through each layer.
export const AtlasContext = createContext(null);

export function useAtlas() {
  return useContext(AtlasContext);
}

const ICONS = {
  panelLeft: [
    ["rect", { x: 1.5, y: 2.5, width: 13, height: 11, rx: 2 }],
    ["line", { x1: 5.5, y1: 2.5, x2: 5.5, y2: 13.5 }],
  ],
  panelRight: [
    ["rect", { x: 1.5, y: 2.5, width: 13, height: 11, rx: 2 }],
    ["line", { x1: 10.5, y1: 2.5, x2: 10.5, y2: 13.5 }],
  ],
  relayout: [
    ["path", { d: "M13.5 8a5.5 5.5 0 1 1-1.35-3.6" }],
    ["polyline", { points: "13.5 2.5 13.5 5.5 10.5 5.5" }],
  ],
  sun: [
    ["circle", { cx: 8, cy: 8, r: 3 }],
    [
      "path",
      {
        d: "M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.05 1.05M11.55 11.55l1.05 1.05M12.6 3.4l-1.05 1.05M4.45 11.55L3.4 12.6",
      },
    ],
  ],
  moon: [["path", { d: "M13.2 10.1A5.5 5.5 0 0 1 5.9 2.8a5.5 5.5 0 1 0 7.3 7.3Z" }]],
  focus: [
    ["polyline", { points: "9.5 2.5 13.5 2.5 13.5 6.5" }],
    ["polyline", { points: "6.5 13.5 2.5 13.5 2.5 9.5" }],
    ["line", { x1: 13.5, y1: 2.5, x2: 9.2, y2: 6.8 }],
    ["line", { x1: 2.5, y1: 13.5, x2: 6.8, y2: 9.2 }],
  ],
  close: [["path", { d: "M4 4l8 8M12 4l-8 8" }]],
  chevronRight: [["polyline", { points: "6 4 10 8 6 12" }]],
  chevronDown: [["polyline", { points: "4 6 8 10 12 6" }]],
  collapseAll: [
    ["polyline", { points: "4.5 3.5 8 7 11.5 3.5" }],
    ["polyline", { points: "4.5 12.5 8 9 11.5 12.5" }],
  ],
  expandAll: [
    ["polyline", { points: "4.5 6 8 2.5 11.5 6" }],
    ["polyline", { points: "4.5 10 8 13.5 11.5 10" }],
  ],
  frame: [["path", { d: "M5.5 2v12M10.5 2v12M2 5.5h12M2 10.5h12" }]],
  copy: [
    ["rect", { x: 5.5, y: 5.5, width: 8, height: 8, rx: 1.5 }],
    ["path", { d: "M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" }],
  ],
  check: [["polyline", { points: "3 8.5 6.5 12 13 4.5" }]],
  external: [
    ["path", { d: "M9.5 2.5h4v4M13.5 2.5l-6 6" }],
    ["path", { d: "M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3" }],
  ],
  back: [
    ["path", { d: "M13 8H3" }],
    ["polyline", { points: "7 4 3 8 7 12" }],
  ],
  arrowRight: [
    ["path", { d: "M3 8h10" }],
    ["polyline", { points: "9 4 13 8 9 12" }],
  ],
  graph: [
    ["circle", { cx: 4, cy: 4, r: 1.8 }],
    ["circle", { cx: 12, cy: 5, r: 1.8 }],
    ["circle", { cx: 7, cy: 12, r: 1.8 }],
    ["path", { d: "M5.8 4.2l4.4.6M11.1 6.6 8 10.4M4.6 5.7l1.8 4.6" }],
  ],
  cards: [
    ["rect", { x: 2, y: 2, width: 5, height: 5, rx: 1 }],
    ["rect", { x: 9, y: 2, width: 5, height: 5, rx: 1 }],
    ["rect", { x: 2, y: 9, width: 5, height: 5, rx: 1 }],
    ["rect", { x: 9, y: 9, width: 5, height: 5, rx: 1 }],
  ],
  timeline: [
    ["path", { d: "M4 2v12M7.5 4.5h6M7.5 11.5H12" }],
    ["circle", { cx: 4, cy: 4.5, r: 1.5 }],
    ["circle", { cx: 4, cy: 11.5, r: 1.5 }],
  ],
  stats: [["path", { d: "M3 13.5V9M8 13.5V3M13 13.5V6.5" }]],
  shot: [
    ["rect", { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }],
    ["circle", { cx: 6, cy: 6.5, r: 1 }],
    ["path", { d: "M14 10.5l-3.2-3.2-4.8 4.7" }],
  ],
  compare: [
    ["rect", { x: 2, y: 3, width: 12, height: 10, rx: 1.5 }],
    ["path", { d: "M8 1.5v13" }],
  ],
  chart: [
    ["path", { d: "M2.5 2.5v11h11" }],
    ["polyline", { points: "5 10 8 6.5 10 8.5 13.5 4.5" }],
  ],
  mermaid: [
    ["rect", { x: 5.5, y: 1.5, width: 5, height: 4, rx: 1 }],
    ["rect", { x: 1.5, y: 10.5, width: 5, height: 4, rx: 1 }],
    ["rect", { x: 9.5, y: 10.5, width: 5, height: 4, rx: 1 }],
    ["path", { d: "M8 5.5V8M4 10.5V8h8v2.5" }],
  ],
  mindmap: [
    ["circle", { cx: 8, cy: 8, r: 2 }],
    ["path", { d: "M6.4 6.8 3.5 4M9.6 6.8 12.5 4M6.4 9.2 3.5 12M9.6 9.2l2.9 2.8" }],
  ],
  code: [
    ["polyline", { points: "5.5 4.5 2 8 5.5 11.5" }],
    ["polyline", { points: "10.5 4.5 14 8 10.5 11.5" }],
  ],
  opens: [
    ["path", { d: "M4 4l8 8" }],
    ["polyline", { points: "12 6.5 12 12 6.5 12" }],
  ],
  minus: [["line", { x1: 3.5, y1: 8, x2: 12.5, y2: 8 }]],
  plus: [
    ["line", { x1: 8, y1: 3.5, x2: 8, y2: 12.5 }],
    ["line", { x1: 3.5, y1: 8, x2: 12.5, y2: 8 }],
  ],
};

export function Icon({ name, size = 15 }) {
  const parts = ICONS[name] || ICONS.cards;
  return h(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.5,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      className: "atlas-icon",
    },
    ...parts.map(([tag, props], i) => h(tag, { key: i, ...props })),
  );
}

export const VIEW_TYPE_LABELS = {
  graph: "Graph",
  cards: "Cards",
  timeline: "Timeline",
  stats: "Stats",
  shot: "Screenshot",
  compare: "Comparison",
  chart: "Chart",
  mermaid: "Diagram",
  mindmap: "Mind map",
};

export function viewTitle(view) {
  return view.title || VIEW_TYPE_LABELS[view.type] || view.id;
}

export function opensLabel(target, doc, model) {
  const view = doc.viewsById.get(target);
  if (view) return viewTitle(view);
  return model.items.get(target)?.title || target;
}

export function opensHref(ref, doc, model) {
  const raw = String(ref || "").trim();
  const id = raw.replace(/^#/, "");
  if (!id) return "";
  if (
    doc.viewsById.has(id) ||
    model.items.has(id) ||
    model.edgesById.has(id) ||
    model.headingIds.has(id)
  ) {
    return `#${id}`;
  }
  if (!raw.startsWith("#") && /[/.:]/.test(raw)) {
    return safeHref(raw);
  }
  return "";
}

export function OpenLink({ opens, className, label }) {
  const { doc, model } = useAtlas();
  const href = opensHref(opens, doc, model);
  if (!href) return null;
  return h(
    "a",
    {
      href,
      className,
      onClick: (e) => e.stopPropagation(),
    },
    label,
  );
}

export function itemMatches(item, q) {
  if (!q) return true;
  if (!item) return false;
  const hay = [
    item.id,
    item.title,
    item.subtitle,
    item.kind,
    item.file,
    item.md,
    ...(item.tags || []),
    ...(item.meta || []).flatMap((m) => [m.key, m.value]),
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

/** Item IDs matching `q` directly or via a connected edge label in `edges`. */
export function matchingItemIds(ids, items, edges, q) {
  if (!q) return null;
  const scope = new Set(ids);
  const matched = new Set();
  for (const id of scope) {
    if (itemMatches(items.get(id), q)) matched.add(id);
  }
  for (const e of edges) {
    if (!e.label?.toLowerCase().includes(q)) continue;
    if (scope.has(e.source)) matched.add(e.source);
    if (scope.has(e.target)) matched.add(e.target);
  }
  return matched;
}

const SAFE_URL_SCHEME_RE = /^(https?:|mailto:)/i;
const HAS_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** Returns `url` if it is a safe http(s)/mailto/anchor/relative URL, otherwise "". */
export function safeHref(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (s.startsWith("#") || s.startsWith("/") || s.startsWith("./") || s.startsWith("../")) {
    return s.startsWith("//") ? "" : s;
  }
  if (HAS_SCHEME_RE.test(s)) return SAFE_URL_SCHEME_RE.test(s) ? s : "";
  return s;
}

// Cards sharing a first tag form a group; a tag only one card carries stays ungrouped.
export function cardTagGroups(cards) {
  const byTag = new Map();
  for (const card of cards) {
    const tag = card.tags?.[0];
    if (!tag) continue;
    if (!byTag.has(tag)) byTag.set(tag, []);
    byTag.get(tag).push(card.id);
  }
  const groups = [];
  const grouped = new Set();
  for (const [tag, itemIds] of byTag) {
    if (itemIds.length < 2) continue;
    groups.push({ id: `tag-${tag}`, label: tag, itemIds });
    for (const id of itemIds) grouped.add(id);
  }
  return { groups, ungrouped: cards.map((c) => c.id).filter((id) => !grouped.has(id)) };
}

/** `path[:line[-end]]` → its parts; line and end stay strings so `#L12` keeps its text. */
export function parseFileRef(file) {
  const m = /^(.*?)(?::(\d+)(?:-(\d+))?)?$/.exec(String(file).trim());
  return { path: m[1], line: m[2] || "", end: m[3] || "" };
}

export function fileHref(file, source) {
  const base = safeHref(source);
  if (!base || !file) return "";
  const { path, line, end } = parseFileRef(file);
  const clean = path.replace(/\\/g, "/").replace(/^(?:\.\/|\/)+/, "");
  if (!clean) return "";
  const encoded = clean
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const anchor = line ? `#L${line}${end ? `-L${end}` : ""}` : "";
  return `${base.replace(/\/+$/, "")}/${encoded}${anchor}`;
}

export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = (text) => {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 1300);
      },
      () => {},
    );
  };
  return [copied, copy];
}

/** A `file=` reference: a source link plus copy when the page sets `source:`, else a copy pill. */
export function FileLink({ file, compact = false }) {
  const { doc } = useAtlas();
  const [copied, copy] = useCopy();
  const href = fileHref(file, doc.meta.source);
  const stop = (e) => e.stopPropagation();
  const onCopy = (e) => {
    e.stopPropagation();
    copy(file);
  };
  if (href) {
    return h(
      "span",
      { className: `atlas-file${compact ? " is-compact" : ""} nodrag nopan` },
      h(
        "a",
        {
          className: "atlas-file-link",
          href,
          target: "_blank",
          rel: "noopener noreferrer",
          title: `Open ${file}`,
          onClick: stop,
        },
        h("code", null, file),
        h(Icon, { name: "external", size: 12 }),
      ),
      h(
        "button",
        {
          type: "button",
          className: "atlas-file-copy",
          title: copied ? "Copied" : "Copy path",
          "aria-label": copied ? "Copied" : `Copy ${file}`,
          onClick: onCopy,
        },
        h(Icon, { name: copied ? "check" : "copy", size: 12 }),
      ),
    );
  }
  return h(
    "button",
    {
      type: "button",
      className: `atlas-file atlas-file-pill${compact ? " is-compact" : ""} nodrag nopan`,
      title: copied ? "Copied" : "Copy path",
      onClick: onCopy,
    },
    h("code", null, file),
    h(
      "span",
      { className: "atlas-file-state" },
      copied ? "Copied" : h(Icon, { name: "copy", size: 12 }),
    ),
  );
}

/**
 * The frame every visual block renders in: title, count, the block's own actions and the
 * Focus button. Focused, it fills the shell's stage between the outline and the inspector.
 */
export function BlockFrame({
  block,
  title,
  meta,
  actions,
  toolbar,
  focused = false,
  className = "",
  bodyClassName = "",
  bodyRef,
  children,
}) {
  const { focusView, exitFocus } = useAtlas();
  const label = title || VIEW_TYPE_LABELS[block.type] || "";
  return h(
    "figure",
    {
      className: `atlas-card atlas-block atlas-frame${focused ? " is-focused" : ""} ${className}`,
      "data-view-id": block.id,
      "data-view-type": block.type,
    },
    h(
      "figcaption",
      { className: "atlas-card-head atlas-frame-head" },
      h(
        "div",
        { className: "atlas-frame-title" },
        h("span", { className: "atlas-frame-icon" }, h(Icon, { name: block.type, size: 14 })),
        h("span", { className: "atlas-frame-label" }, label),
        meta ? h("span", { className: "atlas-graph-meta" }, meta) : null,
      ),
      h(
        "div",
        { className: "atlas-head-actions" },
        actions,
        focused
          ? h(
              "button",
              {
                type: "button",
                className: "atlas-btn atlas-btn-sm atlas-frame-exit",
                onClick: exitFocus,
                title: "Back to the document (Esc)",
              },
              h(Icon, { name: "close", size: 12 }),
              "Exit focus",
            )
          : h(
              "button",
              {
                type: "button",
                className: "atlas-icon-btn atlas-frame-focus",
                onClick: () => focusView(block.id),
                title: `Focus ${label}`,
                "aria-label": `Focus ${label}`,
              },
              h(Icon, { name: "focus", size: 14 }),
            ),
      ),
    ),
    toolbar || null,
    h(
      "div",
      { className: `atlas-card-body atlas-frame-body ${bodyClassName}`, ref: bodyRef },
      children,
    ),
  );
}
