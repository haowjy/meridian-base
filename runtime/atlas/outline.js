import React, { useMemo } from "https://esm.sh/react@18.3.1";
import { cardTagGroups, Icon, matchingItemIds, useAtlas, viewTitle } from "./ui.js";

const h = React.createElement;

/** The focused view's layer tree: groups with their member items, then ungrouped items. */
function layersFor(view, model) {
  const block = view.block;
  if (view.type === "graph") {
    const ids = new Set(block.groups.map((g) => g.id));
    return {
      groups: block.groups.map((g) => ({
        id: g.id,
        label: g.label,
        itemIds: block.nodes.filter((n) => n.group === g.id).map((n) => n.id),
      })),
      ungrouped: block.nodes.filter((n) => !ids.has(n.group)).map((n) => n.id),
    };
  }
  if (view.type === "cards") return cardTagGroups(block.cards);
  if (view.type === "timeline") {
    const eras = (view.groups || []).filter((g) => g.itemIds.length > 0);
    if (eras.length === 1 && !eras[0].label) return { groups: [], ungrouped: eras[0].itemIds };
    return {
      groups: eras.map((g, i) => ({ id: `era-${i}`, label: g.label || "Untitled", ...g })),
      ungrouped: [],
    };
  }
  const ids = model.viewItemIds.get(view.id) || [];
  return ids.length > 0 ? { groups: [], ungrouped: ids } : null;
}

function ViewRow({ view, active, onClick, onFocus, depth = 0, showFocus = false }) {
  const { model, focusView } = useAtlas();
  const count = (model.viewItemIds.get(view.id) || []).length;
  return h(
    "div",
    {
      className: `atlas-outline-view${active ? " is-active" : ""}`,
      style: depth ? { "--depth": depth } : undefined,
    },
    h(
      "button",
      { type: "button", className: "atlas-nav-item", onClick, title: viewTitle(view) },
      h("span", { className: "atlas-outline-view-icon" }, h(Icon, { name: view.type, size: 13 })),
      h("span", { className: "atlas-nav-item-label" }, viewTitle(view)),
      count > 0 ? h("span", { className: "atlas-nav-item-count" }, String(count)) : null,
    ),
    showFocus
      ? h(
          "button",
          {
            type: "button",
            className: "atlas-outline-focus",
            onClick: () => {
              focusView(view.id);
              onFocus?.();
            },
            title: `Focus ${viewTitle(view)}`,
            "aria-label": `Focus ${viewTitle(view)}`,
          },
          h(Icon, { name: "focus", size: 12 }),
        )
      : null,
  );
}

function ReadingOutline({ onNavigate }) {
  const { doc, scrollToHeading, scrollToView } = useAtlas();

  const renderEntry = (entry, depth) => {
    if (entry.type === "view") {
      const view = doc.viewsById.get(entry.id);
      if (!view) return null;
      return h(ViewRow, {
        key: `v-${entry.id}`,
        view,
        depth,
        showFocus: true,
        onClick: () => {
          scrollToView(entry.id);
          onNavigate();
        },
        onFocus: onNavigate,
      });
    }
    return h(
      "li",
      { key: `h-${entry.id}`, className: "atlas-outline-node" },
      h(
        "button",
        {
          type: "button",
          className: "atlas-outline-heading",
          "data-level": entry.level,
          style: depth ? { "--depth": depth } : undefined,
          onClick: () => {
            scrollToHeading(entry.id);
            onNavigate();
          },
        },
        entry.text,
      ),
      entry.children.length > 0
        ? h(
            "ul",
            { className: "atlas-outline-children" },
            ...entry.children.map((c) => renderEntry(c, depth + 1)),
          )
        : null,
    );
  };

  return h(
    "nav",
    { className: "atlas-outline-section", "aria-label": "On this page" },
    h("div", { className: "atlas-nav-heading" }, "On this page"),
    doc.outline.length > 0
      ? h("ul", { className: "atlas-outline-tree" }, ...doc.outline.map((e) => renderEntry(e, 0)))
      : h("div", { className: "atlas-nav-empty" }, "No headings or views on this page."),
  );
}

function LayerItem({ id, child, onNavigate }) {
  const { model, selection, selectItem } = useAtlas();
  const item = model.items.get(id);
  if (!item) return null;
  const active = selection?.kind === "item" && selection.id === id;
  return h(
    "button",
    {
      type: "button",
      role: "treeitem",
      "aria-selected": active,
      className: `atlas-nav-item atlas-nav-node${child ? " is-child" : ""}${active ? " is-active" : ""}`,
      onClick: () => {
        selectItem(id, { reveal: true });
        onNavigate?.();
      },
      title: item.title,
    },
    h(
      "span",
      { className: "atlas-layer-icon", "data-kind": item.kind || "neutral", "aria-hidden": "true" },
      item.opens
        ? h(Icon, { name: "opens", size: 12 })
        : item.img || item.video
          ? h(Icon, { name: "shot", size: 12 })
          : item.code || item.codeSnippet
            ? h(Icon, { name: "code", size: 12 })
            : h("span", { className: "atlas-nav-dot", "data-kind": item.kind || "neutral" }),
    ),
    h("span", { className: "atlas-nav-item-label" }, item.title),
  );
}

