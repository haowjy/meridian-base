/*
 * The viewer: 44px topbar with breadcrumbs and ⌘K cross-map search, collapsible left navigation
 * rail over the level hierarchy and Explore sections, and full-bleed React Flow / Read / Journeys
 * views. The route is the URL hash:
 *   #<level>[/<box>]        a level page, as a Map or as Read (Markdown); the header toggles
 *   #flows/<flow>           #machines   #dependencies   #journeys[/<journey>[/<step>]]
 *   #doc/<path>[/<fragment>] any repo path (Markdown, a file, a directory), full window over whatever was open
 * Every route is a history entry except choosing a box or step, so the browser's Back and the
 * Back button walk the same trail.
 */
import {
  DEPENDENCIES_PAGE,
  DOCUMENTS,
  MAP_DIR,
  NAV,
  STATE_MACHINES_INDEX,
  sourceUrl,
  storageKey,
  TITLE,
} from "./config.js";
import { paintEntry } from "./files.js";
import { createJourneys } from "./journeys.js";
import { createFullscreen, createMap } from "./map.js";
import {
  docHash,
  isDocPath,
  loadFailure,
  paintInline,
  paintMarkdown,
  pathLink,
  route,
} from "./markdown.js";
import { item, loadLevelPages, resolveParticipant } from "./pages.js";
import { closeFull, loadScreens, shotCrop, shotView } from "./screens.js";
import {
  adjustablePanel,
  currentTheme,
  el,
  fetchRepoEntry,
  fetchRepoFile,
  onThemeChange,
  panelButton,
  pinTheme,
  showPanel,
} from "./shell.js";

const root = document.getElementById("root");
const host = el("main", { class: "view" });
const MODE_KEY = storageKey("view");
const RAIL_KEY = storageKey("rail");
const READ_PAGES = {
  ...(NAV.machines && { machines: STATE_MACHINES_INDEX }),
  ...(NAV.dependencies && { dependencies: DEPENDENCIES_PAGE }),
};

const ICONS = {
  panelLeft:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/></svg>',
  brand:
    '<svg class="brand-mark" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><path d="M10 6.5h4M17.5 10v4"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

/** Level id → { id, title, path, page, trail }: every level page (see loadLevelPages). */
let levels = new Map();
let navLevels = [];
/** Flat cross-level box search index built after levels load. */
let searchIndex = [];
/** The screens manifest (see screens.js), null when the config names none, or the Error that stopped it loading. */
let screens = null;
let mode = "map";
try {
  if (localStorage.getItem(MODE_KEY) === "read") mode = "read";
} catch {
  // No storage: Map for this visit.
}

let desktopRailCollapsed = false;
try {
  if (localStorage.getItem(RAIL_KEY) === "collapsed") desktopRailCollapsed = true;
} catch {
  // No storage: expanded for this visit.
}
let mobileRailOpen = false;
let activeMap = null;
const fullscreen = createFullscreen({
  target: root,
  esc: false,
  onChange: (next) => activeMap?.setFullscreen(next),
});

// ---- Routes and history ----

function parseHash() {
  const [head, a, b] = location.hash.slice(1).split("/").map(decodeURIComponent);
  if (head === "doc") return { kind: "doc", path: a ?? "", fragment: b };
  if (head === "flows" && NAV.journeys)
    return a
      ? {
          kind: "read",
          key: `flows/${a}`,
          path: `${MAP_DIR}/flows/${a}.md`,
          section: "journeys",
          flow: true,
        }
      : { kind: "journeys" };
  if (head in READ_PAGES)
    return { kind: "read", key: head, path: READ_PAGES[head], section: head, fragment: a };
  if (head === "journeys" && NAV.journeys) return { kind: "journeys", journey: a, step: b };
  const id = head || navLevels[0].id;
  return { kind: "level", id, box: a ?? null };
}

/** The history state: how many doc entries sit on top of the page the reader came from; `direct` when the first doc was opened with no page under it. */
const stateNow = () => ({ docs: 0, direct: location.hash.startsWith("#doc/"), ...history.state });

let transition = null;
function go(hash, { replace = false, transition: nextTransition = null } = {}) {
  const shotOpen = closeFull();
  if (hash === location.hash) return;
  replace ||= shotOpen; // the open screen's history entry is replaced, not left behind
  transition = nextTransition;
  const prev = stateNow();
  const state = hash.startsWith("#doc/")
    ? { docs: prev.docs + 1, direct: prev.direct }
    : { docs: 0, direct: false };
  history[replace ? "replaceState" : "pushState"](state, "", hash);
  render();
}
const nav = {
  go: (hash, options) => go(hash, options),
  replace: (hash) => go(hash, { replace: true }),
};

const home = () => `#${navLevels[0].id}`;
/** Back: the previous doc, or the page the reader came from. */
const back = () => (stateNow().docs > 0 ? history.back() : go(home(), { replace: true }));
/** Close: the page the reader came from, past every doc opened since. */
const close = () => {
  const { docs, direct } = stateNow();
  if (docs > 0 && !direct) history.go(-docs);
  else go(home(), { replace: true });
};

const setFullscreen = (next) => fullscreen.set(next);

document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href^='#']");
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button || link.target)
    return;
  event.preventDefault();
  go(link.getAttribute("href"));
});

