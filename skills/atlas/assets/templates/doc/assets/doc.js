/* Single-Document Markdown Reader runtime:
 * Renders <script type="text/markdown" id="doc-source"> via marked.min.js,
 * builds sticky On-this-page ToC with IntersectionObserver scrollspy,
 * adds code-block Copy icon buttons, scroll-progress hairline, theme toggle,
 * and mounts optional embedded React Flow maps (<div class="map-frame" data-map="...">).
 * Classic script: works directly over file:// with zero build step. */
(() => {
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  const themeBtn = document.getElementById("themeBtn");
  const topbarTitle = document.getElementById("topbarTitle");
  const scrollProgress = document.getElementById("scrollProgress");
  const docContent = document.getElementById("docContent");
  const tocRail = document.getElementById("tocRail");
  const tocNav = document.getElementById("tocNav");

  const ICON_COPY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>`;
  const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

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

  const savedTheme = readSaved("atlas-doc-theme");
  applyTheme(savedTheme ? savedTheme === "dark" : systemDark.matches);

  themeBtn?.addEventListener("click", () => {
    const nextDark = document.documentElement.getAttribute("data-theme") !== "dark";
    applyTheme(nextDark);
    saveSetting("atlas-doc-theme", nextDark ? "dark" : "light");
  });

  // ---- Scroll progress hairline ----

  function updateScrollProgress() {
    if (!scrollProgress) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
    scrollProgress.style.width = `${pct.toFixed(2)}%`;
  }

  window.addEventListener("scroll", updateScrollProgress, { passive: true });
  window.addEventListener("resize", updateScrollProgress, { passive: true });

  // ---- Copy helper (clipboard API + file:// fallback) ----

  async function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to execCommand on restricted origins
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

  // ---- Markdown rendering ----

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

  function enhanceProse(root) {
    // Wrap tables so narrow viewports scroll inside the table frame
    for (const table of root.querySelectorAll("table")) {
      if (table.parentElement?.classList.contains("table-wrap")) continue;
      const wrap = document.createElement("div");
      wrap.className = "table-wrap";
      table.replaceWith(wrap);
      wrap.append(table);
    }

    // Wrap fenced code blocks with an icon-only Copy button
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

    // Slugify h2/h3 headings and add anchor links
    const seen = new Set();
    const headings = [];
    for (const h of root.querySelectorAll("h2, h3")) {
      const label = h.textContent.trim();
      const id = h.id || slugify(label, seen);
      h.id = id;
      const anchor = document.createElement("a");
      anchor.className = "heading-anchor";
      anchor.href = `#${id}`;
      anchor.setAttribute("aria-label", `Link to ${label}`);
      anchor.textContent = "#";
      h.append(anchor);
      headings.push({ id, label, level: h.tagName === "H3" ? 3 : 2, el: h });
    }
    return headings;
  }

  // ---- Sticky On-this-page ToC + IntersectionObserver scrollspy ----

  function buildToc(headings) {
    if (!tocNav || !tocRail) return;
    if (!headings.length) {
      tocRail.hidden = true;
      return;
    }
    tocRail.hidden = false;

    const linksById = new Map();
    const frag = document.createDocumentFragment();
    for (const h of headings) {
      const a = document.createElement("a");
      a.className = `toc-link toc-level-${h.level}`;
      a.href = `#${h.id}`;
      a.textContent = h.label;
      a.addEventListener("click", () => setActive(h.id));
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
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        if (visible.size) {
          const first = headings.find((h) => visible.has(h.id));
          if (first) setActive(first.id);
        } else {
          // Pick the last heading scrolled above the topbar threshold
          let lastAbove = headings[0];
          for (const h of headings) {
            if (h.el.getBoundingClientRect().top <= 96) lastAbove = h;
          }
          setActive(lastAbove.id);
        }
      },
      { rootMargin: "-56px 0px -65% 0px", threshold: 0 },
    );

    for (const h of headings) observer.observe(h.el);

    window.addEventListener(
      "scroll",
      () => {
        const atBottom =
          window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
        if (atBottom && headings.length) setActive(headings[headings.length - 1].id);
      },
      { passive: true },
    );
  }

  // ---- Optional embedded React Flow maps ----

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

  let activeFullscreenHost = null;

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
      document.body.classList.toggle("has-fullscreen-map", next);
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
    return api;
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeFullscreenHost) {
      e.preventDefault();
      activeFullscreenHost.setFullscreen(false);
    }
  });

  // ---- Boot ----

  const source = document.getElementById("doc-source");
  if (source && docContent) {
    docContent.innerHTML = parseMarkdown(source.textContent.trim());
    const h1Text = docContent.querySelector("h1")?.textContent?.trim();
    if (h1Text) {
      document.title = h1Text;
      if (topbarTitle) topbarTitle.textContent = h1Text;
    }
    const headings = enhanceProse(docContent);
    buildToc(headings);
    for (const frame of docContent.querySelectorAll(".map-frame[data-map]")) {
      mountMapFrame(frame);
    }
  }
  updateScrollProgress();
})();