function LayersTree({ view, onNavigate }) {
  const { doc, model, search, collapsedFor, toggleGroup, setCollapsed, revealGroup } = useAtlas();
  const layers = useMemo(() => layersFor(view, model), [view, model]);
  if (!layers) return null;

  const q = search.trim().toLowerCase();
  const allIds = [...layers.groups.flatMap((g) => g.itemIds), ...layers.ungrouped];
  const edges = view.type === "graph" ? view.block.edges : doc.edges;
  const matched = matchingItemIds(allIds, model.items, edges, q);
  const keep = (id) => !matched || matched.has(id);
  const groups = layers.groups
    .map((g) => ({ ...g, itemIds: q ? g.itemIds.filter(keep) : g.itemIds }))
    .filter((g) => g.itemIds.length > 0);
  const ungrouped = q ? layers.ungrouped.filter(keep) : layers.ungrouped;
  const total = layers.groups.reduce((n, g) => n + g.itemIds.length, 0) + layers.ungrouped.length;
  const shown = groups.reduce((n, g) => n + g.itemIds.length, 0) + ungrouped.length;

  const collapsed = collapsedFor(view.id);
  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed?.has(g.id));

  return h(
    "div",
    { className: "atlas-nav-section atlas-nav-nodes-section" },
    h(
      "div",
      { className: "atlas-nav-heading-row" },
      h(
        "div",
        { className: "atlas-nav-heading" },
        q ? `Layers (${shown}/${total})` : `Layers (${total})`,
      ),
      groups.length > 0 && !q
        ? h(
            "button",
            {
              type: "button",
              className: "atlas-nav-heading-btn",
              onClick: () =>
                setCollapsed(view.id, allCollapsed ? new Set() : new Set(groups.map((g) => g.id))),
              title: allCollapsed ? "Expand all groups" : "Collapse all groups",
              "aria-label": allCollapsed ? "Expand all groups" : "Collapse all groups",
            },
            h(Icon, { name: allCollapsed ? "expandAll" : "collapseAll", size: 13 }),
          )
        : null,
    ),
    h(
      "div",
      { className: "atlas-nav-list", role: "tree", "aria-label": "Layers" },
      ...groups.map((group) => {
        const expanded = Boolean(q) || !collapsed?.has(group.id);
        return h(
          "div",
          {
            key: group.id,
            className: "atlas-layer-group",
            role: "treeitem",
            "aria-expanded": expanded,
          },
          h(
            "div",
            { className: "atlas-layer-group-row" },
            h(
              "button",
              {
                type: "button",
                className: "atlas-layer-chevron",
                onClick: () => toggleGroup(view.id, group.id),
                "aria-label": expanded ? `Collapse ${group.label}` : `Expand ${group.label}`,
                title: expanded ? "Collapse group" : "Expand group",
              },
              h(Icon, { name: expanded ? "chevronDown" : "chevronRight", size: 12 }),
            ),
            h(
              "button",
              {
                type: "button",
                className: "atlas-layer-group-btn",
                onClick: () => revealGroup(group.id, group.itemIds),
                title: `Show ${group.label}`,
              },
              h(
                "span",
                { className: "atlas-layer-frame-icon" },
                h(Icon, { name: "frame", size: 12 }),
              ),
              h("span", { className: "atlas-nav-item-label" }, group.label),
              h("span", { className: "atlas-nav-item-count" }, String(group.itemIds.length)),
            ),
          ),
          expanded
            ? h(
                "div",
                { className: "atlas-layer-children", role: "group" },
                ...group.itemIds.map((id) =>
                  h(LayerItem, { key: id, id, child: true, onNavigate }),
                ),
              )
            : null,
        );
      }),
      ...ungrouped.map((id) => h(LayerItem, { key: id, id, onNavigate })),
      shown === 0 ? h("div", { className: "atlas-nav-empty" }, "No matching layers") : null,
    ),
  );
}

function FocusedOutline({ onNavigate }) {
  const { doc, focus, focusView, exitFocus } = useAtlas();
  const view = doc.viewsById.get(focus);
  return h(
    React.Fragment,
    null,
    h(
      "div",
      { className: "atlas-nav-section" },
      h(
        "button",
        {
          type: "button",
          className: "atlas-nav-item atlas-outline-back",
          onClick: () => {
            exitFocus();
            onNavigate();
          },
        },
        h(Icon, { name: "back", size: 13 }),
        h("span", { className: "atlas-nav-item-label" }, "Document"),
      ),
      h("div", { className: "atlas-nav-heading" }, "Views"),
      h(
        "div",
        { className: "atlas-nav-list", role: "tablist", "aria-label": "Views" },
        ...doc.views.map((v) =>
          h(ViewRow, {
            key: v.id,
            view: v,
            active: v.id === focus,
            onClick: () => {
              focusView(v.id);
              onNavigate();
            },
          }),
        ),
      ),
    ),
    view ? h(LayersTree, { view, onNavigate }) : null,
  );
}

/** The shell's left panel: the page outline when reading, views and layers when focused. */
export function OutlineSidebar({ onNavigate }) {
  const { focus } = useAtlas();
  return h(
    "aside",
    { className: "atlas-outline", "aria-label": focus ? "Views and layers" : "Outline" },
    focus ? h(FocusedOutline, { onNavigate }) : h(ReadingOutline, { onNavigate }),
  );
}
