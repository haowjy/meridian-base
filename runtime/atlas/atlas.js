import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "https://esm.sh/react@18.3.1";
import { flushSync } from "https://esm.sh/react-dom@18.3.1";
import { createRoot } from "https://esm.sh/react-dom@18.3.1/client";
import { parseAtlas } from "../../skills/atlas/scripts/parser.js";
import { CalloutBlock, TabsBlock, ViewBlock } from "./blocks.js";
import { OutlineSidebar } from "./outline.js";
import {
  DetailsInspector,
  ItemPage,
  Lightbox,
  renderMarkdownHtml,
  useProseEnhancements,
} from "./sidebar.js";
import { AtlasContext, Icon, matchingItemIds, safeHref, viewTitle } from "./ui.js";

const h = React.createElement;
const XYFLOW_CSS = "https://esm.sh/@xyflow/react@12.6.0/dist/style.css";
const NARROW_QUERY = "(max-width: 1023px)";

/** A host page's `light` or `dark` on `<html data-atlas-theme>`, or null when it set neither. */
function hostTheme() {
  const value = document.documentElement.dataset.atlasTheme;
  return value === "light" || value === "dark" ? value : null;
}

function ensureStylesheet(href, id) {
  if (document.getElementById(id)) return;
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [query]);
  return matches;
}

/** Lookup maps derived from the parsed document for the shell and its views. */
function buildModel(doc) {
  return {
    items: doc.items,
    viewItemIds: new Map(doc.views.map((v) => [v.id, v.itemIds])),
    edgesById: new Map(doc.edges.map((e) => [e.id, e])),
    headingIds: new Set(doc.headings.map((hd) => hd.id)),
  };
}

function initialCollapsed(doc) {
  const map = new Map();
  for (const view of doc.views) {
    if (view.type !== "graph") continue;
    const ids = view.block.groups.filter((g) => g.collapsed).map((g) => g.id);
    if (ids.length > 0) map.set(view.id, new Set(ids));
  }
  return map;
}

