/* Split-Stage Scrollytelling Walkthrough runtime.
 * Classic script (works 100% offline over file:// with zero network requests). */
(() => {
  const esc = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobileQuery = window.matchMedia("(max-width: 959px)");

  const ICONS = {
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M10 6.5h4M17.5 10v4"/></svg>',
    shot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>',
  };

  // ---- Theme toggle ----
  const themeBtn = document.getElementById("themeBtn");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function readStoredTheme() {
    try {
      return localStorage.getItem("atlas-scrolly-theme");
    } catch {
      return null;
    }
  }

  function applyTheme(dark, persist = false) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    if (themeBtn) {
      const label = dark ? "Switch to light theme" : "Switch to dark theme";
      themeBtn.setAttribute("aria-label", label);
      themeBtn.title = label;
    }
    if (persist) {
      try {
        localStorage.setItem("atlas-scrolly-theme", dark ? "dark" : "light");
      } catch {
        // Ignore storage errors under restricted file:// contexts.
      }
    }
  }

  const storedTheme = readStoredTheme();
  applyTheme(storedTheme ? storedTheme === "dark" : systemDark.matches);
  themeBtn?.addEventListener("click", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") !== "dark", true);
  });

  // ---- Parse embedded Atlas maps ----
  const mapPages = new Map();
  for (const script of document.querySelectorAll('script[type="text/atlas-map"]')) {
    const id = script.dataset.id;
    if (!id) continue;
    const title = script.dataset.title || id;
    const caption = script.dataset.caption || "";
    const raw = script.textContent.trim();
    const text = raw.startsWith("# ") ? raw : `# ${title}\n\n${caption ? caption + "\n\n" : ""}${raw}`;
    const page = globalThis.AtlasMap.parsePage(text);
    if (page.problems.length) {
      console.warn(`Map "${id}" parse notes:`, page.problems);
    }
    mapPages.set(id, { id, title: page.title || title, caption, page });
  }

  // ---- DOM references ----
  const steps = [...document.querySelectorAll(".step-card")];
  const stepCounter = document.getElementById("stepCounter");
  const prevStepBtn = document.getElementById("prevStepBtn");
  const nextStepBtn = document.getElementById("nextStepBtn");
  const shotFullscreenBtn = document.getElementById("shotFullscreenBtn");
  const shotZoomBtn = document.getElementById("shotZoomBtn");
  const stageShotTools = document.getElementById("stageShotTools");
  const scrollProgress = document.getElementById("scrollProgress");

  const stageColumn = document.getElementById("stageColumn");
  const stageFrame = document.getElementById("stageFrame");
  const stageKindIcon = document.getElementById("stageKindIcon");
  const stageTitle = document.getElementById("stageTitle");
  const stageFocusPill = document.getElementById("stageFocusPill");
  const stageMapLayer = document.getElementById("stageMapLayer");
  const stageMapWorkspace = document.getElementById("stageMapWorkspace");
  const stageShotLayer = document.getElementById("stageShotLayer");
  const stageShotContent = document.getElementById("stageShotContent");

  // ---- Stage state ----
  let activeIndex = -1;
  let activeKind = null; // "map" | "shot"
  let isFullscreen = false;
  let returnFocus = null;

  // Map state
  let currentTrail = [];
  let currentMapId = null;
  let currentMap = null;
  let panelHideObserver = null;

  // Shot state
  let currentShotId = null;
  let currentShotApi = null;

  // ---- Fullscreen management (shared across map & screenshot stages) ----
  function setFullscreen(next) {
    if (isFullscreen === next) return;
    isFullscreen = next;
    if (next) returnFocus = document.activeElement;
    stageFrame.classList.toggle("is-fullscreen", next);
    document.body.classList.toggle("has-fullscreen-stage", next);

    const label = next ? "Exit full screen" : "Full screen stage";
    const title = next ? "Exit full screen (Esc)" : "Full screen stage";
    if (shotFullscreenBtn) {
      shotFullscreenBtn.setAttribute("aria-pressed", String(next));
      shotFullscreenBtn.setAttribute("aria-label", label);
      shotFullscreenBtn.title = title;
    }

    currentMap?.setFullscreen(next);

    if (!next && returnFocus && typeof returnFocus.focus === "function") {
      returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    }
  }

  shotFullscreenBtn?.addEventListener("click", () => setFullscreen(!isFullscreen));

  // ---- Interactive React Flow map stage ----
  function findParentBox(parentId, childId) {
    const parent = mapPages.get(parentId)?.page;
    if (!parent) return null;
    const section = parent.sections.find((s) =>
      s.items.some((it) => it.key === "Opens" && it.value.trim() === childId),
    );
    return section?.id ?? null;
  }

  function trailTo(targetId) {
    if (!mapPages.has(targetId)) return null;
    const rootId = mapPages.has("system") ? "system" : mapPages.keys().next().value;
    if (targetId === rootId) return [rootId];
    const visited = new Set([rootId]);
    const queue = [[rootId]];
    while (queue.length) {
      const path = queue.shift();
      const page = mapPages.get(path.at(-1))?.page;
      if (!page) continue;
      for (const s of page.sections) {
        const opens = s.items.find((it) => it.key === "Opens")?.value?.trim();
        if (!opens || !mapPages.has(opens) || visited.has(opens)) continue;
        const next = [...path, opens];
        if (opens === targetId) return next;
        visited.add(opens);
        queue.push(next);
      }
    }
    return [targetId];
  }

  function buildCrumbs(trail) {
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
          mountMapTrail(trail.slice(0, index + 1), null, { direction: "up", box });
        });
        nav.append(btn);
      }
    });
    return nav;
  }

  function hideInspectorOnceMounted() {
    panelHideObserver?.disconnect();
    panelHideObserver = null;

    const tryHide = () => {
      const btn = stageMapWorkspace.querySelector('.diagram-tools button[aria-label="Hide inspector"]');
      if (btn && btn.getAttribute("aria-pressed") === "true") {
        btn.click();
        return true;
      }
      return false;
    };

    if (tryHide()) return;

    panelHideObserver = new MutationObserver(() => {
      if (tryHide()) {
        panelHideObserver?.disconnect();
        panelHideObserver = null;
      }
    });
    panelHideObserver.observe(stageMapWorkspace, { childList: true, subtree: true });
  }

  function ensureInspectorOpen() {
    if (!stageMapWorkspace.classList.contains("is-panel-hidden")) return;
    const btn = stageMapWorkspace.querySelector('.diagram-tools button[aria-label="Show inspector"]');
    if (btn) btn.click();
    else stageMapWorkspace.classList.remove("is-panel-hidden");
  }

  function mountMapTrail(nextTrail, selectNodeId, transition) {
    currentTrail = nextTrail;
    const targetId = currentTrail.at(-1);
    const entry = mapPages.get(targetId);
    if (!entry) return;

    currentMap?.dispose();
    panelHideObserver?.disconnect();
    panelHideObserver = null;

    // Default inspector hidden so the sticky stage gives maximum breathing room to the canvas.
    stageMapWorkspace.classList.add("is-panel-hidden");

    currentMapId = targetId;
    currentMap = globalThis.AtlasMap.createMap(stageMapWorkspace, {
      page: entry.page,
      path: targetId,
      crumbs: buildCrumbs(currentTrail),
      transition,
      fullscreen: {
        active: isFullscreen,
        toggle: () => setFullscreen(!isFullscreen),
      },
      nav: {
        go: (target, opts) => {
          if (!mapPages.has(target)) return;
          const idx = currentTrail.indexOf(target);
          const next = idx >= 0 ? currentTrail.slice(0, idx + 1) : [...currentTrail, target];
          mountMapTrail(next, null, opts?.transition);
          stageTitle.textContent = mapPages.get(target)?.title || target;
        },
      },
      env: {
        openLabel: (id) => mapPages.get(id)?.title ?? id,
        showPanel: ensureInspectorOpen,
      },
    });

    if (selectNodeId) {
      currentMap.select(selectNodeId);
    }
    hideInspectorOnceMounted();
  }

  function showMapStage(layerId, nodeId, focusLabel) {
    const entry = mapPages.get(layerId);
    if (!entry) return;

    activeKind = "map";
    stageKindIcon.innerHTML = ICONS.map;
    stageTitle.textContent = entry.title;
    stageFocusPill.textContent = focusLabel || "";
    stageShotTools.hidden = true;

    stageMapLayer.classList.add("is-active");
    stageMapLayer.removeAttribute("aria-hidden");
    stageShotLayer.classList.remove("is-active");
    stageShotLayer.setAttribute("aria-hidden", "true");

    if (currentMapId === layerId && currentMap) {
      currentMap.select(nodeId || null);
    } else {
      mountMapTrail(trailTo(layerId) || [layerId], nodeId || null);
    }
  }

  // ---- Annotated screenshot stage with SVG spotlight ----
  function renderShot(shotId, initialRegionId) {
    const shot = globalThis.EXPLAINER_SCREENS?.[shotId];
    if (!shot) return null;

    const W = Number(shot.width);
    const H = Number(shot.height);
    const regions = (shot.regions || []).map((r) => ({
      ...r,
      x: Number(r.x),
      y: Number(r.y),
      w: Number(r.w),
      h: Number(r.h),
    }));
    const byId = Object.fromEntries(regions.map((r) => [r.id, r]));

    const fig = document.createElement("div");
    fig.className = "co-figure";
    fig.style.setProperty("--co-ar", W / H);

    const shapes = [];
    const badges = [];
    regions.forEach((r, i) => {
      const { x, y, w, h } = r;
      shapes.push(
        `<g class="co-region" data-co="${esc(r.id)}">` +
          `<rect class="co-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.round(W * 0.008)}" /></g>`,
      );
      badges.push(
        `<button type="button" class="co-badge" data-co="${esc(r.id)}" aria-pressed="false" aria-label="${i + 1}. ${esc(r.label)}" ` +
          `style="left: clamp(12px, ${(x / W) * 100}%, calc(100% - 12px)); top: clamp(12px, ${(y / H) * 100}%, calc(100% - 12px));">${i + 1}</button>`,
      );
    });

    fig.innerHTML = `
      <div class="co-frame">
        <div class="co-canvas">
          <img src="${esc(shot.image)}" alt="${esc(shot.title)}" width="${W}" height="${H}" />
          <svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="co-mask" fill-rule="evenodd" d="" />${shapes.join("")}</svg>
          ${badges.join("")}
        </div>
      </div>
      <ol class="co-legend">
        ${regions
          .map(
            (r, i) => `
          <li data-co="${esc(r.id)}">
            <button type="button" class="co-item" data-co="${esc(r.id)}" aria-pressed="false">
              <span class="co-num" aria-hidden="true">${i + 1}</span>
              <span class="co-text">
                <span class="co-label">${esc(r.label)}</span>
                ${r.note ? `<span class="co-note">${esc(r.note)}</span>` : ""}
                ${r.code ? `<span class="co-code">${esc(r.code)}</span>` : ""}
              </span>
            </button>
          </li>`,
          )
          .join("")}
      </ol>`;

    const canvas = fig.querySelector(".co-canvas");
    const mask = fig.querySelector(".co-mask");
    const pad = Math.round(W * 0.004);
    const outer = `M0 0H${W}V${H}H0Z`;

    let litId = null;
    let zoomed = false;

    function maskPathFor(r) {
      const x = Math.max(0, r.x - pad);
      const y = Math.max(0, r.y - pad);
      const w = Math.min(W - x, r.w + pad * 2);
      const h = Math.min(H - y, r.h + pad * 2);
      return `${outer} M${x} ${y}h${w}v${h}h${-w}Z`;
    }

    function applyZoom() {
      const r = zoomed && litId ? byId[litId] : null;
      if (!r) {
        canvas.style.transform = "";
        canvas.style.setProperty("--co-zoom", "1");
      } else {
        const margin = 1.6;
        const scale = clamp(Math.min(W / (r.w * margin), H / (r.h * margin)), 1.35, 2.8);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const tx = clamp((W / 2 - cx * scale) / W, 1 - scale, 0) * 100;
        const ty = clamp((H / 2 - cy * scale) / H, 1 - scale, 0) * 100;
        canvas.style.transform = `translate(${tx}%, ${ty}%) scale(${scale})`;
        canvas.style.setProperty("--co-zoom", String(scale));
      }
      if (shotZoomBtn) {
        shotZoomBtn.hidden = !litId;
        shotZoomBtn.setAttribute("aria-pressed", String(zoomed));
        const label = zoomed ? "Reset zoom" : "Zoom to callout";
        shotZoomBtn.setAttribute("aria-label", label);
        shotZoomBtn.title = label;
      }
    }

    function setLit(id) {
      litId = id && byId[id] ? id : null;
      fig.classList.toggle("has-lit", Boolean(litId));
      mask.setAttribute("d", litId ? maskPathFor(byId[litId]) : "");
      for (const el of fig.querySelectorAll("[data-co]")) {
        const match = el.dataset.co === litId;
        el.classList.toggle("is-lit", match);
        if (el.tagName === "BUTTON") el.setAttribute("aria-pressed", String(match));
      }
      if (!litId) zoomed = false;
      applyZoom();
    }

    fig.addEventListener("click", (e) => {
      const hit = e.target.closest("[data-co]");
      if (!hit) {
        if (e.target.closest(".co-frame")) setLit(null);
        return;
      }
      const id = hit.dataset.co;
      setLit(litId === id ? null : id);
    });

    stageShotContent.replaceChildren(fig);
    setLit(initialRegionId || regions[0]?.id || null);

    return {
      setLit,
      toggleZoom() {
        if (!litId) return;
        zoomed = !zoomed;
        applyZoom();
      },
      resetZoom() {
        zoomed = false;
        applyZoom();
      },
    };
  }

  shotZoomBtn?.addEventListener("click", () => {
    currentShotApi?.toggleZoom();
  });

  function showShotStage(shotId, regionId, focusLabel) {
    const shot = globalThis.EXPLAINER_SCREENS?.[shotId];
    if (!shot) return;

    activeKind = "shot";
    stageKindIcon.innerHTML = ICONS.shot;
    stageTitle.textContent = shot.title;
    stageFocusPill.textContent = focusLabel || "";
    stageShotTools.hidden = false;

    stageShotLayer.classList.add("is-active");
    stageShotLayer.removeAttribute("aria-hidden");
    stageMapLayer.classList.remove("is-active");
    stageMapLayer.setAttribute("aria-hidden", "true");

    if (currentShotId === shotId && currentShotApi) {
      currentShotApi.resetZoom();
      currentShotApi.setLit(regionId || null);
    } else {
      currentShotId = shotId;
      currentShotApi = renderShot(shotId, regionId);
    }
  }

  // ---- Step activation & scroll synchronization ----
  let scrollLockUntil = 0;

  function scrollToStep(card) {
    scrollLockUntil = performance.now() + 750;
    const topbarH = 48;
    const mobileStageH = mobileQuery.matches && stageColumn ? stageColumn.getBoundingClientRect().height : 0;
    const offset = topbarH + mobileStageH + 16;
    const y = card.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({
      top: Math.max(0, y),
      behavior: reduceMotion.matches ? "instant" : "smooth",
    });
  }

  function activateStep(index, { scroll = false } = {}) {
    const next = clamp(index, 0, steps.length - 1);
    const card = steps[next];
    if (!card) return;

    if (scroll) scrollToStep(card);
    if (next === activeIndex) return;

    activeIndex = next;
    steps.forEach((el, i) => {
      const isCurrent = i === activeIndex;
      el.classList.toggle("is-active", isCurrent);
      if (isCurrent) el.setAttribute("aria-current", "step");
      else el.removeAttribute("aria-current");
    });

    if (stepCounter) stepCounter.textContent = `${activeIndex + 1} / ${steps.length}`;
    if (prevStepBtn) prevStepBtn.disabled = activeIndex === 0;
    if (nextStepBtn) nextStepBtn.disabled = activeIndex === steps.length - 1;

    const focusLabel = card.dataset.focusLabel || "";
    if (card.dataset.map) {
      showMapStage(card.dataset.map, card.dataset.node || null, focusLabel);
    } else if (card.dataset.shot) {
      showShotStage(card.dataset.shot, card.dataset.region || null, focusLabel);
    }
  }

  // Click / keyboard on step cards
  steps.forEach((card, i) => {
    card.addEventListener("click", () => activateStep(i, { scroll: true }));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        activateStep(i, { scroll: true });
      }
    });
  });

  // Topbar prev / next buttons
  prevStepBtn?.addEventListener("click", () => activateStep(activeIndex - 1, { scroll: true }));
  nextStepBtn?.addEventListener("click", () => activateStep(activeIndex + 1, { scroll: true }));

  // Global keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isFullscreen) {
      e.preventDefault();
      setFullscreen(false);
      return;
    }
    if (isFullscreen) return;
    if (e.target.closest("input, textarea, select, .react-flow")) return;
    if (e.key === "ArrowDown" || e.key === "j") {
      if (activeIndex < steps.length - 1) {
        e.preventDefault();
        activateStep(activeIndex + 1, { scroll: true });
      }
    } else if (e.key === "ArrowUp" || e.key === "k") {
      if (activeIndex > 0) {
        e.preventDefault();
        activateStep(activeIndex - 1, { scroll: true });
      }
    }
  });

  // ---- IntersectionObserver for scroll-driven stage updates ----
  let observer = null;

  function setupObserver() {
    observer?.disconnect();
    const topMargin = mobileQuery.matches ? "-36%" : "-18%";
    const bottomMargin = mobileQuery.matches ? "-44%" : "-56%";

    observer = new IntersectionObserver(
      (entries) => {
        if (performance.now() < scrollLockUntil) return;
        const intersecting = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (!intersecting.length) return;
        const idx = steps.indexOf(intersecting[0].target);
        if (idx >= 0) activateStep(idx, { scroll: false });
      },
      {
        rootMargin: `${topMargin} 0px ${bottomMargin} 0px`,
        threshold: 0,
      },
    );

    steps.forEach((card) => observer.observe(card));
  }

  setupObserver();
  mobileQuery.addEventListener("change", setupObserver);

  // ---- Hairline scroll progress bar ----
  let progressRaf = 0;
  function updateProgress() {
    progressRaf = 0;
    if (!scrollProgress) return;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = clamp(window.scrollY / maxScroll, 0, 1);
    scrollProgress.style.transform = `scaleX(${ratio})`;
  }

  window.addEventListener(
    "scroll",
    () => {
      if (!progressRaf) progressRaf = requestAnimationFrame(updateProgress);
    },
    { passive: true },
  );
  window.addEventListener("resize", updateProgress, { passive: true });

  // ---- Initialize ----
  activateStep(0, { scroll: false });
  updateProgress();
})();
