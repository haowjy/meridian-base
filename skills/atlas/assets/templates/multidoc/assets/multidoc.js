/* Multi-Document Handbook / KB runtime:
 * Parses <script type="text/atlas-doc"> pages and <script type="text/atlas-map"> maps,
 * renders grouped sidebar navigation, 3-column docs layout with On-this-page ToC scrollspy,
 * code-block Copy buttons, Previous/Next cards, embedded React Flow maps (fullscreen + Esc),
 * and ⌘K / / full-text search across all docs and headings.
 * Classic script: works directly over file:// with zero build step. */
(() => {
  const mobileQuery = window.matchMedia("(max-width: 900px)");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  const appShell = document.getElementById("appShell");
  const railToggleBtn = document.getElementById("railToggleBtn");
  const railBackdrop = document.getElementById("railBackdrop");
  const railTree = document.getElementById("railTree");
  const topbarCrumbs = document.getElementById("topbarCrumbs");
  const docStage = document.getElementById("docStage");
  const docContent = document.getElementById("docContent");
  const docPager = document.getElementById("docPager");
  const tocRail = document.getElementById("tocRail");
  const tocNav = document.getElementById("tocNav");
  const themeBtn = document.getElementById("themeBtn");
  const searchTrigger = document.getElementById("searchTrigger");
  const searchKbd = document.getElementById("searchKbd");
  const cmdBackdrop = document.getElementById("cmdBackdrop");
  const cmdInput = document.getElementById("cmdInput");
  const cmdResults = document.getElementById("cmdResults");

  const brandName = document.querySelector(".brand-name")?.textContent?.trim() || "Handbook";

  const ICON_COPY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
  const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
  const ICON_PREV = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const ICON_NEXT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;

  if (searchKbd && !/Mac|iPhone|iPad/i.test(navigator.platform || "")) {
    searchKbd.textContent = "Ctrl K";
  }

  // ---- Theme toggle ----

  function readSaved(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function saveSetting(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // file:// origins may restrict storage
    }
  }

  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    if (themeBtn) {
      const label = dark ? "Switch to light theme" : "Switch to dark theme";
      themeBtn.setAttribute("aria-label", label);
      themeBtn.title = label;
    }
  }

  const savedTheme = readSaved("atlas-multidoc-theme");
  applyTheme(savedTheme ? savedTheme === "dark" : systemDark.matches);

  themeBtn?.addEventListener("click", () => {
    const nextDark = document.documentElement.getAttribute("data-theme") !== "dark";
    applyTheme(nextDark);
    saveSetting("atlas-multidoc-theme", nextDark ? "dark" : "light");
  });

  // ---- Helpers ----

  function parseMarkdown(md) {
    if (globalThis.marked && typeof globalThis.marked.parse === "function") {
      return globalThis.marked.parse(md);
    }
    const div = document.createElement("div");
    div.textContent = md;
    return `<p>${div.innerHTML}</p>`;
  }

  function slugify(text, seen) {
    const base =
      text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-") || "section";
    let slug = base;
    let n = 2;
    while (seen.has(slug)) {
      slug = `${base}-${n++}`;
    }
    seen.add(slug);
    return slug;
  }

  function stripMarkdown(md) {
    return md
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/[*_~>|-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through on file://
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  // ---- Parse <script type="text/atlas-doc"> and <script type="text/atlas-map"> ----

  const docs = new Map();
  const docOrder = [];

  for (const script of document.querySelectorAll('script[type="text/atlas-doc"]')) {
    const id = script.dataset.id;
    if (!id) continue;
    const title = script.dataset.title || id;
    const group = script.dataset.group || "Docs";
    const raw = script.textContent.trim();
    const plain = stripMarkdown(raw);

    // Pre-extract h2/h3 headings for search indexing
    const headings = [];
    const seen = new Set();
    for (const line of raw.split("\n")) {
      const m = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
      if (!m) continue;
      const text = stripMarkdown(m[2]);
      if (!text) continue;
      headings.push({
        level: m[1].length,
        text,
        slug: slugify(text, seen),
      });
    }

    docs.set(id, { id, title, group, raw, plain, headings });
    docOrder.push(id);
  }

  const mapPages = new Map();
  if (globalThis.AtlasMap && typeof globalThis.AtlasMap.parsePage === "function") {
    for (const script of document.querySelectorAll('script[type="text/atlas-map"]')) {
      const id = script.dataset.id;
      if (!id) continue;
      const title = script.dataset.title || id;
      const caption = script.dataset.caption || "";
      const raw = script.textContent.trim();
      const text = raw.startsWith("# ")
        ? raw
        : `# ${title}\n\n${caption ? `${caption}\n\n` : ""}${raw}`;
      const page = globalThis.AtlasMap.parsePage(text);
      if (page.problems.length) {
        console.warn(`Map "${id}" parse notes:`, page.problems);
      }
      mapPages.set(id, { id, title: page.title || title, caption, page });
    }
  }

  // ---- Build full-text search index (docs + headings) ----

  const searchIndex = [];
  for (const id of docOrder) {
    const doc = docs.get(id);
    searchIndex.push({
      type: "doc",
      docId: doc.id,
      slug: null,
      title: doc.title,
      group: doc.group,
      body: doc.plain,
      haystack: `${doc.title} ${doc.group} ${doc.plain}`.toLowerCase(),
    });
    for (const h of doc.headings) {
      searchIndex.push({
        type: "heading",
        docId: doc.id,
        slug: h.slug,
        title: h.text,
        group: `${doc.group} › ${doc.title}`,
        body: "",
        haystack: `${h.text} ${doc.title} ${doc.group}`.toLowerCase(),
      });
    }
  }

  function makeSnippet(text, terms) {
    if (!text) return "";
    if (!terms.length) return text.slice(0, 110) + (text.length > 110 ? "…" : "");
    const lower = text.toLowerCase();
    let pos = -1;
    for (const term of terms) {
      const idx = lower.indexOf(term);
      if (idx >= 0 && (pos < 0 || idx < pos)) pos = idx;
    }
    if (pos < 0) return text.slice(0, 110) + (text.length > 110 ? "…" : "");
    const start = Math.max(0, pos - 36);
    const end = Math.min(text.length, start + 116);
    return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
  }

  // ---- Left navigation rail ----

  function renderRail() {
    if (!railTree) return;
    const groups = new Map();
    for (const id of docOrder) {
      const doc = docs.get(id);
      if (!groups.has(doc.group)) groups.set(doc.group, []);
      groups.get(doc.group).push(doc);
    }

    const frag = document.createDocumentFragment();
    for (const [groupName, items] of groups) {
      const section = document.createElement("section");
      section.className = "rail-group";

      const label = document.createElement("div");
      label.className = "rail-group-label";
      label.textContent = groupName;
      section.append(label);

      const list = document.createElement("ul");
      list.className = "rail-list";
      for (const doc of items) {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rail-item";
        btn.dataset.docId = doc.id;

        const titleSpan = document.createElement("span");
        titleSpan.className = "rail-item-title";
        titleSpan.textContent = doc.title;
        btn.append(titleSpan);

        btn.addEventListener("click", () => {
          openDoc(doc.id);
          if (mobileQuery.matches) setMobileRailOpen(false);
        });
        li.append(btn);
        list.append(li);
      }
      section.append(list);
      frag.append(section);
    }
    railTree.replaceChildren(frag);
  }

  function syncRailActive(currentId) {
    if (!railTree) return;
    for (const btn of railTree.querySelectorAll(".rail-item")) {
      if (btn.dataset.docId === currentId) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    }
  }

  // ---- Sidebar open/close (desktop collapse + mobile drawer) ----

  let desktopRailCollapsed = false;
  let mobileRailOpen = false;

  function syncRailState() {
    const isMobile = mobileQuery.matches;
    appShell.classList.toggle("is-rail-collapsed", !isMobile && desktopRailCollapsed);
    appShell.classList.toggle("is-rail-open-mobile", isMobile && mobileRailOpen);
    if (railBackdrop) {
      railBackdrop.hidden = !(isMobile && mobileRailOpen);
    }
    const expanded = isMobile ? mobileRailOpen : !desktopRailCollapsed;
    railToggleBtn?.setAttribute("aria-expanded", String(expanded));
  }

  function setMobileRailOpen(open) {
    mobileRailOpen = open;
    syncRailState();
  }

  railToggleBtn?.addEventListener("click", () => {
    if (mobileQuery.matches) {
      mobileRailOpen = !mobileRailOpen;
    } else {
      desktopRailCollapsed = !desktopRailCollapsed;
    }
    syncRailState();
  });

  railBackdrop?.addEventListener("click", () => setMobileRailOpen(false));
  mobileQuery.addEventListener("change", () => {
    mobileRailOpen = false;
    syncRailState();
  });
  syncRailState();

  // ---- Embedded React Flow map host ----

  let mountedMaps = [];
  let activeFullscreenHost = null;

  function disposeMountedMaps() {
    if (activeFullscreenHost) {
      activeFullscreenHost.setFullscreen(false);
      activeFullscreenHost = null;
    }
    for (const host of mountedMaps) {
      host.dispose();
    }
    mountedMaps = [];
  }

  function mountMapFrame(frame) {
    const rootId = frame.dataset.map;
    if (!rootId || !mapPages.has(rootId) || !globalThis.AtlasMap) return null;

    let workspace = frame.querySelector(".map-workspace");
    if (!workspace) {
      workspace = document.createElement("div");
      workspace.className = "map-workspace";
      frame.append(workspace);
    }

    let trail = [rootId];
    let currentMap = null;
    let isFullscreen = false;
    let returnFocus = null;

    function findParentBox(parentId, childId) {
      const parent = mapPages.get(parentId)?.page;
      if (!parent) return null;
      const section = parent.sections.find((s) =>
        s.items.some((it) => it.key === "Opens" && it.value.trim() === childId),
      );
      return section?.id ?? null;
    }

    function buildCrumbs() {
      if (trail.length < 2) return null;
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
        const label = mapPages.get(id)?.title || id;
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

    function setFullscreen(next) {
      if (isFullscreen === next) return;
      if (next && activeFullscreenHost && activeFullscreenHost !== api) {
        activeFullscreenHost.setFullscreen(false);
      }
      isFullscreen = next;
      if (next) returnFocus = document.activeElement;
      frame.classList.toggle("is-fullscreen", next);
      activeFullscreenHost = next ? api : null;
      currentMap?.setFullscreen(next);
      if (!next && returnFocus && typeof returnFocus.focus === "function") {
        returnFocus.focus({ preventScroll: true });
        returnFocus = null;
      }
    }

    function openTrail(nextTrail, transition) {
      trail = nextTrail;
      const currentId = trail.at(-1);
      const entry = mapPages.get(currentId);
      if (!entry) return;
      currentMap?.dispose();
      currentMap = globalThis.AtlasMap.createMap(workspace, {
        page: entry.page,
        path: currentId,
        crumbs: buildCrumbs(),
        transition,
        fullscreen: {
          active: isFullscreen,
          toggle: () => setFullscreen(!isFullscreen),
        },
        nav: {
          go: (target, opts) => {
            if (!mapPages.has(target)) return;
            const idx = trail.indexOf(target);
            const next = idx >= 0 ? trail.slice(0, idx + 1) : [...trail, target];
            openTrail(next, opts?.transition);
          },
        },
        env: {
          openLabel: (id) => mapPages.get(id)?.title ?? id,
        },
      });
    }

    const api = { setFullscreen, dispose: () => currentMap?.dispose() };
    openTrail([rootId]);
    mountedMaps.push(api);
    return api;
  }

  // ---- Active document rendering, ToC scrollspy & Prev/Next pager ----

  let activeDocId = null;
  let tocObserver = null;
  let tocScrollHandler = null;

  function setHash(hash) {
    const clean = hash.startsWith("#") ? hash : `#${hash}`;
    if (location.hash === clean) return;
    try {
      history.replaceState(null, "", clean);
    } catch {
      // Ignore on restricted origins
    }
  }

  function renderTopbarCrumbs(doc) {
    if (!topbarCrumbs) return;
    const frag = document.createDocumentFragment();
    const groupSpan = document.createElement("span");
    groupSpan.className = "crumb-group";
    groupSpan.textContent = doc.group;

    const sep = document.createElement("span");
    sep.className = "crumb-sep";
    sep.setAttribute("aria-hidden", "true");
    sep.textContent = "›";

    const current = document.createElement("span");
    current.setAttribute("aria-current", "page");
    current.textContent = doc.title;

    frag.append(groupSpan, sep, current);
    topbarCrumbs.replaceChildren(frag);
  }

  function enhanceProse(root, docId) {
    for (const table of root.querySelectorAll("table")) {
      if (table.parentElement?.classList.contains("table-wrap")) continue;
      const wrap = document.createElement("div");
      wrap.className = "table-wrap";
      table.replaceWith(wrap);
      wrap.append(table);
    }

    for (const pre of root.querySelectorAll("pre")) {
      if (pre.parentElement?.classList.contains("code-block")) continue;
      const wrap = document.createElement("div");
      wrap.className = "code-block";
      pre.replaceWith(wrap);
      wrap.append(pre);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.setAttribute("aria-label", "Copy code");
      btn.title = "Copy code";
      btn.innerHTML = ICON_COPY;

      let resetTimer = null;
      btn.addEventListener("click", async () => {
        const text = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
        await copyText(text);
        btn.classList.add("is-copied");
        btn.setAttribute("aria-label", "Copied");
        btn.title = "Copied";
        btn.innerHTML = ICON_CHECK;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          btn.classList.remove("is-copied");
          btn.setAttribute("aria-label", "Copy code");
          btn.title = "Copy code";
          btn.innerHTML = ICON_COPY;
        }, 1600);
      });

      wrap.append(btn);
    }

    const seen = new Set();
    const headings = [];
    for (const h of root.querySelectorAll("h2, h3")) {
      const label = h.textContent.trim();
      const id = h.id || slugify(label, seen);
      h.id = id;
      const anchor = document.createElement("a");
      anchor.className = "heading-anchor";
      anchor.href = `#${docId}/${id}`;
      anchor.setAttribute("aria-label", `Link to ${label}`);
      anchor.textContent = "#";
      h.append(anchor);
      headings.push({ id, label, level: h.tagName === "H3" ? 3 : 2, el: h });
    }

    // Wire internal #<doc-id>, #<doc-id>/<slug>, and #<slug> links
    for (const link of root.querySelectorAll('a[href^="#"]')) {
      link.addEventListener("click", (e) => {
        const raw = link.getAttribute("href").slice(1);
        if (!raw) return;
        const [first, second] = raw.split("/");
        if (docs.has(first)) {
          e.preventDefault();
          openDoc(first, second ? decodeURIComponent(second) : null);
          return;
        }
        const targetEl = document.getElementById(decodeURIComponent(first));
        if (targetEl) {
          e.preventDefault();
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          setHash(`#${docId}/${encodeURIComponent(first)}`);
        }
      });
    }

    return headings;
  }

  function buildToc(headings, docId) {
    if (tocObserver) {
      tocObserver.disconnect();
      tocObserver = null;
    }
    if (tocScrollHandler && docStage) {
      docStage.removeEventListener("scroll", tocScrollHandler);
      tocScrollHandler = null;
    }
    if (!tocNav || !tocRail) return;
    if (!headings.length) {
      tocRail.hidden = true;
      tocNav.replaceChildren();
      return;
    }
    tocRail.hidden = false;

    const linksById = new Map();
    const frag = document.createDocumentFragment();
    for (const h of headings) {
      const a = document.createElement("a");
      a.className = `toc-link toc-level-${h.level}`;
      a.href = `#${docId}/${h.id}`;
      a.textContent = h.label;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        h.el.scrollIntoView({ behavior: "smooth", block: "start" });
        setActive(h.id);
        setHash(`#${docId}/${h.id}`);
      });
      frag.append(a);
      linksById.set(h.id, a);
    }
    tocNav.replaceChildren(frag);

    let activeId = headings[0].id;
    function setActive(id) {
      if (!linksById.has(id)) return;
      activeId = id;
      for (const [key, link] of linksById) {
        const isCurrent = key === activeId;
        link.classList.toggle("is-active", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      }
    }
    setActive(headings[0].id);

    const visible = new Set();
    tocObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        if (visible.size) {
          const first = headings.find((h) => visible.has(h.id));
          if (first) setActive(first.id);
        } else if (docStage) {
          const topOffset = docStage.getBoundingClientRect().top + 48;
          let lastAbove = headings[0];
          for (const h of headings) {
            if (h.el.getBoundingClientRect().top <= topOffset) lastAbove = h;
          }
          setActive(lastAbove.id);
        }
      },
      { root: docStage, rootMargin: "-16px 0px -65% 0px", threshold: 0 },
    );

    for (const h of headings) tocObserver.observe(h.el);

    if (docStage) {
      tocScrollHandler = () => {
        const atBottom = docStage.scrollTop + docStage.clientHeight >= docStage.scrollHeight - 8;
        if (atBottom && headings.length) setActive(headings[headings.length - 1].id);
      };
      docStage.addEventListener("scroll", tocScrollHandler, { passive: true });
    }
  }

  function renderPager(docId) {
    if (!docPager) return;
    const idx = docOrder.indexOf(docId);
    const prev = idx > 0 ? docs.get(docOrder[idx - 1]) : null;
    const next = idx >= 0 && idx < docOrder.length - 1 ? docs.get(docOrder[idx + 1]) : null;

    if (!prev && !next) {
      docPager.hidden = true;
      docPager.replaceChildren();
      return;
    }

    docPager.hidden = false;
    const frag = document.createDocumentFragment();

    if (prev) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pager-card is-prev";
      btn.innerHTML = `<span class="pager-dir">${ICON_PREV}Previous</span><span class="pager-title"></span>`;
      btn.querySelector(".pager-title").textContent = prev.title;
      btn.addEventListener("click", () => openDoc(prev.id));
      frag.append(btn);
    }

    if (next) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pager-card is-next";
      btn.innerHTML = `<span class="pager-dir">Next${ICON_NEXT}</span><span class="pager-title"></span>`;
      btn.querySelector(".pager-title").textContent = next.title;
      btn.addEventListener("click", () => openDoc(next.id));
      frag.append(btn);
    }

    docPager.replaceChildren(frag);
  }

  function openDoc(docId, headingSlug = null) {
    const doc = docs.get(docId);
    if (!doc || !docContent) return;

    const sameDoc = activeDocId === docId;
    activeDocId = docId;

    if (!sameDoc) {
      disposeMountedMaps();
      syncRailActive(docId);
      renderTopbarCrumbs(doc);
      document.title = `${doc.title} — ${brandName}`;
      docContent.innerHTML = parseMarkdown(doc.raw);
      const headings = enhanceProse(docContent, docId);
      buildToc(headings, docId);
      for (const frame of docContent.querySelectorAll(".map-frame[data-map]")) {
        mountMapFrame(frame);
      }
      renderPager(docId);
    }

    if (headingSlug) {
      const targetEl = document.getElementById(headingSlug);
      if (targetEl) {
        targetEl.scrollIntoView({ block: "start" });
      }
      setHash(`#${docId}/${encodeURIComponent(headingSlug)}`);
    } else {
      if (docStage) docStage.scrollTop = 0;
      setHash(`#${docId}`);
    }
  }

  // ---- Command palette / full-text search (⌘K or /) ----

  let cmdOpen = false;
  let cmdMatches = [];
  let cmdActiveIdx = 0;
  let cmdReturnFocus = null;

  function openSearch() {
    if (cmdOpen || !cmdBackdrop || !cmdInput) return;
    cmdOpen = true;
    cmdReturnFocus = document.activeElement;
    cmdBackdrop.hidden = false;
    cmdInput.value = "";
    renderSearchResults("");
    cmdInput.focus();
  }

  function closeSearch() {
    if (!cmdOpen || !cmdBackdrop) return;
    cmdOpen = false;
    cmdBackdrop.hidden = true;
    if (cmdReturnFocus && typeof cmdReturnFocus.focus === "function") {
      cmdReturnFocus.focus({ preventScroll: true });
      cmdReturnFocus = null;
    }
  }

  function renderSearchResults(query) {
    if (!cmdResults) return;
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    cmdMatches = terms.length
      ? searchIndex.filter((item) => terms.every((t) => item.haystack.includes(t)))
      : searchIndex.filter((item) => item.type === "doc");
    cmdActiveIdx = 0;

    if (!cmdMatches.length) {
      const empty = document.createElement("div");
      empty.className = "cmd-empty";
      empty.textContent = `No docs match "${query.trim()}"`;
      cmdResults.replaceChildren(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    cmdMatches.slice(0, 40).forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cmd-item";
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(idx === cmdActiveIdx));
      btn.dataset.index = String(idx);

      const main = document.createElement("span");
      main.className = "cmd-item-main";

      const titleRow = document.createElement("span");
      titleRow.className = "cmd-item-title-row";

      const title = document.createElement("span");
      title.className = "cmd-item-title";
      title.textContent = item.title;

      const kind = document.createElement("span");
      kind.className = "cmd-item-kind";
      kind.textContent = item.type === "heading" ? "Section" : "Doc";

      titleRow.append(title, kind);
      main.append(titleRow);

      const snippet = item.type === "doc" ? makeSnippet(item.body, terms) : "";
      if (snippet) {
        const sub = document.createElement("span");
        sub.className = "cmd-item-sub";
        sub.textContent = snippet;
        main.append(sub);
      }

      const groupBadge = document.createElement("span");
      groupBadge.className = "cmd-item-group";
      groupBadge.textContent = item.group;

      btn.append(main, groupBadge);
      btn.addEventListener("mouseenter", () => setActiveSearchIndex(idx));
      btn.addEventListener("click", () => selectSearchItem(item));
      frag.append(btn);
    });
    cmdResults.replaceChildren(frag);
  }

  function setActiveSearchIndex(nextIdx) {
    const items = cmdResults?.querySelectorAll(".cmd-item");
    if (!items?.length) return;
    cmdActiveIdx = (nextIdx + items.length) % items.length;
    items.forEach((el, i) => {
      const active = i === cmdActiveIdx;
      el.setAttribute("aria-selected", String(active));
      if (active) el.scrollIntoView({ block: "nearest" });
    });
  }

  function selectSearchItem(item) {
    closeSearch();
    openDoc(item.docId, item.slug);
  }

  searchTrigger?.addEventListener("click", openSearch);
  cmdBackdrop?.addEventListener("click", (e) => {
    if (e.target === cmdBackdrop) closeSearch();
  });

  cmdInput?.addEventListener("input", () => {
    renderSearchResults(cmdInput.value);
  });

  cmdInput?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveSearchIndex(cmdActiveIdx + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveSearchIndex(cmdActiveIdx - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = cmdMatches[cmdActiveIdx];
      if (item) selectSearchItem(item);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
    }
  });

  // ---- Global keyboard shortcuts ----

  document.addEventListener("keydown", (e) => {
    const inInput =
      e.target instanceof HTMLElement &&
      (e.target.tagName === "INPUT" ||
        e.target.tagName === "TEXTAREA" ||
        e.target.isContentEditable);

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdOpen) closeSearch();
      else openSearch();
      return;
    }

    if (e.key === "Escape") {
      if (cmdOpen) {
        e.preventDefault();
        closeSearch();
        return;
      }
      if (activeFullscreenHost) {
        e.preventDefault();
        activeFullscreenHost.setFullscreen(false);
        return;
      }
      if (mobileQuery.matches && mobileRailOpen) {
        e.preventDefault();
        setMobileRailOpen(false);
      }
      return;
    }

    if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === "/") {
      e.preventDefault();
      openSearch();
    } else if (e.key === "[") {
      e.preventDefault();
      if (mobileQuery.matches) {
        mobileRailOpen = !mobileRailOpen;
      } else {
        desktopRailCollapsed = !desktopRailCollapsed;
      }
      syncRailState();
    }
  });

  // ---- Hash routing & boot ----

  function openFromHash() {
    const raw = location.hash.replace(/^#/, "");
    const [docId, slug] = raw.split("/");
    if (docId && docs.has(docId)) {
      openDoc(docId, slug ? decodeURIComponent(slug) : null);
      return;
    }
    if (docOrder.length) {
      openDoc(docOrder[0]);
    }
  }

  window.addEventListener("hashchange", openFromHash);

  renderRail();
  openFromHash();
})();
