import { marked } from "https://esm.sh/marked@15.0.7";
import React, { useEffect, useRef, useState } from "https://esm.sh/react@18.3.1";
import { headingId } from "../../skills/atlas/scripts/parser.js";
import { FileLink, Icon, OpenLink, opensLabel, safeHref, useAtlas, viewTitle } from "./ui.js";

const h = React.createElement;

function escapeAttr(value) {
  return String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
}

function createMarkdownRenderer(slugSeen = null) {
  const renderer = new marked.Renderer();
  if (slugSeen) {
    renderer.heading = function heading({ tokens, depth }) {
      // The parser assigns the same IDs to doc.toc / doc.outline from the Markdown source.
      const { id, body } = headingId(this.parser.parseInline(tokens), slugSeen, { html: true });
      return `<h${depth} id="${id}">${body}</h${depth}>\n`;
    };
  }
  renderer.link = function link({ href, title, tokens }) {
    const text = this.parser.parseInline(tokens);
    const safe = safeHref(href) || "#";
    const external = /^https?:\/\//i.test(safe);
    const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";
    const targetAttr = external ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${escapeAttr(safe)}"${titleAttr}${targetAttr}>${text}</a>`;
  };
  return renderer;
}

export function renderMarkdownHtml(md, slugSeen = null) {
  if (!md) return "";
  return marked.parse(md, { renderer: createMarkdownRenderer(slugSeen), gfm: true, breaks: false });
}

export function renderInlineMarkdownHtml(md) {
  if (!md) return "";
  return marked.parseInline(md, { renderer: createMarkdownRenderer(), gfm: true });
}

export function attachCodeCopyButtons(container) {
  if (!container) return;
  for (const pre of container.querySelectorAll("pre")) {
    if (pre.querySelector(".atlas-code-copy")) continue;
    const code = pre.querySelector("code");
    if (!code) continue;
    pre.classList.add("atlas-pre-wrap");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "atlas-code-copy";
    btn.textContent = "Copy";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      navigator.clipboard?.writeText(code.textContent || "").then(
        () => {
          btn.textContent = "Copied";
          setTimeout(() => {
            btn.textContent = "Copy";
          }, 1400);
        },
        () => {},
      );
    });
    pre.appendChild(btn);
  }
}