addEventListener("keydown", (event) => {
  const inInput =
    event.target instanceof HTMLElement &&
    (event.target.tagName === "INPUT" ||
      event.target.tagName === "TEXTAREA" ||
      event.target.isContentEditable);

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (cmdOpen) closeSearch();
    else openSearch();
    return;
  }

  if (event.key === "/" && !inInput && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    openSearch();
    return;
  }

  if (
    event.key === "[" &&
    !inInput &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    !cmdOpen &&
    !docView
  ) {
    event.preventDefault();
    toggleRail();
    return;
  }

  if (event.key !== "Escape" || event.defaultPrevented || event.target.closest?.("dialog")) return;
  if (cmdOpen) {
    event.preventDefault();
    closeSearch();
    return;
  }
  if (mobileRailOpen) {
    event.preventDefault();
    setMobileRailOpen(false);
    return;
  }
  if (fullscreen.active) {
    event.preventDefault();
    setFullscreen(false);
    return;
  }
  if (docView) return close();
  const r = parseHash();
  const level = r.kind === "level" ? levels.get(r.id) : null;
  const parent = level?.trail.at(-1);
  if (parent) go(parent.hash, { transition: { direction: "up", box: parent.box } });
});

addEventListener("popstate", () => render());
addEventListener("hashchange", () => render());
onThemeChange(() => {
  baseKey = docKey = null;
  render();
});

const narrowScreen = matchMedia("(max-width: 719px)");
narrowScreen.addEventListener("change", () => {
  if (chrome.topbar) syncChrome(parseHash());
});
const mobileRailQuery = matchMedia("(max-width: 899px)");
mobileRailQuery.addEventListener("change", () => {
  mobileRailOpen = false;
  syncRailState();
});

// ---- The page under the nav ----

let seq = 0;
let baseKey = null;
let baseHash = null;
let base = null; // { update(route), dispose() }
let docView = null;
let docKey = null;

async function render() {
  const mine = ++seq;
  const r = parseHash();
  const routeTransition = transition;
  transition = null;
  if (r.kind === "doc") {
    showDoc(r);
    return;
  }
  hideDoc();
  if (fullscreen.active && !(r.kind === "level" && mode === "map")) setFullscreen(false);
  syncChrome(r);
  const key =
    r.kind === "level" ? `level:${r.id}:${mode}` : r.kind === "read" ? `read:${r.key}` : "journeys";
  if (key === baseKey) {
    // Closing a doc returns to the same hash: leave the page as the reader left it.
    if (location.hash !== baseHash) base?.update(r);
    baseHash = location.hash;
    return;
  }
  base?.dispose();
  base = null;
  baseKey = null;
  host.className = "view";
  try {
    const mounted = await mount(r, routeTransition);
    if (mine !== seq) return mounted.dispose();
    base = mounted;
    baseKey = key;
    baseHash = location.hash;
  } catch (error) {
    if (mine !== seq) return;
    host.replaceChildren(
      el("p", { class: "doc-note pad" }, `This page didn't load: ${error.message ?? error}`),
    );
  }
}

