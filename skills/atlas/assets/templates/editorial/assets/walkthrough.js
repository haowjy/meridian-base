/* Walkthrough runtime: React Flow map hosts (drill-down + fullscreen), steps,
 * annotated callout images, chaptered video player, and light/dark theme toggle.
 * Classic script (works directly over file:// with no bundler or server). */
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
    zoomIn: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg>`,
    zoomOut: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.5 10.5h6"/></svg>`,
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
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark" || (!document.documentElement.hasAttribute("data-theme") && systemDark.matches));
  themeBtn?.addEventListener("click", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") !== "dark");
  });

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

  function mountMapFrame(frame) {
    const rootId = frame.dataset.map;
    const workspace = frame.querySelector(".map-workspace");
    if (!rootId || !workspace || !mapPages.has(rootId)) return null;

    let trail = [rootId];
    let currentMap = null;
    let isFullscreen = false;
    let returnFocus = null;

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
      goTo(layerId, boxId) {
        const targetTrail = pathTo(layerId);
        if (!targetTrail) return false;
        if (trail.at(-1) !== layerId) openTrail(targetTrail);
        currentMap?.select(boxId);
        frame.scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth", block: "center" });
        return true;
      },
    };

    openTrail(trail);
    return api;
  }

  const mapHosts = [...document.querySelectorAll(".map-frame")]
    .map(mountMapFrame)
    .filter(Boolean);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeFullscreenHost) {
      e.preventDefault();
      activeFullscreenHost.setFullscreen(false);
    }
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
    btn.className = "jump";
    const entry = mapPages.get(link.group)?.page;
    const node = entry?.mermaid?.nodes.find((n) => n.id === link.node);
    const fallbackLabel = node ? node.label.split(/<br\s*\/?>/)[0].replace(/<[^>]+>/g, "") : link.node;
    btn.textContent = `Show in map: ${link.label || fallbackLabel} →`;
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
        <button type="button" class="co-zoom" aria-pressed="false" hidden></button>
      </div>
      <ol class="co-legend">
        ${regions
          .map(
            (r, i) => `
          <li data-co="${esc(r.id)}">
            <button type="button" class="co-item" data-co="${esc(r.id)}" aria-pressed="false">
              <span class="co-num" aria-hidden="true">${i + 1}</span>
              <span class="co-text"><span class="co-label">${esc(r.label)}</span>${r.note ? `<span class="co-note">${esc(r.note)}</span>` : ""}${r.code ? `<code class="co-code">${esc(r.code)}</code>` : ""}</span>
            </button>
          </li>`,
          )
          .join("")}
      </ol>
    `;

    regions.forEach((r) => {
      const btn = r.map && jumpButton(r.map);
      if (btn) fig.querySelector(`li[data-co="${CSS.escape(r.id)}"]`)?.append(btn);
    });

    const canvas = fig.querySelector(".co-canvas");
    const mask = fig.querySelector(".co-mask");
    const zoomBtn = fig.querySelector(".co-zoom");

    const maskPath = (r) => {
      const pad = Math.max(4, W * 0.006);
      const x1 = Math.max(0, r.x - pad),
        y1 = Math.max(0, r.y - pad);
      const x2 = Math.min(W, r.x + r.w + pad),
        y2 = Math.min(H, r.y + r.h + pad);
      const k = Math.min(W * 0.01, (x2 - x1) / 2, (y2 - y1) / 2);
      return (
        `M0 0H${W}V${H}H0Z` +
        `M${x1 + k} ${y1}H${x2 - k}A${k} ${k} 0 0 1 ${x2} ${y1 + k}V${y2 - k}A${k} ${k} 0 0 1 ${x2 - k} ${y2}` +
        `H${x1 + k}A${k} ${k} 0 0 1 ${x1} ${y2 - k}V${y1 + k}A${k} ${k} 0 0 1 ${x1 + k} ${y1}Z`
      );
    };

    const zoomFor = (r) => {
      const s = clamp(Math.min(W / (r.w * 1.4), H / (r.h * 1.4)), 1, 2.2);
      const cx = (r.x + r.w / 2) / W,
        cy = (r.y + r.h / 2) / H;
      return {
        s,
        tx: clamp(0.5 - s * cx, 1 - s, 0) * 100,
        ty: clamp(0.5 - s * cy, 1 - s, 0) * 100,
      };
    };

    let hovered = null,
      focused = null,
      chosen = null,
      zoomed = false;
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
  const videoObserver = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.intersectionRatio < 0.4) entry.target.pause();
      }),
    { threshold: [0, 0.4] },
  );

  function dropVideos(root) {
    root.querySelectorAll("video").forEach((v) => {
      v.pause();
      videoObserver.unobserve(v);
    });
  }

  function videoFigure(v) {
    const fig = document.createElement("div");
    fig.className = "vid";
    const chapters = (v.chapters || []).map((c) => ({ time: Number(c.time), label: c.label }));
    const captions = v.captions || [];
    fig.innerHTML = `
      <div class="vid-stage">
        <video playsinline preload="metadata" controls ${v.poster ? `poster="${esc(v.poster)}"` : ""} aria-label="${esc(v.alt || "")}">
          <source src="${esc(v.src)}" type="video/mp4" />
        </video>
      </div>
      ${
        chapters.length || captions.length
          ? `<div class="vid-bar">
              ${
                chapters.length
                  ? `<div class="vid-timeline">
                      <div class="vid-track" aria-hidden="true">
                        ${chapters.map((c) => `<span class="vid-seg" data-start="${c.time}"><span class="vid-seg-fill"></span></span>`).join("")}
                      </div>
                      <div class="vid-chapters" role="group" aria-label="Chapters">
                        ${chapters.map((c) => `<button type="button" class="chapter" data-time="${c.time}"><span class="t">${fmtTime(c.time)}</span><span>${esc(c.label)}</span></button>`).join("")}
                      </div>
                    </div>`
                  : ""
              }
              ${captions.length ? `<button type="button" class="cc-btn" aria-pressed="true">Captions</button>` : ""}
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
      if (Number.isFinite(video.duration)) {
        segs.forEach((s, i) => {
          const start = Number(s.dataset.start);
          fills[i].style.width = `${clamp((t - start) / (segEnd(i) - start), 0, 1) * 100}%`;
        });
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

  // ---- Stepper ----
  const STEPS = globalThis.EXPLAINER_STEPS || [];
  const SCREENS = globalThis.EXPLAINER_SCREENS || {};
  const stepper = document.getElementById("stepper");

  if (stepper && STEPS.length) {
    const stepBody = document.getElementById("stepBody");
    const stepCount = document.getElementById("stepCount");
    const stepDots = document.getElementById("stepDots");
    const stepPrev = document.getElementById("stepPrev");
    const stepNext = document.getElementById("stepNext");
    const modeBtns = stepper.querySelectorAll(".mode-btn");
    let stepIndex = 0;
    let stepMode = "step";

    function resolveShot(shot) {
      return typeof shot === "string" ? SCREENS[shot] : shot;
    }

    function stepParts(step, number) {
      const title = document.createElement("h3");
      title.className = "step-title";
      title.tabIndex = -1;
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
      const parts = [title, caption];
      const mediaList = Array.isArray(step.media)
        ? step.media
        : step.shot
          ? [{ type: "callout", shot: step.shot }]
          : step.video
            ? [{ type: "video", video: step.video }]
            : [];
      for (const m of mediaList) {
        if (mediaList.length > 1 && m.label) {
          const lbl = document.createElement("p");
          lbl.className = "step-media-label";
          lbl.textContent = m.label;
          parts.push(lbl);
        }
        if (m.type === "video" && m.video) parts.push(videoFigure(m.video));
        else if (m.shot) {
          const resolved = resolveShot(m.shot);
          if (resolved) parts.push(calloutFigure(resolved));
        }
      }
      const btn = step.diagramLink && jumpButton(step.diagramLink);
      if (btn) parts.push(btn);
      return parts;
    }

    stepDots.innerHTML = STEPS.map(
      (s, i) => `<button type="button" class="step-dot" data-step="${i}" aria-label="Step ${i + 1}: ${esc(s.title)}"></button>`,
    ).join("");

    function renderStep(i) {
      stepIndex = clamp(i, 0, STEPS.length - 1);
      dropVideos(stepBody);
      stepBody.replaceChildren(...stepParts(STEPS[stepIndex]));
      stepCount.textContent = `Step ${stepIndex + 1} of ${STEPS.length}`;
      stepDots.querySelectorAll(".step-dot").forEach((d, n) => {
        d.classList.toggle("done", n < stepIndex);
        if (n === stepIndex) d.setAttribute("aria-current", "step");
        else d.removeAttribute("aria-current");
      });
      stepPrev.disabled = stepIndex === 0;
      stepNext.disabled = stepIndex === STEPS.length - 1;
    }

    function renderAllSteps() {
      dropVideos(stepBody);
      stepBody.replaceChildren(
        ...STEPS.map((step, i) => {
          const item = document.createElement("article");
          item.className = "step-item";
          item.append(...stepParts(step, String(i + 1).padStart(2, "0")));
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
    stepper.addEventListener("keydown", (e) => {
      if (stepMode !== "step") return;
      if (e.key === "ArrowLeft" && stepIndex > 0) renderStep(stepIndex - 1);
      if (e.key === "ArrowRight" && stepIndex < STEPS.length - 1) renderStep(stepIndex + 1);
    });

    renderStep(0);
  }
})();