// `#view/item`, `#view/edge`, `#view`, `#item`, `#edge`; anything else names a heading.
function parseHash(hash, doc, model) {
  const stripped = String(hash || "").replace(/^#/, "");
  let raw = stripped;
  try {
    raw = decodeURIComponent(stripped);
  } catch {
    // Malformed percent-encoding falls back to the raw fragment.
  }
  if (!raw) return { focus: null, selection: null };
  const sel = (id) =>
    model.items.has(id)
      ? { kind: "item", id }
      : model.edgesById.has(id)
        ? { kind: "edge", id }
        : null;
  const [first, second] = raw.split("/");
  if (first === "page" && second && model.items.has(second)) {
    return { focus: `page:${second}`, selection: { kind: "item", id: second } };
  }
  if (second !== undefined) {
    return doc.viewsById.has(first) ? { focus: first, selection: sel(second) } : null;
  }
  if (doc.viewsById.has(first)) return { focus: first, selection: null };
  const selection = sel(first);
  if (selection) return { focus: null, selection };
  return model.headingIds.has(first) ? { heading: first } : null;
}

function hashFor(focus, selection) {
  if (focus?.startsWith("page:")) return `#page/${focus.slice(5)}`;
  if (focus && selection) return `#${focus}/${selection.id}`;
  if (focus) return `#${focus}`;
  return selection ? `#${selection.id}` : "";
}

function ProseBlock({ html, onOpenLightbox }) {
  const ref = useRef(null);
  useProseEnhancements(ref, [html], onOpenLightbox);
  return h("div", {
    ref,
    className: "atlas-prose",
    dangerouslySetInnerHTML: { __html: html },
  });
}

function IconButton({ icon, label, active, onClick, className = "" }) {
  return h(
    "button",
    {
      type: "button",
      className: `atlas-icon-btn${active ? " is-active" : ""} ${className}`,
      onClick,
      title: label,
      "aria-label": label,
      "aria-pressed": active === undefined ? undefined : active,
    },
    h(Icon, { name: icon }),
  );
}

function AtlasApp({ doc }) {
  const model = useMemo(() => buildModel(doc), [doc]);
  const initial = useMemo(() => {
    const fromHash = parseHash(window.location.hash, doc, model);
    if (fromHash && !fromHash.heading) return fromHash;
    const focus = doc.viewsById.has(doc.meta.focus) ? doc.meta.focus : null;
    return { focus, selection: null, heading: fromHash?.heading };
  }, [doc, model]);

  const narrow = useMediaQuery(NARROW_QUERY);
  const [focus, setFocus] = useState(initial.focus);
  const [selection, setSelection] = useState(initial.selection);
  const [leftOpen, setLeftOpen] = useState(
    () => !window.matchMedia?.(NARROW_QUERY).matches && (doc.outline.length > 0 || initial.focus),
  );
  const [rightOpen, setRightOpen] = useState(
    () => Boolean(initial.selection) && !initial.focus?.startsWith("page:"),
  );
  const [detailsWidth, setDetailsWidth] = useState(360);
  // `pref` is "auto" or a choice; it is boxed so a host clearing the attribute re-renders, and the
  // effect below writes the attribute back even when the shown theme hasn't changed.
  const [themeChoice, setThemeChoice] = useState(() => ({ pref: hostTheme() ?? doc.meta.theme }));
  const systemTheme = useMediaQuery("(prefers-color-scheme: dark)") ? "dark" : "light";
  const [lightbox, setLightbox] = useState(null);
  const [search, setSearch] = useState("");
  const [relayoutTick, setRelayoutTick] = useState(0);
  const [focusLayout, setFocusLayout] = useState("grid");
  const [collapsed, setCollapsedMap] = useState(() => initialCollapsed(doc));

  const focusRef = useRef(focus);
  focusRef.current = focus;
  const narrowRef = useRef(narrow);
  narrowRef.current = narrow;
  const savedScrollRef = useRef(0);
  const restoreScrollRef = useRef(null);
  const canvasCmdRef = useRef(null);
  const articleRef = useRef(null);
  const stageRef = useRef(null);

  const theme = themeChoice.pref === "auto" ? systemTheme : themeChoice.pref;
  const themeWatchRef = useRef(null);

  // A host sets `<html data-atlas-theme>` to choose the theme. The runtime also writes the resolved
  // theme there (the stylesheets select on it), so it drops its own writes from the observer;
  // whatever the observer still sees came from the host. `flushSync` puts the attribute back before
  // the next paint when a host removes it: without it the page flashes light.
  useLayoutEffect(() => {
    const watch = new MutationObserver(() =>
      flushSync(() => setThemeChoice({ pref: hostTheme() ?? doc.meta.theme })),
    );
    watch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-atlas-theme"],
    });
    themeWatchRef.current = watch;
    return () => watch.disconnect();
  }, [doc]);

  // A layout effect, so the attribute is set before any block's effect reads the theme's colors.
  useLayoutEffect(() => {
    document.documentElement.dataset.atlasTheme = theme;
    themeWatchRef.current.takeRecords();
  }, [theme, themeChoice]);

  // The document stays mounted under the focused view, so leaving focus finds the page as
  // it was; the saved offset covers a scroll the browser dropped while the page was locked.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("atlas-is-focused", focus != null);
    if (focus == null && restoreScrollRef.current != null) {
      window.scrollTo({ top: restoreScrollRef.current, behavior: "instant" });
      restoreScrollRef.current = null;
    }
  }, [focus]);

  const focusView = useCallback(
    (id) => {
      if (!doc.viewsById.has(id)) return;
      if (focusRef.current == null) savedScrollRef.current = window.scrollY;
      if (focusRef.current !== id) setFocusLayout("grid");
      setFocus(id);
    },
    [doc],
  );

  const exitFocus = useCallback(() => {
    if (focusRef.current == null) return;
    restoreScrollRef.current = savedScrollRef.current;
    setFocus(null);
  }, []);

  const scrollToHeading = useCallback((id) => {
    const go = () =>
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (focusRef.current == null) {
      go();
      return;
    }
    restoreScrollRef.current = null;
    setFocus(null);
    requestAnimationFrame(go);
  }, []);

  const scrollToView = useCallback((id) => {
    articleRef.current
      ?.querySelector(`[data-view-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const revealItem = useCallback((id) => {
    if (focusRef.current && canvasCmdRef.current?.centerNode(id)) return;
    const root = focusRef.current ? stageRef.current : articleRef.current;
    root
      ?.querySelector(`[data-item-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  const revealGroup = useCallback(
    (gid, itemIds) => {
      if (canvasCmdRef.current?.focusGroup(gid)) return;
      if (itemIds[0]) revealItem(itemIds[0]);
    },
    [revealItem],
  );

  const focusItem = useCallback(
    (id) => {
      if (!model.items.has(id)) return;
      if (focusRef.current == null) savedScrollRef.current = window.scrollY;
      setFocus(`page:${id}`);
      setSelection({ kind: "item", id });
      setRightOpen(false);
      if (narrowRef.current) setLeftOpen(false);
    },
    [model],
  );

  const selectItem = useCallback(
    (id, { reveal = false } = {}) => {
      if (!model.items.has(id)) return;
      if (focusRef.current?.startsWith("page:")) {
        focusItem(id);
        return;
      }
      setSelection({ kind: "item", id });
      setRightOpen(true);
      if (narrowRef.current) setLeftOpen(false);
      if (reveal) requestAnimationFrame(() => revealItem(id));
    },
    [model, revealItem, focusItem],
  );

  const selectEdge = useCallback(
    (id) => {
      if (!model.edgesById.has(id)) return;
      setSelection({ kind: "edge", id });
      setRightOpen(true);
      if (narrowRef.current) setLeftOpen(false);
    },
    [model],
  );

  const clearSelection = useCallback(() => {
    setSelection(null);
    if (narrowRef.current) setRightOpen(false);
  }, []);

  /** Resolve a `#ref` link to a view, item, relation, or heading. */
  const resolve = useCallback(
    (ref) => {
      const id = String(ref || "").replace(/^#/, "");
      if (!id) return false;
      if (doc.viewsById.has(id)) {
        focusView(id);
        return true;
      }
      if (model.items.has(id)) {
        selectItem(id, { reveal: true });
        return true;
      }
      if (model.edgesById.has(id)) {
        selectEdge(id);
        return true;
      }
      if (model.headingIds.has(id)) {
        scrollToHeading(id);
        return true;
      }
      return false;
    },
    [doc, model, focusView, selectItem, selectEdge, scrollToHeading],
  );

  const collapsedFor = useCallback((viewId) => collapsed.get(viewId), [collapsed]);
  const setCollapsed = useCallback((viewId, ids) => {
    setCollapsedMap((prev) => new Map(prev).set(viewId, ids));
  }, []);
  const setGroupOpen = useCallback((viewId, gid, open) => {
    setCollapsedMap((prev) => {
      const ids = new Set(prev.get(viewId));
      if (open) ids.delete(gid);
      else ids.add(gid);
      return new Map(prev).set(viewId, ids);
    });
  }, []);
  const toggleGroup = useCallback((viewId, gid) => {
    setCollapsedMap((prev) => {
      const ids = new Set(prev.get(viewId));
      if (ids.has(gid)) ids.delete(gid);
      else ids.add(gid);
      return new Map(prev).set(viewId, ids);
    });
  }, []);

  // Hash ⇄ state. A focus change pushes a history entry so Back leaves the focused view.
  const lastFocusWrittenRef = useRef(focus);
  useEffect(() => {
    const next = hashFor(focus, selection);
    const current = window.location.hash;
    const focusChanged = lastFocusWrittenRef.current !== focus;
    lastFocusWrittenRef.current = focus;
    if (current === next || (!next && !current)) return;
    // A heading anchor is the reader's own place in the page; nothing selected keeps it.
    if (!next && model.headingIds.has(current.slice(1))) return;
    const url = `${window.location.pathname}${window.location.search}${next}`;
    try {
      if (focusChanged) window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    } catch {
      // A sandboxed srcdoc frame has an opaque origin and refuses history writes; the view still works, just without a URL.
    }
  }, [focus, selection, model]);

  useEffect(() => {
    const apply = () => {
      const parsed = parseHash(window.location.hash, doc, model);
      if (!parsed) return;
      if (parsed.heading) {
        setSelection(null);
        if (narrowRef.current) setRightOpen(false);
        scrollToHeading(parsed.heading);
        return;
      }
      if (parsed.focus?.startsWith("page:")) {
        focusItem(parsed.focus.slice(5));
        return;
      }
      if (parsed.focus) focusView(parsed.focus);
      else exitFocus();
      setSelection(parsed.selection);
      if (parsed.selection) setRightOpen(true);
      else if (narrowRef.current) setRightOpen(false);
    };
    window.addEventListener("hashchange", apply);
    window.addEventListener("popstate", apply);
    return () => {
      window.removeEventListener("hashchange", apply);
      window.removeEventListener("popstate", apply);
    };
  }, [doc, model, focusView, focusItem, exitFocus, scrollToHeading]);

  // A deep link into the document lands on its heading or item once the blocks render.
  useEffect(() => {
    if (initial.heading) {
      requestAnimationFrame(() => document.getElementById(initial.heading)?.scrollIntoView());
    } else if (!initial.focus && initial.selection?.kind === "item") {
      requestAnimationFrame(() => revealItem(initial.selection.id));
    }
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || lightbox) return;
      if (e.target.closest?.("input, textarea, select")) return;
      if (focusRef.current != null) exitFocus();
      else if (selection) clearSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, selection, exitFocus, clearSelection]);

  const onClickCapture = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const link = e.target.closest?.('a[href^="#"]');
    if (!link) return;
    if (resolve(link.getAttribute("href"))) {
      e.preventDefault();
      e.stopPropagation();
      if (narrow) setLeftOpen(false);
    }
  };

  const ctx = useMemo(
    () => ({
      doc,
      model,
      theme,
      focus,
      selection,
      search,
      relayoutTick,
      focusLayout,
      setFocusLayout,
      canvasCmdRef,
      focusView,
      focusItem,
      exitFocus,
      selectItem,
      selectEdge,
      clearSelection,
      revealGroup,
      scrollToHeading,
      scrollToView,
      openLightbox: setLightbox,
      collapsedFor,
      setCollapsed,
      setGroupOpen,
      toggleGroup,
    }),
    [
      doc,
      model,
      theme,
      focus,
      selection,
      search,
      relayoutTick,
      focusLayout,
      focusView,
      focusItem,
      exitFocus,
      selectItem,
      selectEdge,
      clearSelection,
      revealGroup,
      scrollToHeading,
      scrollToView,
      collapsedFor,
      setCollapsed,
      setGroupOpen,
      toggleGroup,
    ],
  );

  // Prose HTML uses the shared heading slug counter, so outline links match heading IDs.
  const renderedBlocks = useMemo(() => {
    const slugSeen = new Map();
    return doc.blocks.map((block) =>
      block.type === "prose"
        ? { ...block, html: renderMarkdownHtml(block.markdown, slugSeen) }
        : block,
    );
  }, [doc.blocks]);

  const focusedView = focus && doc.viewsById.has(focus) ? doc.viewsById.get(focus) : null;
  const focusedItem = focus?.startsWith("page:") ? model.items.get(focus.slice(5)) || null : null;
  const selectedTitle =
    selection?.kind === "item"
      ? model.items.get(selection.id)?.title
      : selection?.kind === "edge"
        ? model.edgesById.get(selection.id)?.label || "Relation"
        : "";
  const q = search.trim().toLowerCase();
  const scopeIds = focusedView
    ? model.viewItemIds.get(focusedView.id) || []
    : [...model.items.keys()];
  const scopeEdges = focusedView?.type === "graph" ? focusedView.block.edges : doc.edges;
  const matchCount = q ? matchingItemIds(scopeIds, model.items, scopeEdges, q).size : 0;
  const canRelayout =
    focusedView?.type === "graph" || (focusedView?.type === "cards" && focusLayout === "canvas");
  const leftLabel = leftOpen
    ? focus
      ? "Hide views and layers"
      : "Hide outline"
    : focus
      ? "Show views and layers"
      : "Show outline";
  const nextTheme = theme === "dark" ? "light" : "dark";
  const parentHref = doc.meta.parent ? safeHref(doc.meta.parent.href) : "";

  const header = h(
    "header",
    { className: "atlas-header" },
    h(
      "div",
      { className: "atlas-header-left" },
      h(IconButton, {
        icon: "panelLeft",
        label: leftLabel,
        active: Boolean(leftOpen),
        onClick: () =>
          setLeftOpen((o) => {
            if (!o && narrow) setRightOpen(false);
            return !o;
          }),
      }),
      h(
        "nav",
        { className: "atlas-breadcrumbs", "aria-label": "Location" },
        parentHref
          ? h(
              React.Fragment,
              null,
              h(
                "a",
                {
                  className: "atlas-crumb-btn atlas-parent-link",
                  href: parentHref,
                  title: `Back to ${doc.meta.parent.label}`,
                },
                `← ${doc.meta.parent.label}`,
              ),
              h("span", { className: "atlas-crumb-sep", "aria-hidden": "true" }, "›"),
            )
          : null,
        h(
          focus ? "button" : "h1",
          {
            className: `atlas-site-title${focus ? " is-link" : ""}`,
            title: doc.meta.subtitle ? `${doc.meta.title} — ${doc.meta.subtitle}` : doc.meta.title,
            ...(focus ? { type: "button", onClick: exitFocus } : {}),
          },
          doc.meta.title,
        ),
        focusedView
          ? h(
              React.Fragment,
              null,
              h("span", { className: "atlas-crumb-sep", "aria-hidden": "true" }, "›"),
              h("span", { className: "atlas-crumb-current" }, viewTitle(focusedView)),
            )
          : null,
        focusedItem
          ? h(
              React.Fragment,
              null,
              h("span", { className: "atlas-crumb-sep", "aria-hidden": "true" }, "›"),
              h("span", { className: "atlas-crumb-current" }, focusedItem.title),
            )
          : null,
        focusedView && selectedTitle
          ? h(
              React.Fragment,
              null,
              h(
                "span",
                { className: "atlas-crumb-sep atlas-crumb-item", "aria-hidden": "true" },
                "›",
              ),
              h("span", { className: "atlas-crumb-current atlas-crumb-item" }, selectedTitle),
            )
          : null,
      ),
    ),
    h(
      "div",
      { className: "atlas-header-right" },
      !focusedItem
        ? h(
            "div",
            { className: "atlas-search" },
            h("input", {
              type: "search",
              className: "atlas-search-input",
              placeholder: "Filter…",
              "aria-label": focusedView ? `Filter ${viewTitle(focusedView)}` : "Filter items",
              value: search,
              onChange: (e) => setSearch(e.target.value),
            }),
            q
              ? h("span", { className: "atlas-search-count" }, `${matchCount}/${scopeIds.length}`)
              : null,
          )
        : null,
      canRelayout
        ? h(IconButton, {
            icon: "relayout",
            label: "Re-layout canvas",
            onClick: () => setRelayoutTick((t) => t + 1),
          })
        : null,
      h(IconButton, {
        icon: theme === "dark" ? "sun" : "moon",
        label: `Switch to ${nextTheme} theme`,
        onClick: () => {
          setThemeChoice({ pref: nextTheme });
          window.dispatchEvent(new CustomEvent("atlas-theme", { detail: nextTheme }));
        },
      }),
      h(IconButton, {
        icon: "panelRight",
        label: rightOpen ? "Hide details" : "Show details",
        active: rightOpen,
        onClick: () =>
          setRightOpen((o) => {
            if (!o && narrow) setLeftOpen(false);
            return !o;
          }),
      }),
    ),
  );

  const article = h(
    "main",
    {
      className: "atlas-article-wrap",
      ref: articleRef,
      inert: focus ? "" : undefined,
      "aria-hidden": focus ? "true" : undefined,
    },
    h(
      "div",
      { className: "atlas-article" },
      doc.errors.length > 0
        ? h(
            "div",
            { className: "atlas-block-error" },
            h("strong", null, `Atlas parse warnings (${doc.errors.length}): `),
            doc.errors.map((e) => `L${e.line}: ${e.message}`).join(" · "),
          )
        : null,
      ...renderedBlocks.map((block, idx) => {
        const key = `${block.type}-${block.line}-${idx}`;
        if (block.type === "prose") {
          return h(ProseBlock, { key, html: block.html, onOpenLightbox: setLightbox });
        }
        if (block.type === "callout") return h(CalloutBlock, { key, block });
        if (block.type === "tabs") return h(TabsBlock, { key, block });
        return h(ViewBlock, { key, block });
      }),
    ),
  );

  return h(
    AtlasContext.Provider,
    { value: ctx },
    h(
      "div",
      {
        className: `atlas-app${focus ? " is-focused" : ""}${leftOpen ? " has-left" : ""}${rightOpen ? " has-right" : ""}`,
        style: { "--details-w": `${detailsWidth}px` },
        onClickCapture,
      },
      header,
      h(
        "div",
        { className: "atlas-shell" },
        leftOpen
          ? h(OutlineSidebar, { onNavigate: () => (narrow ? setLeftOpen(false) : null) })
          : null,
        article,
        focusedView
          ? h(
              "section",
              {
                className: "atlas-focus-stage",
                ref: stageRef,
                "aria-label": viewTitle(focusedView),
              },
              h(ViewBlock, { key: focusedView.id, block: focusedView.block, focused: true }),
            )
          : null,
        focusedItem
          ? h(
              "section",
              {
                className: "atlas-focus-stage atlas-item-stage",
                ref: stageRef,
                "aria-label": focusedItem.title,
              },
              h(ItemPage, { key: focusedItem.id, item: focusedItem, onExit: exitFocus }),
            )
          : null,
        rightOpen ? h(DetailsInspector, { width: detailsWidth, onResize: setDetailsWidth }) : null,
        narrow && leftOpen
          ? h("div", {
              className: "atlas-scrim",
              "aria-hidden": "true",
              onClick: () => setLeftOpen(false),
            })
          : null,
      ),
      h(Lightbox, { image: lightbox, onClose: () => setLightbox(null) }),
    ),
  );
}

function boot() {
  ensureStylesheet(XYFLOW_CSS, "atlas-xyflow-css");
  ensureStylesheet(new URL("./styles/tokens.css", import.meta.url).href, "atlas-tokens-css");
  ensureStylesheet(new URL("./styles/layout.css", import.meta.url).href, "atlas-layout-css");
  ensureStylesheet(new URL("./styles/graph.css", import.meta.url).href, "atlas-graph-css");
  ensureStylesheet(new URL("./styles/blocks.css", import.meta.url).href, "atlas-blocks-css");

  const mdScript = document.querySelector('script[type="text/markdown"]');
  const doc = parseAtlas(
    mdScript ? document.documentElement.outerHTML : document.body?.textContent || "",
  );
  if (doc.meta.title && !document.title) {
    document.title = doc.meta.title;
  }

  let mount = document.getElementById("atlas-root");
  if (!mount) {
    mount = document.createElement("div");
    mount.id = "atlas-root";
    document.body.appendChild(mount);
  }
  createRoot(mount).render(h(AtlasApp, { doc }));
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