async function mount(r, routeTransition) {
  if (r.kind === "journeys") {
    host.className = "view workspace";
    const journeys = await createJourneys(host, { nav, screens });
    const update = (route) => journeys.select(route.journey, route.step);
    update(r);
    return { update, dispose: journeys.dispose };
  }
  if (r.kind === "level") {
    const level = levels.get(r.id);
    if (!level) throw new Error(`No map page called "${r.id}".`);
    if (mode === "map") {
      host.className = "view workspace";
      const map = await createMap(host, {
        page: level.page,
        path: level.path,
        nav,
        screens,
        transition: routeTransition,
        crumbs: null,
        fullscreen: {
          active: fullscreen.active,
          toggle: () => fullscreen.toggle(),
        },
        env: {
          storageKey,
          paintInline,
          pathLink,
          route,
          shotCrop,
          shotView,
          adjustablePanel,
          showPanel,
          panelToggle: false,
          savePositions: async (repoPath, positions) => {
            const response = await fetch("positions", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                path: repoPath,
                positions: Object.fromEntries(positions),
              }),
            });
            if (!response.ok) {
              throw new Error((await response.text()) || response.statusText);
            }
            const { lines } = await response.json();
            const next = [];
            for (const line of lines.split("\n").filter(Boolean)) {
              const m = /^%% at (\S+) (-?\d+) (-?\d+)$/.exec(line);
              if (m) next.push({ id: m[1], x: Number(m[2]), y: Number(m[3]), line: 0 });
            }
            level.page.mermaid.positions = next;
          },
          el,
        },
      });
      activeMap = map;
      const update = (route) => map.select(route.box);
      update(r);
      return {
        update,
        dispose() {
          if (activeMap === map) activeMap = null;
          map.dispose();
        },
      };
    }
    return mountRead(level.path, r.box, level.trail, level.title);
  }
  return mountRead(r.path, r.fragment, r.flow ? [{ title: NAV.journeys, hash: "#journeys" }] : []);
}

/**
 * A page as Markdown, full width, diagrams inline; `target` is a heading id to scroll to.
 */
async function mountRead(path, target, trail = [], current = null) {
  const article = el("article", { class: "md" });
  host.className = "view";
  const scroller = el("div", { class: "read" }, article);
  host.replaceChildren(scroller);
  const scrollTo = (id) =>
    id
      ? article.querySelector(`#${CSS.escape(id)}`)?.scrollIntoView({ block: "start" })
      : scroller.scrollTo(0, 0);
  try {
    await paintMarkdown(article, await fetchRepoFile(path), path, (holder, source) =>
      wireDiagram(holder, source, scrollTo),
    );
    const level = [...levels.values()].find((l) => l.path === path)?.page;
    const h1Text = article.querySelector("h1")?.textContent;
    if (h1Text && trail.length && !current) {
      renderTopbarCrumbs(trail, h1Text);
    }
    showView(article, level);
    showShots(article, level);
  } catch (error) {
    article.replaceChildren(loadFailure(path, error));
  }
  if (target) scrollTo(target);
  return { update: (route) => scrollTo(route.box ?? route.fragment), dispose() {} };
}

/** Under the end of each box section of a level page `page`, the crop its `Shot` names. */
function showView(article, page) {
  if (!page?.view) return;
  const heading = article.querySelector("h1");
  if (heading) heading.append(el("span", { class: "view-kind" }, page.view));
}

function showShots(article, page) {
  for (const section of page?.sections ?? []) {
    const shot = item(section, "Shot");
    const crop = shot && shotCrop(screens, shot.value);
    let end = article.querySelector(`#${CSS.escape(section.id)}`);
    if (!crop || !end) continue;
    while (end.nextElementSibling && end.nextElementSibling.tagName !== "H2")
      end = end.nextElementSibling;
    end.after(crop);
  }
}