export function Lightbox({ image, onClose }) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [image?.src]);

  useEffect(() => {
    if (!image) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      } else if (e.key === "+" || e.key === "=") {
        setZoom((z) => Math.min(6, Number((z * 1.25).toFixed(2))));
      } else if (e.key === "-") {
        setZoom((z) => Math.max(1, Number((z / 1.25).toFixed(2))));
      } else if (e.key === "0") {
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [image, onClose]);

  if (!image) return null;

  const onWheel = (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setZoom((z) => {
      const next = Math.min(6, Math.max(1, Number((z * factor).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const onPointerDown = (e) => {
    if (e.target.closest(".atlas-lb-toolbar")) return;
    if (e.target === e.currentTarget) {
      onClose();
      return;
    }
    e.preventDefault();
    dragRef.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    setOffset({ x: e.clientX - dragRef.current.x, y: e.clientY - dragRef.current.y });
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  return h(
    "div",
    {
      className: "atlas-lightbox",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": image.caption || "Image preview",
      onWheel,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
    h(
      "div",
      { className: "atlas-lb-toolbar" },
      image.caption ? h("span", { className: "atlas-lb-caption" }, image.caption) : null,
      h(
        "div",
        { className: "atlas-lb-actions" },
        h(
          "button",
          {
            type: "button",
            className: "atlas-btn",
            "aria-label": "Zoom out",
            onClick: () => setZoom((z) => Math.max(1, Number((z / 1.25).toFixed(2)))),
          },
          "−",
        ),
        h("span", { className: "atlas-lb-zoom" }, `${Math.round(zoom * 100)}%`),
        h(
          "button",
          {
            type: "button",
            className: "atlas-btn",
            "aria-label": "Zoom in",
            onClick: () => setZoom((z) => Math.min(6, Number((z * 1.25).toFixed(2)))),
          },
          "+",
        ),
        h(
          "button",
          {
            type: "button",
            className: "atlas-btn",
            onClick: () => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            },
          },
          "Reset",
        ),
        h(
          "button",
          {
            type: "button",
            className: "atlas-btn",
            onClick: onClose,
          },
          "Close",
        ),
      ),
    ),
    h("img", {
      src: image.src,
      alt: image.caption || "",
      className: "atlas-lb-img",
      draggable: false,
      style: {
        transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
        cursor: zoom > 1 ? "grab" : "zoom-in",
      },
    }),
  );
}

// Wires a rendered Markdown container: code blocks get Copy, images open the lightbox.
export function useProseEnhancements(ref, deps, openLightbox) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    attachCodeCopyButtons(el);
    const onClick = (e) => {
      const img = e.target.closest("img");
      if (img?.src)
        openLightbox({ src: img.getAttribute("src") || img.src, caption: img.alt || "" });
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, [...deps, openLightbox]);
}

// The kinds the skill documents only pick a color, which the dots and node borders already show;
// any other word an author gave as a kind is a label worth printing.
const COLOR_KINDS = new Set([
  "primary",
  "accent",
  "teal",
  "amber",
  "rose",
  "violet",
  "slate",
  "neutral",
]);

function KindDot({ kind }) {
  return h("span", { className: "atlas-nav-dot", "data-kind": kind || "neutral" });
}

function InspectorHead({ title, subtitle, onExpand, children }) {
  return h(
    "div",
    { className: "atlas-details-head" },
    h(
      "div",
      { className: "atlas-details-title-row" },
      h("h2", { className: "atlas-sidebar-title" }, title),
      onExpand
        ? h(
            "button",
            {
              type: "button",
              className: "atlas-icon-btn",
              "aria-label": "Open as full page",
              title: "Open as full page",
              onClick: onExpand,
            },
            h(Icon, { name: "focus", size: 14 }),
          )
        : null,
    ),
    subtitle ? h("p", { className: "atlas-sidebar-sub" }, subtitle) : null,
    children,
  );
}

function ViewPills({ viewIds, label }) {
  const { doc, focus, focusView } = useAtlas();
  const views = viewIds.map((id) => doc.viewsById.get(id)).filter(Boolean);
  if (views.length === 0) return null;
  return h(
    "section",
    { className: "atlas-details-section" },
    h("h3", null, label),
    h(
      "div",
      { className: "atlas-view-pills" },
      ...views.map((v) =>
        h(
          "button",
          {
            key: v.id,
            type: "button",
            className: `atlas-view-pill${v.id === focus ? " is-current" : ""}`,
            onClick: () => focusView(v.id),
            title: `Focus ${viewTitle(v)}`,
          },
          h(Icon, { name: v.type, size: 12 }),
          h("span", null, viewTitle(v)),
        ),
      ),
    ),
  );
}

function RelationList({ title, rows }) {
  const { selectItem, selectEdge } = useAtlas();
  if (rows.length === 0) return null;
  return h(
    "section",
    { className: "atlas-details-section" },
    h("h3", null, `${title} · ${rows.length}`),
    h(
      "div",
      { className: "atlas-rel-list" },
      ...rows.map(({ edge, neighbor }) =>
        h(
          "div",
          { key: edge.id, className: "atlas-rel-row" },
          h(
            "button",
            {
              type: "button",
              className: "atlas-rel-label",
              "data-style": edge.style,
              title: "Inspect this relation",
              onClick: () => selectEdge(edge.id),
            },
            edge.label || "related",
          ),
          h(
            "button",
            {
              type: "button",
              className: "atlas-rel-node",
              title: `Inspect ${neighbor.title}`,
              onClick: () => selectItem(neighbor.id, { reveal: true }),
            },
            h(KindDot, { kind: neighbor.kind }),
            h("span", { className: "atlas-rel-node-title" }, neighbor.title),
          ),
        ),
      ),
    ),
  );
}

function ItemDetails({ item, fullPage = false }) {
  const { doc, model, openLightbox, focusItem } = useAtlas();
  const bodyRef = useRef(null);
  useProseEnhancements(bodyRef, [item.id, item.md], openLightbox);

  const relations = (end, other) => {
    const seen = new Set();
    const rows = [];
    for (const edge of doc.edges) {
      if (edge[end] !== item.id || seen.has(edge.id)) continue;
      const neighbor = model.items.get(edge[other]);
      if (!neighbor) continue;
      seen.add(edge.id);
      rows.push({ edge, neighbor });
    }
    return rows;
  };
  const incoming = relations("target", "source");
  const outgoing = relations("source", "target");
  const safeLink = safeHref(item.link);
  const showSnippet = item.codeSnippet && !item.md.includes(item.codeSnippet);
  const namedKind = COLOR_KINDS.has(item.kind) ? "" : item.kind;

  return h(
    React.Fragment,
    null,
    h(
      InspectorHead,
      {
        title: item.title,
        subtitle: item.subtitle,
        onExpand: fullPage ? null : () => focusItem(item.id),
      },
      namedKind || item.tags.length > 0
        ? h(
            "div",
            { className: "atlas-sidebar-badges" },
            namedKind ? h("span", { className: "atlas-pill" }, namedKind) : null,
            ...item.tags.map((t) =>
              h("span", { key: t, className: "atlas-pill atlas-pill-muted" }, t),
            ),
          )
        : null,
    ),
    h(
      "div",
      { className: "atlas-sidebar-content" },
      item.img
        ? h(
            "button",
            {
              type: "button",
              className: "atlas-sidebar-shot",
              onClick: () => openLightbox({ src: item.img, caption: item.title }),
            },
            h("img", { src: item.img, alt: item.title }),
            h("span", { className: "atlas-sidebar-shot-cap" }, "Zoom ↗"),
          )
        : null,
      item.video
        ? h("video", {
            className: "atlas-sidebar-video",
            src: item.video,
            controls: true,
            muted: true,
            playsInline: true,
          })
        : null,
      item.file || safeLink || item.opens
        ? h(
            "div",
            { className: "atlas-sidebar-links" },
            item.file ? h(FileLink, { file: item.file }) : null,
            safeLink
              ? h(
                  "a",
                  {
                    className: "atlas-meta-chip atlas-ext-link",
                    href: safeLink,
                    target: "_blank",
                    rel: "noopener noreferrer",
                  },
                  h("span", null, safeLink.replace(/^https?:\/\//, "")),
                  h(Icon, { name: "external", size: 12 }),
                )
              : null,
            item.opens
              ? h(OpenLink, {
                  opens: item.opens,
                  className: "atlas-btn atlas-btn-primary atlas-sidebar-drill",
                  label: `Open ${opensLabel(item.opens, doc, model)} ↘`,
                })
              : null,
          )
        : null,
      item.md
        ? h("div", {
            ref: bodyRef,
            className: "atlas-prose atlas-sidebar-md",
            dangerouslySetInnerHTML: { __html: renderMarkdownHtml(item.md) },
          })
        : null,
      showSnippet
        ? h(
            "div",
            {
              className: "atlas-prose atlas-sidebar-md",
              ref: (el) => attachCodeCopyButtons(el),
            },
            h("pre", null, h("code", null, item.codeSnippet)),
          )
        : null,
      item.meta.length > 0
        ? h(
            "dl",
            { className: "atlas-facts" },
            ...item.meta.map((m, i) =>
              h(
                "div",
                { key: `${m.key}-${i}`, className: "atlas-fact" },
                h("dt", null, m.key),
                h("dd", { dangerouslySetInnerHTML: { __html: renderInlineMarkdownHtml(m.value) } }),
              ),
            ),
          )
        : null,
      h(RelationList, { title: "Outgoing", rows: outgoing }),
      h(RelationList, { title: "Incoming", rows: incoming }),
      h(ViewPills, { viewIds: item.appearsIn, label: "Appears in" }),
    ),
  );
}

function EdgeEnd({ item, role }) {
  const { selectItem } = useAtlas();
  return h(
    "button",
    {
      type: "button",
      className: "atlas-edge-end",
      onClick: () => selectItem(item.id, { reveal: true }),
      title: `Inspect ${item.title}`,
    },
    h("span", { className: "atlas-edge-end-role" }, role),
    h(
      "span",
      { className: "atlas-edge-end-title" },
      h(KindDot, { kind: item.kind }),
      h("span", null, item.title),
    ),
    item.subtitle ? h("span", { className: "atlas-edge-end-sub" }, item.subtitle) : null,
  );
}

function EdgeDetails({ edge }) {
  const { model } = useAtlas();
  const source = model.items.get(edge.source);
  const target = model.items.get(edge.target);
  return h(
    React.Fragment,
    null,
    h(
      InspectorHead,
      { title: edge.label || "Relation" },
      h(
        "div",
        { className: "atlas-sidebar-badges" },
        h(
          "span",
          { className: "atlas-pill atlas-pill-muted", "data-style": edge.style },
          edge.style,
        ),
      ),
    ),
    h(
      "div",
      { className: "atlas-sidebar-content" },
      h(
        "div",
        { className: "atlas-edge-ends" },
        source ? h(EdgeEnd, { item: source, role: "Source" }) : null,
        h(
          "span",
          { className: "atlas-edge-arrow", "aria-hidden": "true" },
          h(Icon, { name: "arrowRight" }),
        ),
        target ? h(EdgeEnd, { item: target, role: "Target" }) : null,
      ),
      h(ViewPills, { viewIds: [edge.view], label: "Declared in" }),
    ),
  );
}

function EmptyDetails() {
  const { doc, focus, model, selectItem } = useAtlas();
  const view = focus ? doc.viewsById.get(focus) : null;
  const ids = view ? model.viewItemIds.get(view.id) || [] : [];
  return h(
    React.Fragment,
    null,
    h(InspectorHead, {
      title: view ? viewTitle(view) : doc.meta.title,
    }),
    h(
      "div",
      { className: "atlas-sidebar-content" },
      h(
        "p",
        { className: "atlas-empty-note" },
        ids.length > 0
          ? "Select an item or a relation to inspect it."
          : "Select a card, milestone, node or relation to inspect it.",
      ),
      ids.length > 0
        ? h(
            "div",
            { className: "atlas-rel-list" },
            ...ids.map((id) => {
              const item = model.items.get(id);
              return h(
                "button",
                {
                  key: id,
                  type: "button",
                  className: "atlas-rel-node",
                  onClick: () => selectItem(id, { reveal: true }),
                },
                h(KindDot, { kind: item.kind }),
                h("span", { className: "atlas-rel-node-title" }, item.title),
              );
            }),
          )
        : null,
    ),
  );
}

export function ItemPage({ item, onExit }) {
  return h(
    "div",
    { className: "atlas-item-page" },
    h(
      "div",
      { className: "atlas-item-page-bar" },
      h(
        "button",
        {
          type: "button",
          className: "atlas-btn atlas-btn-sm",
          onClick: onExit,
        },
        h(Icon, { name: "back", size: 13 }),
        h("span", null, "Back"),
      ),
    ),
    h("article", { className: "atlas-item-page-card" }, h(ItemDetails, { item, fullPage: true })),
  );
}

/**
 * The shell's right panel, in reading and focused views alike: the selected item (body,
 * facts, source link, relations, views it appears in) or the selected relation.
 */
export function DetailsInspector({ width, onResize }) {
  const { doc, model, selection } = useAtlas();
  const dragCleanupRef = useRef(null);
  useEffect(() => () => dragCleanupRef.current?.(), []);

  const startResize = (e) => {
    e.preventDefault();
    dragCleanupRef.current?.();
    const startX = e.clientX;
    const startW = width;
    const onMove = (mv) => onResize(Math.min(640, Math.max(280, startW + (startX - mv.clientX))));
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

  const item = selection?.kind === "item" ? model.items.get(selection.id) : null;
  const edge = selection?.kind === "edge" ? doc.edges.find((e) => e.id === selection.id) : null;

  return h(
    "aside",
    { className: "atlas-details", "aria-label": "Details" },
    h("div", {
      className: "atlas-resizer",
      role: "separator",
      "aria-orientation": "vertical",
      "aria-label": "Resize details panel",
      onPointerDown: startResize,
    }),
    h(
      "div",
      {
        className: "atlas-details-panel",
        key: selection ? `${selection.kind}:${selection.id}` : "none",
      },
      item ? h(ItemDetails, { item }) : edge ? h(EdgeDetails, { edge }) : h(EmptyDetails),
    ),
  );
}
