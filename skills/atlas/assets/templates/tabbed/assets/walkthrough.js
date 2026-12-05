/* Tabbed Product Walkthrough + Evidence Gallery runtime.
 * Classic script: works 100% offline over file:// with zero build step. */
(() => {
  const esc = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const fmtTime = (s) => {
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    const whole = Math.floor(rem);
    const frac = Math.round((rem - whole) * 10);
    return frac > 0 && s < 10
      ? `${mins}:${String(whole).padStart(2, "0")}.${frac}`
      : `${mins}:${String(whole).padStart(2, "0")}`;
  };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const ICON = {
    zoomIn: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/></svg>`,
    zoomOut: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6"/></svg>`,
    mapPin: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg>`,
    arrowUpRight: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg>`,
    play: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    captions: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/></svg>`,
    layers: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>`,
  };

  // ---- Theme toggle ----
  const themeBtn = document.getElementById("themeBtn");
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  function applyTheme(dark) {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    if (themeBtn) {
      const label = dark ? "Switch to light theme" : "Switch to dark theme";
      themeBtn.setAttribute("aria-label", label);
      themeBtn.title = label;
    }
  }
  applyTheme(
    document.documentElement.getAttribute("data-theme") === "dark" ||
      (!document.documentElement.hasAttribute("data-theme") && systemDark.matches),
  );
  themeBtn?.addEventListener("click", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") !== "dark");
  });

  // ---- Video observer helper ----
  const videoObserver = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.intersectionRatio < 0.4) entry.target.pause();
      }),
    { threshold: [0, 0.4] },
  );

  function dropVideos(root) {
    if (!root) return;
    root.querySelectorAll("video").forEach((v) => {
      v.pause();
      videoObserver.unobserve(v);
    });
  }

  function pauseVideos(root) {
    if (!root) return;
    root.querySelectorAll("video").forEach((v) => v.pause());
  }

  // ---- React Flow map registry & hosts ----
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

  let activeFullscreenHost = null;

  function createMapHost(frame) {
    const rootId = frame.dataset.map;
    const workspace = frame.querySelector(".map-workspace");
    if (!rootId || !workspace || !mapPages.has(rootId)) return null;

    let trail = [rootId];
    let currentMap = null;
    let isFullscreen = false;
    let returnFocus = null;
    let mounted = false;

    function buildCrumbs() {
      if (trail.length < 2) return null;
      const nav = document.createElement("nav");
      nav.className = "crumbs";
      nav.setAttribute("aria-label", "Map breadcrumb");
      trail.forEach((id, index) => {
        if (index > 0) {
          const sep = document.createElement("span");
          sep.setAttribute("aria-hidden", "true");
          sep.textContent = "/";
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

    function findParentBox(parentId, childId) {
      const parent = mapPages.get(parentId)?.page;
      if (!parent) return null;
      const section = parent.sections.find((s) =>
        s.items.some((it) => it.key === "Opens" && it.value.trim() === childId),
      );
      return section?.id ?? null;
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
      mounted = true;
    }

    function pathTo(targetId) {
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
      return null;
    }

    const api = {
      frame,
      rootId,
      owns: (id) => Boolean(pathTo(id)),
      setFullscreen,
      ensureMounted() {
        if (!mounted) {
          openTrail(trail);
        } else {
          requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
        }
      },
      goTo(layerId, boxId) {
        const targetTrail = pathTo(layerId);
        if (!targetTrail) return false;
        if (!mounted || trail.at(-1) !== layerId) openTrail(targetTrail);
        requestAnimationFrame(() => {
          currentMap?.select(boxId);
          frame.scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth", block: "center" });
        });
        return true;
      },
    };

    return api;
  }

  const mapHosts = [...document.querySelectorAll(".map-frame")]
    .map(createMapHost)
    .filter(Boolean);

  // ---- View Tabs ----
  const tabBtns = [...document.querySelectorAll(".view-tab")];
  const tabPanels = new Map(
    tabBtns.map((btn) => [btn.dataset.view, document.getElementById(btn.getAttribute("aria-controls"))]),
  );
  let activeView = "overview";

  function setView(view, opts = {}) {
    if (!tabPanels.has(view)) view = "overview";
    const prevPanel = tabPanels.get(activeView);
    if (prevPanel && activeView !== view) pauseVideos(prevPanel);

    activeView = view;
    tabBtns.forEach((btn) => {
      const selected = btn.dataset.view === view;
      btn.setAttribute("aria-selected", String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });
    tabPanels.forEach((panel, id) => {
      if (panel) panel.hidden = id !== view;
    });

    if (view === "overview") {
      mapHosts.forEach((host) => host.ensureMounted());
    }
    if (!opts.skipHash && location.hash !== `#${view}`) {
      history.replaceState(null, "", `#${view}`);
    }
    if (!opts.skipScroll) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  tabBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => setView(btn.dataset.view));
    btn.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabBtns.length) % tabBtns.length;
      tabBtns[next].focus();
      setView(tabBtns[next].dataset.view);
    });
  });

  function parseMapRef(ref) {
    if (!ref) return null;
    if (typeof ref === "string") {
      const slash = ref.indexOf("/");
      if (slash <= 0 || slash === ref.length - 1) return null;
      return { group: ref.slice(0, slash), node: ref.slice(slash + 1), label: "" };
    }
    if (typeof ref === "object") {
      if (typeof ref.target === "string") {
        const parsed = parseMapRef(ref.target);
        return parsed ? { ...parsed, label: ref.label || "" } : null;
      }
      if (ref.group && ref.node) return { group: ref.group, node: ref.node, label: ref.label || "" };
    }
    return null;
  }

  function goToNode(ref) {
    const link = parseMapRef(ref);
    if (!link) return;
    setView("overview", { skipScroll: true });
    for (const host of mapHosts) {
      if (host.owns(link.group)) {
        host.goTo(link.group, link.node);
        return;
      }
    }
  }

  function jumpButton(ref) {
    const link = parseMapRef(ref);
    if (!link) return null;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jump-btn";
    const entry = mapPages.get(link.group)?.page;
    const node = entry?.mermaid?.nodes.find((n) => n.id === link.node);
    const fallbackLabel = node ? node.label.split(/<br\s*\/?>/)[0].replace(/<[^>]+>/g, "") : link.node;
    btn.innerHTML = `${ICON.mapPin}<span>${esc(link.label || fallbackLabel)}</span>${ICON.arrowUpRight}`;
    btn.title = `Open "${link.label || fallbackLabel}" in Overview map`;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      goToNode(link);
    });
    return btn;
  }

  // ---- Annotated image (callout figure) ----
  function calloutFigure(shot) {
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
        `<button type="button" class="co-badge" data-co="${esc(r.id)}" aria-pressed="false" aria-label="${i + 1}. ${esc(r.label)}" title="${i + 1}. ${esc(r.label)}" ` +
          `style="left: clamp(14px, ${(x / W) * 100}%, calc(100% - 14px)); top: clamp(14px, ${(y / H) * 100}%, calc(100% - 14px));">${i + 1}</button>`,
      );
    });

    fig.innerHTML = `
      <div class="co-frame">
        <div class="co-canvas">
          <img src="${esc(shot.image)}" alt="${esc(shot.title)}" width="${W}" height="${H}" />
          <svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="co-mask" fill-rule="evenodd" d="" />${shapes.join("")}</svg>
          ${badges.join("")}
        </div>
        <button type="button" class="co-zoom" aria-pressed="false" hidden></button>
      </div>
      <ol class="co-legend" data-count="${regions.length}">
        ${regions
          .map(
            (r, i) => `
          <li data-co="${esc(r.id)}">
            <button type="button" class="co-item" data-co="${esc(r.id)}" aria-pressed="false">
              <span class="co-num" aria-hidden="true">${i + 1}</span>
              <span class="co-text">
                <span class="co-label">${esc(r.label)}</span>
                ${r.note ? `<span class="co-note">${esc(r.note)}</span>` : ""}
                ${r.code ? `<code class="co-code">${esc(r.code)}</code>` : ""}
              </span>
            </button>
          </li>`,
          )
          .join("")}
      </ol>
    `;

    const canvas = fig.querySelector(".co-canvas");
    const mask = fig.querySelector(".co-mask");
    const zoomBtn = fig.querySelector(".co-zoom");

    const maskPath = (r) => {
      const pad = Math.max(4, W * 0.006);
      const x1 = Math.max(0, r.x - pad);
      const y1 = Math.max(0, r.y - pad);
      const x2 = Math.min(W, r.x + r.w + pad);
      const y2 = Math.min(H, r.y + r.h + pad);
      const k = Math.min(W * 0.01, (x2 - x1) / 2, (y2 - y1) / 2);
      return (
        `M0 0H${W}V${H}H0Z` +
        `M${x1 + k} ${y1}H${x2 - k}A${k} ${k} 0 0 1 ${x2} ${y1 + k}V${y2 - k}A${k} ${k} 0 0 1 ${x2 - k} ${y2}` +
        `H${x1 + k}A${k} ${k} 0 0 1 ${x1} ${y2 - k}V${y1 + k}A${k} ${k} 0 0 1 ${x1 + k} ${y1}Z`
      );
    };

    const zoomFor = (r) => {
      const s = clamp(Math.min(W / (r.w * 1.4), H / (r.h * 1.4)), 1, 2.2);
      const cx = (r.x + r.w / 2) / W;
      const cy = (r.y + r.h / 2) / H;
      return {
        s,
        tx: clamp(0.5 - s * cx, 1 - s, 0) * 100,
        ty: clamp(0.5 - s * cy, 1 - s, 0) * 100,
      };
    };

    let hovered = null;
    let focused = null;
    let chosen = null;
    let zoomed = false;
    const idOf = (t) => t.closest("[data-co]")?.dataset.co ?? null;

    const light = () => {
      const lit = hovered || focused || chosen;
      fig.classList.toggle("has-lit", Boolean(lit));
      if (lit) mask.setAttribute("d", maskPath(byId[lit]));
      fig.querySelectorAll("[data-co]").forEach((el) => el.classList.toggle("is-lit", el.dataset.co === lit));
      fig
        .querySelectorAll(".co-badge, .co-item")
        .forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.co === chosen)));

      const z = chosen ? zoomFor(byId[chosen]) : null;
      const canZoom = Boolean(z && z.s > 1.05);
      if (!canZoom) zoomed = false;
      zoomBtn.hidden = !canZoom;
      if (canZoom) {
        const n = regions.indexOf(byId[chosen]) + 1;
        const state = zoomed ? "out" : `in-${n}`;
        if (zoomBtn.dataset.state !== state) {
          zoomBtn.dataset.state = state;
          zoomBtn.innerHTML = zoomed
            ? `${ICON.zoomOut}<span>Zoom out</span>`
            : `${ICON.zoomIn}<span>Zoom to ${n}</span>`;
        }
        zoomBtn.setAttribute("aria-pressed", String(zoomed));
        const r = byId[chosen];
        zoomBtn.classList.toggle("at-left", r.x + r.w / 2 > W / 2);
        zoomBtn.classList.toggle("at-bottom", r.y + r.h / 2 < H / 2);
      }
      canvas.style.transform = zoomed ? `translate(${z.tx}%, ${z.ty}%) scale(${z.s})` : "";
      canvas.style.setProperty("--co-zoom", zoomed ? z.s : 1);
    };

    fig.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch") return;
      hovered = idOf(e.target);
      light();
    });
    fig.addEventListener("pointerleave", () => {
      hovered = null;
      light();
    });
    fig.addEventListener("focusin", (e) => {
      focused = e.target.matches(":focus-visible") ? idOf(e.target) : null;
      light();
    });
    fig.addEventListener("focusout", () => {
      focused = null;
      light();
    });
    fig.addEventListener("click", (e) => {
      const target = e.target.closest(".co-badge, .co-item, .co-region");
      if (!target) return;
      chosen = chosen === target.dataset.co ? null : target.dataset.co;
      light();
    });
    zoomBtn.addEventListener("click", () => {
      zoomed = !zoomed;
      light();
    });
    return fig;
  }

  // ---- Video with chapter timeline ----
  function videoFigure(v) {
    const fig = document.createElement("div");
    fig.className = "vid";
    const chapters = (v.chapters || []).map((c) => ({ time: Number(c.time), label: c.label }));
    const captions = v.captions || [];
    fig.innerHTML = `
      <div class="vid-stage">
        <video playsinline preload="metadata" controls ${v.micro ? "loop" : ""} ${v.poster ? `poster="${esc(v.poster)}"` : ""} aria-label="${esc(v.alt || "")}">
          <source src="${esc(v.src)}" type="video/mp4" />
        </video>
      </div>
      ${
        chapters.length || captions.length
          ? `<div class="vid-bar">
              ${
                chapters.length
                  ? `<div class="vid-timeline">
                      <div class="vid-track" role="slider" aria-label="Video timeline" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">
                        ${chapters.map((c) => `<span class="vid-seg" data-start="${c.time}"><span class="vid-seg-fill"></span></span>`).join("")}
                      </div>
                      <div class="vid-chapters" role="group" aria-label="Chapters">
                        ${chapters.map((c) => `<button type="button" class="chapter" data-time="${c.time}"><span class="t">${fmtTime(c.time)}</span><span>${esc(c.label)}</span></button>`).join("")}
                      </div>
                    </div>`
                  : `<span class="vid-spacer"></span>`
              }
              ${captions.length ? `<button type="button" class="icon-btn cc-btn" aria-pressed="true" aria-label="Toggle captions" title="Toggle captions">${ICON.captions}</button>` : ""}
            </div>`
          : ""
      }
      ${captions.length ? `<p class="vid-caption"></p>` : ""}
    `;

    const video = fig.querySelector("video");
    const strip = fig.querySelector(".vid-caption");
    const ccBtn = fig.querySelector(".cc-btn");
    const track = fig.querySelector(".vid-track");
    const segs = [...fig.querySelectorAll(".vid-seg")];
    const fills = segs.map((s) => s.firstElementChild);
    const chapterBtns = [...fig.querySelectorAll(".chapter")];
    const segEnd = (i) => (i + 1 < segs.length ? Number(segs[i + 1].dataset.start) : video.duration);

    const layout = () => {
      if (video.videoWidth && video.videoHeight) fig.style.setProperty("--vid-ar", video.videoWidth / video.videoHeight);
      if (!Number.isFinite(video.duration)) return;
      segs.forEach((s, i) => {
        s.style.flexGrow = Math.max(0.001, segEnd(i) - Number(s.dataset.start));
      });
    };

    const sync = () => {
      const t = video.currentTime;
      if (strip) {
        const cue = captions.find((c) => t >= c.start && t < c.end);
        strip.textContent = cue ? cue.text : "";
      }
      if (Number.isFinite(video.duration) && video.duration > 0) {
        segs.forEach((s, i) => {
          const start = Number(s.dataset.start);
          fills[i].style.width = `${clamp((t - start) / (segEnd(i) - start), 0, 1) * 100}%`;
        });
        if (track) track.setAttribute("aria-valuenow", String(Math.round((t / video.duration) * 100)));
      }
      let current = -1;
      chapterBtns.forEach((b, i) => {
        if (t >= Number(b.dataset.time)) current = i;
      });
      chapterBtns.forEach((b, i) => b.setAttribute("aria-current", String(i === current)));
    };

    video.addEventListener("loadedmetadata", () => {
      layout();
      sync();
    });
    video.addEventListener("timeupdate", sync);
    video.addEventListener("seeked", sync);

    chapterBtns.forEach((b) =>
      b.addEventListener("click", () => {
        video.currentTime = Number(b.dataset.time);
        sync();
        video.play().catch(() => {});
      }),
    );

    if (track) {
      const seekTo = (x) => {
        if (!Number.isFinite(video.duration)) return;
        let i = segs.findLastIndex((s) => s.getBoundingClientRect().left <= x);
        if (i < 0) i = 0;
        const box = segs[i].getBoundingClientRect();
        const start = Number(segs[i].dataset.start);
        video.currentTime = start + clamp((x - box.left) / box.width, 0, 1) * (segEnd(i) - start);
        sync();
      };
      track.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        track.setPointerCapture(e.pointerId);
        seekTo(e.clientX);
      });
      track.addEventListener("pointermove", (e) => {
        if (track.hasPointerCapture(e.pointerId)) seekTo(e.clientX);
      });
      track.addEventListener("keydown", (e) => {
        if (!Number.isFinite(video.duration)) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          video.currentTime = Math.max(0, video.currentTime - 1);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          video.currentTime = Math.min(video.duration, video.currentTime + 1);
        }
      });
    }

    ccBtn?.addEventListener("click", () => {
      const on = ccBtn.getAttribute("aria-pressed") !== "true";
      ccBtn.setAttribute("aria-pressed", String(on));
      if (strip) strip.hidden = !on;
    });

    videoObserver.observe(video);
    sync();
    return fig;
  }

  // ---- Walkthrough Stepper ----
  const STEPS = globalThis.EXPLAINER_STEPS || [];
  const SCREENS = globalThis.EXPLAINER_SCREENS || {};
  const stepper = document.getElementById("stepper");
  const walkthroughCount = document.getElementById("walkthroughCount");
  if (walkthroughCount) walkthroughCount.textContent = String(STEPS.length);

  let stepIndex = 0;
  let stepMode = "step";
  let renderStepFn = null;

  if (stepper && STEPS.length) {
    const stepBody = document.getElementById("stepBody");
    const stepCount = document.getElementById("stepCount");
    const stepDots = document.getElementById("stepDots");
    const stepPrev = document.getElementById("stepPrev");
    const stepNext = document.getElementById("stepNext");
    const modeBtns = stepper.querySelectorAll(".mode-btn");

    function resolveShot(shot) {
      return typeof shot === "string" ? SCREENS[shot] : shot;
    }

    function renderMediaItem(m) {
      if (m.type === "video" && m.video) return videoFigure(m.video);
      if (m.shot) {
        const resolved = resolveShot(m.shot);
        if (resolved) return calloutFigure(resolved);
      }
      return null;
    }

    function buildStepContent(step, number) {
      const frag = document.createDocumentFragment();
      const head = document.createElement("div");
      head.className = "step-head";

      const copy = document.createElement("div");
      copy.className = "step-copy";

      const title = document.createElement("h2");
      title.className = "step-title";
      if (number) {
        const num = document.createElement("span");
        num.className = "step-num";
        num.textContent = number;
        title.append(num);
      }
      title.append(step.title);

      const caption = document.createElement("p");
      caption.className = "step-caption";
      caption.textContent = step.caption;
      copy.append(title, caption);
      head.append(copy);

      const jump = step.diagramLink && jumpButton(step.diagramLink);
      if (jump) head.append(jump);
      frag.append(head);

      const mediaList = Array.isArray(step.media)
        ? step.media
        : step.shot
          ? [{ type: "callout", shot: step.shot }]
          : step.video
            ? [{ type: "video", video: step.video }]
            : [];

      if (mediaList.length === 1) {
        const el = renderMediaItem(mediaList[0]);
        if (el) frag.append(el);
      } else if (mediaList.length > 1) {
        const wrap = document.createElement("div");
        wrap.className = "media-switcher";
        const bar = document.createElement("div");
        bar.className = "media-tabs";
        bar.setAttribute("role", "tablist");
        bar.setAttribute("aria-label", "Step media");

        const slot = document.createElement("div");
        slot.className = "media-slot";

        function showMedia(idx) {
          dropVideos(slot);
          bar.querySelectorAll("button").forEach((b, i) => {
            b.setAttribute("aria-selected", String(i === idx));
          });
          const el = renderMediaItem(mediaList[idx]);
          if (el) slot.replaceChildren(el);
        }

        mediaList.forEach((m, i) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "media-tab";
          btn.setAttribute("role", "tab");
          btn.setAttribute("aria-selected", String(i === 0));
          btn.textContent = m.label || (m.type === "video" ? "Clip" : `View ${i + 1}`);
          btn.addEventListener("click", () => showMedia(i));
          bar.append(btn);
        });

        wrap.append(bar, slot);
        showMedia(0);
        frag.append(wrap);
      }

      return frag;
    }

    stepDots.innerHTML = STEPS.map(
      (s, i) =>
        `<button type="button" class="step-dot" data-step="${i}" aria-label="Step ${i + 1}: ${esc(s.title)}" title="Step ${i + 1}: ${esc(s.title)}"></button>`,
    ).join("");

    function renderStep(i) {
      stepIndex = clamp(i, 0, STEPS.length - 1);
      dropVideos(stepBody);
      stepBody.replaceChildren(buildStepContent(STEPS[stepIndex]));
      stepCount.textContent = `${stepIndex + 1} / ${STEPS.length}`;
      stepDots.querySelectorAll(".step-dot").forEach((d, n) => {
        d.classList.toggle("done", n < stepIndex);
        if (n === stepIndex) d.setAttribute("aria-current", "step");
        else d.removeAttribute("aria-current");
      });
      stepPrev.disabled = stepIndex === 0;
      stepNext.disabled = stepIndex === STEPS.length - 1;
    }
    renderStepFn = renderStep;

    function renderAllSteps() {
      dropVideos(stepBody);
      stepBody.replaceChildren(
        ...STEPS.map((step, i) => {
          const item = document.createElement("article");
          item.className = "step-item";
          item.append(buildStepContent(step, String(i + 1).padStart(2, "0")));
          return item;
        }),
      );
      stepCount.textContent = `${STEPS.length} steps`;
    }

    function setStepMode(mode) {
      stepMode = mode;
      stepper.dataset.mode = mode;
      modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
      if (mode === "all") renderAllSteps();
      else renderStep(stepIndex);
    }

    stepDots.addEventListener("click", (e) => {
      const dot = e.target.closest(".step-dot");
      if (dot) renderStep(Number(dot.dataset.step));
    });
    stepPrev.addEventListener("click", () => renderStep(stepIndex - 1));
    stepNext.addEventListener("click", () => renderStep(stepIndex + 1));
    modeBtns.forEach((b) => b.addEventListener("click", () => setStepMode(b.dataset.mode)));

    renderStep(0);
  }

  // ---- Evidence Gallery & Modal Lightbox ----
  const EVIDENCE = globalThis.EXPLAINER_EVIDENCE || [];
  const evidenceCount = document.getElementById("evidenceCount");
  if (evidenceCount) evidenceCount.textContent = String(EVIDENCE.length);

  const filtersHost = document.getElementById("evidenceFilters");
  const gridHost = document.getElementById("evidenceGrid");
  const emptyHost = document.getElementById("evidenceEmpty");
  const resetBtn = document.getElementById("evidenceReset");

  const lightbox = document.getElementById("lightbox");
  const lightboxTag = document.getElementById("lightboxTag");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxCount = document.getElementById("lightboxCount");
  const lightboxBody = document.getElementById("lightboxBody");
  const lightboxSummary = document.getElementById("lightboxSummary");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");
  const lightboxClose = document.getElementById("lightboxClose");

  let activeFilter = "all";
  let filteredEvidence = EVIDENCE;
  let lightboxIndex = -1;
  let lightboxReturnFocus = null;

  function isLightboxOpen() {
    return Boolean(lightbox && !lightbox.hidden);
  }

  function openLightbox(index, trigger) {
    if (!lightbox || index < 0 || index >= filteredEvidence.length) return;
    if (!isLightboxOpen()) {
      lightboxReturnFocus = trigger || document.activeElement;
    }
    lightboxIndex = index;
    const item = filteredEvidence[index];
    dropVideos(lightboxBody);

    lightboxTag.textContent = item.tag;
    lightboxTitle.textContent = item.title;
    lightboxCount.textContent = `${index + 1} / ${filteredEvidence.length}`;
    lightboxSummary.textContent = item.summary || "";
    lightboxPrev.disabled = index === 0;
    lightboxNext.disabled = index === filteredEvidence.length - 1;

    if (item.video) {
      lightboxBody.replaceChildren(videoFigure(item.video));
    } else if (item.shot && SCREENS[item.shot]) {
      lightboxBody.replaceChildren(calloutFigure(SCREENS[item.shot]));
    } else if (item.src) {
      const img = document.createElement("img");
      img.className = "lightbox-img";
      img.src = item.src;
      img.alt = item.title;
      lightboxBody.replaceChildren(img);
    }

    lightbox.hidden = false;
    document.body.classList.add("has-lightbox");
    lightboxClose.focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!isLightboxOpen()) return;
    dropVideos(lightboxBody);
    lightboxBody.replaceChildren();
    lightbox.hidden = true;
    document.body.classList.remove("has-lightbox");
    lightboxIndex = -1;
    if (lightboxReturnFocus && typeof lightboxReturnFocus.focus === "function") {
      lightboxReturnFocus.focus({ preventScroll: true });
      lightboxReturnFocus = null;
    }
  }

  lightbox?.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) closeLightbox();
  });
  lightboxClose?.addEventListener("click", closeLightbox);
  lightboxPrev?.addEventListener("click", () => openLightbox(lightboxIndex - 1));
  lightboxNext?.addEventListener("click", () => openLightbox(lightboxIndex + 1));

  function renderEvidence() {
    if (!gridHost) return;
    filteredEvidence = activeFilter === "all" ? EVIDENCE : EVIDENCE.filter((it) => it.cat === activeFilter);
    if (emptyHost) emptyHost.hidden = filteredEvidence.length > 0;
    gridHost.hidden = filteredEvidence.length === 0;

    gridHost.replaceChildren(
      ...filteredEvidence.map((item, idx) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "ev-card";
        card.dataset.id = item.id;
        card.innerHTML = `
          <div class="ev-thumb">
            <img src="${esc(item.thumb)}" alt="" loading="lazy" />
            ${item.video ? `<span class="ev-play" aria-hidden="true">${ICON.play}</span>` : ""}
            ${item.shot && SCREENS[item.shot]?.regions?.length ? `<span class="ev-markers">${SCREENS[item.shot].regions.length} callouts</span>` : ""}
          </div>
          <div class="ev-body">
            <span class="ev-tag" data-cat="${esc(item.cat)}">${esc(item.tag)}</span>
            <h3 class="ev-title">${esc(item.title)}</h3>
            <p class="ev-summary">${esc(item.summary)}</p>
          </div>
        `;
        card.addEventListener("click", () => openLightbox(idx, card));
        return card;
      }),
    );
  }

  if (filtersHost && EVIDENCE.length) {
    const categories = [];
    const seen = new Set();
    for (const it of EVIDENCE) {
      if (!seen.has(it.cat)) {
        seen.add(it.cat);
        categories.push({ id: it.cat, label: it.tag, count: EVIDENCE.filter((e) => e.cat === it.cat).length });
      }
    }
    const pills = [{ id: "all", label: "All", count: EVIDENCE.length }, ...categories];
    filtersHost.innerHTML = pills
      .map(
        (p) =>
          `<button type="button" class="filter-pill" data-cat="${esc(p.id)}" aria-pressed="${p.id === "all"}">` +
          `<span>${esc(p.label)}</span><span class="pill-count">${p.count}</span></button>`,
      )
      .join("");

    filtersHost.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (!btn) return;
      activeFilter = btn.dataset.cat;
      filtersHost.querySelectorAll(".filter-pill").forEach((p) => {
        p.setAttribute("aria-pressed", String(p.dataset.cat === activeFilter));
      });
      renderEvidence();
    });
    resetBtn?.addEventListener("click", () => {
      activeFilter = "all";
      filtersHost.querySelectorAll(".filter-pill").forEach((p) => {
        p.setAttribute("aria-pressed", String(p.dataset.cat === "all"));
      });
      renderEvidence();
    });
    renderEvidence();
  }

  // ---- Global keyboard shortcuts ----
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (isLightboxOpen()) {
        e.preventDefault();
        closeLightbox();
        return;
      }
      if (activeFullscreenHost) {
        e.preventDefault();
        activeFullscreenHost.setFullscreen(false);
        return;
      }
    }

    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "VIDEO") return;

    if (isLightboxOpen()) {
      if (e.key === "ArrowLeft" && lightboxIndex > 0) {
        e.preventDefault();
        openLightbox(lightboxIndex - 1);
      } else if (e.key === "ArrowRight" && lightboxIndex < filteredEvidence.length - 1) {
        e.preventDefault();
        openLightbox(lightboxIndex + 1);
      }
      return;
    }

    if (activeView === "walkthrough" && stepMode === "step" && !activeFullscreenHost && renderStepFn) {
      if (e.key === "ArrowLeft" && stepIndex > 0) {
        e.preventDefault();
        renderStepFn(stepIndex - 1);
      } else if (e.key === "ArrowRight" && stepIndex < STEPS.length - 1) {
        e.preventDefault();
        renderStepFn(stepIndex + 1);
      }
    }
  });

  // ---- Initial view from hash ----
  const initialHash = location.hash.replace(/^#/, "");
  setView(tabPanels.has(initialHash) ? initialHash : "overview", { skipHash: true, skipScroll: true });
})();