/** A box in a Read diagram scrolls to its section; a participant in a flow opens its box on the map. */
function wireDiagram(holder, source, scrollTo) {
  const click = (g, onclick, label) => {
    g.style.cursor = "pointer";
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", label);
    g.addEventListener("click", onclick);
    g.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      onclick();
    });
  };
  if (source.startsWith("sequenceDiagram")) {
    const pages = [...levels.values()].map((l) => ({
      id: l.id,
      nodes: l.page.mermaid?.nodes ?? [],
    }));
    for (const actor of holder.querySelectorAll("rect.actor[name]")) {
      const hit = resolveParticipant(pages, actor.getAttribute("name"));
      if (hit.error) continue;
      const { level, box } = hit;
      const group = actor.closest("g") ?? actor;
      click(group, () => openOnMap(level.id, box.id), `Open ${box.id} on the map`);
    }
    return;
  }
  for (const g of holder.querySelectorAll("g.node")) {
    const id = /flowchart-(.+)-\d+$/.exec(g.id)?.[1];
    if (id) click(g, () => scrollTo(id), `Go to ${id}`);
  }
}

function openOnMap(levelId, box) {
  mode = "map";
  saveMode();
  go(`#${levelId}/${encodeURIComponent(box)}`);
}

function saveMode() {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Not remembered; the choice still holds for this visit.
  }
}

// ---- The doc view: a repo path over the whole window ----

/** "on GitHub" beside the path, under the title. */
const pathLine = (path) =>
  el(
    "div",
    { class: "doc-path" },
    path,
    " · ",
    el("a", { href: sourceUrl(path), target: "_blank", rel: "noreferrer" }, "on GitHub"),
  );

function showDoc({ path, fragment }) {
  if (!isDocPath(path)) {
    hideDoc();
    host.replaceChildren(
      el("p", { class: "doc-note pad" }, `${path} isn't a path in this repository.`),
    );
    return;
  }
  const key = `${path}#${fragment ?? ""}`;
  if (docView && key === docKey) return;
  docKey = key;
  const article = el("article", { class: "md" });
  const scroll = el("div", { class: "doc-scroll" }, article);
  const title = el("strong", null, path);
  if (!docView) {
    const closeBtn = el("button", {
      type: "button",
      class: "icon-button",
      "aria-label": "Close",
      title: "Close (Esc)",
      onclick: close,
    });
    closeBtn.innerHTML = ICONS.close;
    docView = el(
      "div",
      { class: "doc-view", role: "dialog", "aria-label": "Page" },
      el(
        "div",
        { class: "doc-head" },
        el("button", { type: "button", class: "text-button", onclick: back }, "← Back"),
        el("div", { class: "doc-title" }, title, pathLine(path)),
        closeBtn,
      ),
      scroll,
    );
    document.body.append(docView);
    docView.querySelector("button")?.focus();
  } else {
    docView.querySelector(".doc-scroll").replaceWith(scroll);
    docView.querySelector(".doc-title").replaceChildren(title, pathLine(path));
  }
  fetchRepoEntry(path)
    .then((entry) => {
      if (docKey !== key) return;
      return paintEntry(article, entry, path, fragment);
    })
    .then((heading) => {
      if (docKey === key && heading) title.textContent = heading;
    })
    .catch((error) => docKey === key && article.replaceChildren(loadFailure(path, error)));
}

function hideDoc() {
  docView?.remove();
  docView = null;
  docKey = null;
}

// ---- Cross-level box search (⌘K / /) ----

function splitLabel(raw) {
  const [head, ...rest] = String(raw || "").split(/<br\s*\/?>/i);
  const strip = (s) => s.replace(/<[^>]+>/g, "").trim();
  return { name: strip(head), sub: strip(rest.join(" ")) };
}

