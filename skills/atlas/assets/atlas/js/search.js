import { el } from "./dom.js";
import { boxLabelParts } from "./pages.js";

const SEARCH_ICON =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';

function stripInlineMarkdown(text) {
  return String(text || "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

function buildSearchIndex(levels) {
  const entries = [];
  for (const level of levels.values()) {
    const nodes = level.page.mermaid?.nodes ?? [];
    for (const node of nodes) {
      if (node.kind === "note") continue;
      const { name: label, role } = boxLabelParts(node.label);
      const name = label.trim();
      const sub = role.trim();
      const section = level.page.sections.find((s) => s.id === node.id);
      const desc = section?.paragraphs.join(" ") ?? "";
      const paths =
        section?.items
          .filter((it) => it.key === "Paths")
          .map((it) => it.value)
          .join(" ") ?? "";
      const title = name || node.id;
      const summary = sub || stripInlineMarkdown(section?.paragraphs[0] ?? "");
      const levelLabel = level.trail.length
        ? `${level.trail.at(-1).title} › ${level.title}`
        : level.title;
      entries.push({
        levelId: level.id,
        levelTitle: levelLabel,
        boxId: node.id,
        title,
        sub: summary,
        kind: node.kind,
        titleLower: title.toLowerCase(),
        idLower: node.id.toLowerCase(),
        haystack:
          `${title} ${sub} ${node.id} ${node.kind} ${levelLabel} ${desc} ${paths}`.toLowerCase(),
      });
    }
  }
  return entries;
}

export function createSearch(levels, onSelect) {
  const searchIndex = buildSearchIndex(levels);
  let cmdMatches = [];
  let cmdActiveIdx = 0;
  let cmdReturnFocus = null;

  function openSearch() {
    if (!cmdBackdrop.hidden) return;
    cmdReturnFocus = document.activeElement;
    cmdBackdrop.hidden = false;
    cmdInput.value = "";
    renderSearchResults("");
    cmdInput.focus();
  }

  function closeSearch() {
    if (cmdBackdrop.hidden) return;
    cmdBackdrop.hidden = true;
    if (cmdReturnFocus && typeof cmdReturnFocus.focus === "function") {
      cmdReturnFocus.focus({ preventScroll: true });
      cmdReturnFocus = null;
    }
  }

  function scoreMatch(item, queryLower) {
    if (item.idLower === queryLower || item.titleLower === queryLower) return 0;
    if (item.titleLower.startsWith(queryLower) || item.idLower.startsWith(queryLower)) return 1;
    if (item.titleLower.includes(queryLower) || item.idLower.includes(queryLower)) return 2;
    return 3;
  }

  function renderSearchResults(query) {
    const trimmed = query.trim().toLowerCase();
    const terms = trimmed.split(/\s+/).filter(Boolean);
    cmdMatches = terms.length
      ? searchIndex
          .filter((entry) => terms.every((t) => entry.haystack.includes(t)))
          .sort((a, b) => scoreMatch(a, trimmed) - scoreMatch(b, trimmed))
      : searchIndex;
    cmdActiveIdx = 0;

    if (!cmdMatches.length) {
      cmdResults.replaceChildren(
        el("div", { class: "cmd-empty" }, `No boxes match "${query.trim()}"`),
      );
      return;
    }

    const frag = document.createDocumentFragment();
    cmdMatches.slice(0, 50).forEach((entry, idx) => {
      const titleRow = el(
        "span",
        { class: "cmd-item-title-row" },
        el("span", { class: "cmd-item-title" }, entry.title),
        el("span", { class: `chip kind-${entry.kind}` }, entry.kind),
      );
      const main = el(
        "span",
        { class: "cmd-item-main" },
        titleRow,
        entry.sub ? el("span", { class: "cmd-item-sub" }, entry.sub) : null,
      );
      const btn = el(
        "button",
        {
          type: "button",
          class: "cmd-item",
          role: "option",
          "aria-selected": String(idx === cmdActiveIdx),
          "data-index": String(idx),
          onmouseenter: () => setActiveSearchIndex(idx),
          onclick: () => selectSearchItem(entry),
        },
        main,
        el("span", { class: "cmd-item-map" }, entry.levelTitle),
      );
      frag.append(btn);
    });
    cmdResults.replaceChildren(frag);
  }

  function setActiveSearchIndex(nextIdx) {
    const items = cmdResults.querySelectorAll(".cmd-item");
    if (!items?.length) return;
    cmdActiveIdx = (nextIdx + items.length) % items.length;
    items.forEach((node, i) => {
      const active = i === cmdActiveIdx;
      node.setAttribute("aria-selected", String(active));
      if (active) node.scrollIntoView({ block: "nearest" });
    });
  }

  function selectSearchItem(entry) {
    closeSearch();
    onSelect(entry.levelId, entry.boxId);
  }

  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || "");
  const searchTrigger = el("button", {
    type: "button",
    class: "search-trigger",
    "aria-label": "Search boxes",
    title: `Search boxes (${isMac ? "⌘K" : "Ctrl+K"} or /)`,
    onclick: openSearch,
  });
  searchTrigger.innerHTML = SEARCH_ICON;
  searchTrigger.append(
    el("span", { class: "search-trigger-label" }, "Search boxes…"),
    el("kbd", { class: "kbd" }, isMac ? "⌘K" : "Ctrl K"),
  );

  const cmdInput = el("input", {
    type: "text",
    class: "cmd-input",
    placeholder: "Search boxes across all levels…",
    "aria-label": "Search boxes across all levels",
    autocomplete: "off",
    spellcheck: "false",
    oninput: () => renderSearchResults(cmdInput.value),
    onkeydown: (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveSearchIndex(cmdActiveIdx + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveSearchIndex(cmdActiveIdx - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const hit = cmdMatches[cmdActiveIdx];
        if (hit) selectSearchItem(hit);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeSearch();
      }
    },
  });
  const cmdSearchIcon = el("span", { class: "cmd-search-icon", "aria-hidden": "true" });
  cmdSearchIcon.innerHTML = SEARCH_ICON;
  const cmdResults = el("div", { class: "cmd-results", role: "listbox", "aria-label": "Boxes" });
  const cmdDialog = el(
    "div",
    { class: "cmd-dialog", role: "dialog", "aria-modal": "true", "aria-label": "Search boxes" },
    el(
      "div",
      { class: "cmd-input-row" },
      cmdSearchIcon,
      cmdInput,
      el("kbd", { class: "kbd" }, "Esc"),
    ),
    cmdResults,
  );
  const cmdBackdrop = el(
    "div",
    {
      class: "cmd-backdrop",
      hidden: true,
      onclick: (e) => {
        if (e.target === cmdBackdrop) closeSearch();
      },
    },
    cmdDialog,
  );

  return {
    trigger: searchTrigger,
    backdrop: cmdBackdrop,
    get isOpen() {
      return !cmdBackdrop.hidden;
    },
    handleShortcut(event, inInput) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (cmdBackdrop.hidden) openSearch();
        else closeSearch();
        return true;
      }
      if (event.key === "/" && !inInput && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        openSearch();
        return true;
      }
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !event.target.closest?.("dialog") &&
        !cmdBackdrop.hidden
      ) {
        event.preventDefault();
        closeSearch();
        return true;
      }
      return false;
    },
  };
}