function stripInlineMarkdown(text) {
  return String(text || "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
}

function buildSearchIndex() {
  const entries = [];
  for (const level of levels.values()) {
    const nodes = level.page.mermaid?.nodes ?? [];
    for (const node of nodes) {
      if (node.kind === "note") continue;
      const { name, sub } = splitLabel(node.label);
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

let cmdOpen = false;
let cmdMatches = [];
let cmdActiveIdx = 0;
let cmdReturnFocus = null;

function openSearch() {
  if (cmdOpen || !chrome.cmdBackdrop || !chrome.cmdInput) return;
  cmdOpen = true;
  cmdReturnFocus = document.activeElement;
  chrome.cmdBackdrop.hidden = false;
  chrome.cmdInput.value = "";
  renderSearchResults("");
  chrome.cmdInput.focus();
}

function closeSearch() {
  if (!cmdOpen || !chrome.cmdBackdrop) return;
  cmdOpen = false;
  chrome.cmdBackdrop.hidden = true;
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
  if (!chrome.cmdResults) return;
  const trimmed = query.trim().toLowerCase();
  const terms = trimmed.split(/\s+/).filter(Boolean);
  cmdMatches = terms.length
    ? searchIndex
        .filter((entry) => terms.every((t) => entry.haystack.includes(t)))
        .sort((a, b) => scoreMatch(a, trimmed) - scoreMatch(b, trimmed))
    : searchIndex;
  cmdActiveIdx = 0;

  if (!cmdMatches.length) {
    chrome.cmdResults.replaceChildren(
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
  chrome.cmdResults.replaceChildren(frag);
}

function setActiveSearchIndex(nextIdx) {
  const items = chrome.cmdResults?.querySelectorAll(".cmd-item");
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
  if (mode === "map") showPanel();
  const targetHash = `#${entry.levelId}/${encodeURIComponent(entry.boxId)}`;
  if (location.hash === targetHash) {
    base?.update(parseHash());
  } else {
    go(targetHash);
  }
}

// ---- Left rail & topbar chrome ----

const chrome = {};

function syncRailState() {
  const isMobile = mobileRailQuery.matches;
  root.classList.toggle("is-rail-collapsed", !isMobile && desktopRailCollapsed);
  root.classList.toggle("is-rail-open-mobile", isMobile && mobileRailOpen);
  if (chrome.railBackdrop) {
    chrome.railBackdrop.hidden = !(isMobile && mobileRailOpen);
  }
  const expanded = isMobile ? mobileRailOpen : !desktopRailCollapsed;
  chrome.railToggleBtn?.setAttribute("aria-expanded", String(expanded));
}

function setMobileRailOpen(open) {
  mobileRailOpen = open;
  syncRailState();
}

function toggleRail() {
  if (mobileRailQuery.matches) {
    mobileRailOpen = !mobileRailOpen;
  } else {
    desktopRailCollapsed = !desktopRailCollapsed;
    try {
      localStorage.setItem(RAIL_KEY, desktopRailCollapsed ? "collapsed" : "expanded");
    } catch {
      // Not remembered; holds for this visit.
    }
  }
  syncRailState();
}

function buildRailTree() {
  const childrenOf = new Map();
  for (const level of levels.values()) {
    const parentId = level.trail.at(-1)?.hash.slice(1);
    if (parentId && levels.has(parentId)) {
      if (!childrenOf.has(parentId)) childrenOf.set(parentId, []);
      childrenOf.get(parentId).push(level.id);
    }
  }

  const rootIds = [];
  const seenRoots = new Set();
  for (const r of navLevels) {
    const level = levels.get(r.id);
    if (level && level.trail.length === 0 && !seenRoots.has(r.id)) {
      rootIds.push(r.id);
      seenRoots.add(r.id);
    }
  }
  for (const level of levels.values()) {
    if (level.trail.length === 0 && !seenRoots.has(level.id)) {
      rootIds.push(level.id);
      seenRoots.add(level.id);
    }
  }

  const railButtons = new Map();

  function buildLevelNode(levelId) {
    const level = levels.get(levelId);
    const boxCount = (level.page.mermaid?.nodes ?? []).filter((n) => n.kind !== "note").length;
    const btn = el(
      "button",
      {
        type: "button",
        class: "rail-item",
        "data-nav-id": levelId,
        onclick: () => {
          go(`#${levelId}`);
          if (mobileRailQuery.matches) setMobileRailOpen(false);
        },
      },
      el("span", { class: "rail-item-title" }, level.title),
      el("span", { class: "rail-count", "aria-label": `${boxCount} boxes` }, String(boxCount)),
    );
    railButtons.set(levelId, btn);
    const children = childrenOf.get(levelId) ?? [];
    const li = el("li", null, btn);
    if (children.length) {
      li.append(
        el(
          "ul",
          { class: "rail-children" },
          children.map((cid) => buildLevelNode(cid)),
        ),
      );
    }
    return li;
  }

  const sections = [];
  if (rootIds.length) {
    sections.push(
      el(
        "section",
        { class: "rail-group" },
        el("div", { class: "rail-group-label" }, "Architecture"),
        el(
          "ul",
          { class: "rail-list" },
          rootIds.map((id) => buildLevelNode(id)),
        ),
      ),
    );
  }

  const exploreItems = ["journeys", "machines", "dependencies"]
    .filter((key) => NAV[key])
    .map((key) => {
      const btn = el(
        "button",
        {
          type: "button",
          class: "rail-item",
          "data-nav-id": key,
          onclick: () => {
            go(`#${key}`);
            if (mobileRailQuery.matches) setMobileRailOpen(false);
          },
        },
        el("span", { class: "rail-item-title" }, NAV[key]),
      );
      railButtons.set(key, btn);
      return el("li", null, btn);
    });

  if (exploreItems.length) {
    sections.push(
      el(
        "section",
        { class: "rail-group" },
        el("div", { class: "rail-group-label" }, "Explore"),
        el("ul", { class: "rail-list" }, exploreItems),
      ),
    );
  }

  if (DOCUMENTS.length) {
    sections.push(
      el(
        "section",
        { class: "rail-group" },
        el("div", { class: "rail-group-label" }, "Docs"),
        el(
          "ul",
          { class: "rail-list" },
          DOCUMENTS.map((doc) =>
            el(
              "li",
              null,
              el(
                "a",
                {
                  class: "rail-item",
                  href: docHash(doc.path),
                  onclick: () => {
                    if (mobileRailQuery.matches) setMobileRailOpen(false);
                  },
                },
                el("span", { class: "rail-item-title" }, doc.title),
              ),
            ),
          ),
        ),
      ),
    );
  }

  chrome.railButtons = railButtons;
  return el(
    "aside",
    { class: "nav-rail", "aria-label": "Atlas navigation" },
    el("div", { class: "rail-scroll" }, sections),
  );
}

function renderTopbarCrumbs(trail, currentLabel) {
  if (!chrome.topbarCrumbs) return;
  const frag = document.createDocumentFragment();
  for (const t of trail) {
    frag.append(
      el(
        "button",
        {
          type: "button",
          onclick: () => go(t.hash, { transition: { direction: "up", box: t.box } }),
        },
        t.title,
      ),
      el("span", { class: "crumb-sep", "aria-hidden": "true" }, "›"),
    );
  }
  frag.append(el("span", { "aria-current": "page" }, currentLabel));
  chrome.topbarCrumbs.replaceChildren(frag);
}

function buildChrome() {
  const railToggleBtn = el("button", {
    type: "button",
    class: "icon-button",
    "aria-label": "Toggle sidebar",
    title: "Toggle sidebar ([)",
    "aria-expanded": "true",
    onclick: toggleRail,
  });
  railToggleBtn.innerHTML = ICONS.panelLeft;

  const brand = el("a", { class: "brand", href: home(), title: TITLE });
  brand.innerHTML = ICONS.brand;
  brand.append(el("span", { class: "brand-name" }, TITLE));

  const topbarCrumbs = el("nav", { class: "topbar-crumbs", "aria-label": "Breadcrumb" });

  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || "");
  const searchTrigger = el("button", {
    type: "button",
    class: "search-trigger",
    "aria-label": "Search boxes",
    title: `Search boxes (${isMac ? "⌘K" : "Ctrl+K"} or /)`,
    onclick: openSearch,
  });
  searchTrigger.innerHTML = ICONS.search;
  searchTrigger.append(
    el("span", { class: "search-trigger-label" }, "Search boxes…"),
    el("kbd", { class: "kbd" }, isMac ? "⌘K" : "Ctrl K"),
  );

  chrome.modes = ["read", "map"].map((m) =>
    el(
      "button",
      { type: "button", "data-mode": m, onclick: () => setMode(m) },
      m === "read" ? "Read" : "Map",
    ),
  );
  chrome.toggle = el(
    "div",
    { class: "segmented", role: "group", "aria-label": "View" },
    chrome.modes,
  );

  const themeBtn = el("button", {
    type: "button",
    class: "icon-button",
    "aria-label": "Switch theme",
    title: "Switch theme",
    onclick: () => pinTheme(currentTheme() === "dark" ? "light" : "dark"),
  });
  const syncTheme = () => {
    const dark = currentTheme() === "dark";
    themeBtn.innerHTML = dark ? ICONS.sun : ICONS.moon;
    const label = dark ? "Switch to light theme" : "Switch to dark theme";
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
    themeBtn.setAttribute("aria-pressed", String(dark));
  };
  onThemeChange(syncTheme);
  syncTheme();

  const header = el(
    "header",
    { class: "topbar" },
    el(
      "div",
      { class: "topbar-left" },
      railToggleBtn,
      el("span", { class: "topbar-sep", "aria-hidden": "true" }),
      brand,
      el("span", { class: "topbar-crumb-sep", "aria-hidden": "true" }, "/"),
      topbarCrumbs,
    ),
    el("div", { class: "topbar-right" }, searchTrigger, chrome.toggle, panelButton, themeBtn),
  );

  const navRail = buildRailTree();
  const railBackdrop = el("div", {
    class: "rail-backdrop",
    hidden: true,
    onclick: () => setMobileRailOpen(false),
  });
  const workspaceShell = el("div", { class: "workspace-shell" }, navRail, railBackdrop, host);

  // Command palette modal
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
  cmdSearchIcon.innerHTML = ICONS.search;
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

  chrome.topbar = header;
  chrome.railToggleBtn = railToggleBtn;
  chrome.railBackdrop = railBackdrop;
  chrome.topbarCrumbs = topbarCrumbs;
  chrome.cmdBackdrop = cmdBackdrop;
  chrome.cmdInput = cmdInput;
  chrome.cmdResults = cmdResults;

  syncRailState();
  return [header, workspaceShell, cmdBackdrop];
}

function setMode(next) {
  if (next === mode) return;
  mode = next;
  saveMode();
  render();
}

/** Updates active rail item, topbar breadcrumbs, Read | Map toggle, and inspector button. */
function syncChrome(r) {
  const level = r.kind === "level" ? levels.get(r.id) : null;
  const activeNavId = level ? level.id : r.kind === "journeys" ? "journeys" : r.section;

  for (const [id, btn] of chrome.railButtons ?? []) {
    if (id === activeNavId) {
      btn.setAttribute("aria-current", "page");
    } else {
      btn.removeAttribute("aria-current");
    }
  }

  if (level) {
    renderTopbarCrumbs(level.trail, level.title);
  } else if (r.kind === "journeys") {
    renderTopbarCrumbs([], NAV.journeys ?? "Journeys");
  } else if (r.kind === "read") {
    if (r.flow) {
      renderTopbarCrumbs(
        [{ title: NAV.journeys ?? "Journeys", hash: "#journeys" }],
        r.key.replace(/^flows\//, ""),
      );
    } else {
      renderTopbarCrumbs([], NAV[r.section] ?? r.section);
    }
  }

  chrome.toggle.hidden = r.kind !== "level";
  // The map and the journeys have a details panel; a page read as text has none.
  panelButton.hidden =
    narrowScreen.matches || !(r.kind === "journeys" || (level && mode === "map"));
  for (const b of chrome.modes) b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  document.title = `${level?.page.title ?? (NAV[r.section] || (r.kind === "journeys" ? NAV.journeys : "Atlas"))}${level?.page.view ? ` · ${level.page.view}` : ""} · ${TITLE}`;
}

// ---- Start ----

async function main() {
  ({ roots: navLevels, levels } = await loadLevelPages(fetchRepoFile, MAP_DIR));
  searchIndex = buildSearchIndex();
  screens = await loadScreens();
  if (location.hash.startsWith("#doc/") && !history.state) history.replaceState(stateNow(), "");
  root.replaceChildren(...buildChrome());
  await render();
}

main().catch((error) => {
  root.replaceChildren(
    el("p", { class: "doc-note pad" }, `The map didn't load: ${error.message ?? error}`),
  );
});
