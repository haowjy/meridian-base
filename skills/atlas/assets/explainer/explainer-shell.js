/* Shared app shell runtime: collapsible left sidebar (desktop + mobile drawer),
 * ⌘K / / command palette with keyboard navigation, and global shell shortcuts.
 * Requires explainer-base.js (AtlasBase). Exposes globalThis.AtlasShell. */
(() => {
  function createSidebar({
    appShell,
    toggleBtn,
    backdrop,
    mobileQuery = "(max-width: 900px)",
  } = {}) {
    const mq = window.matchMedia(mobileQuery);
    let desktopCollapsed = false;
    let mobileOpen = false;

    function sync() {
      const isMobile = mq.matches;
      appShell?.classList.toggle("is-rail-collapsed", !isMobile && desktopCollapsed);
      appShell?.classList.toggle("is-rail-open-mobile", isMobile && mobileOpen);
      if (backdrop) backdrop.hidden = !(isMobile && mobileOpen);
      const expanded = isMobile ? mobileOpen : !desktopCollapsed;
      toggleBtn?.setAttribute("aria-expanded", String(expanded));
    }

    function toggle() {
      if (mq.matches) mobileOpen = !mobileOpen;
      else desktopCollapsed = !desktopCollapsed;
      sync();
    }

    function closeMobile() {
      if (!mobileOpen) return;
      mobileOpen = false;
      sync();
    }

    toggleBtn?.addEventListener("click", toggle);
    backdrop?.addEventListener("click", closeMobile);
    mq.addEventListener("change", () => {
      mobileOpen = false;
      sync();
    });
    sync();

    return {
      toggle,
      closeMobile,
      isMobile: () => mq.matches,
      isMobileOpen: () => mq.matches && mobileOpen,
      sync,
    };
  }

  function createPalette({
    trigger,
    kbd,
    backdrop,
    input,
    results,
    emptyMessage = (q) => `No results match "${q}"`,
    getMatches,
    renderItem,
    onSelect,
    limit = 40,
  } = {}) {
    let isOpen = false;
    let matches = [];
    let activeIdx = 0;
    let returnFocus = null;

    if (kbd && !globalThis.AtlasBase.isMac()) {
      kbd.textContent = "Ctrl K";
    }

    function setActive(nextIdx) {
      const items = results?.querySelectorAll(".cmd-item");
      if (!items?.length) return;
      activeIdx = (nextIdx + items.length) % items.length;
      items.forEach((el, i) => {
        const active = i === activeIdx;
        el.setAttribute("aria-selected", String(active));
        if (active) el.scrollIntoView({ block: "nearest" });
      });
    }

    function select(item) {
      close();
      onSelect?.(item);
    }

    function render(query) {
      if (!results) return;
      const trimmed = query.trim();
      const terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
      matches = getMatches ? getMatches(terms, trimmed) : [];
      activeIdx = 0;

      if (!matches.length) {
        const empty = document.createElement("div");
        empty.className = "cmd-empty";
        empty.textContent = emptyMessage(trimmed);
        results.replaceChildren(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      matches.slice(0, limit).forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cmd-item";
        btn.setAttribute("role", "option");
        btn.setAttribute("aria-selected", String(idx === activeIdx));
        btn.dataset.index = String(idx);
        renderItem(btn, item, terms);
        btn.addEventListener("mouseenter", () => setActive(idx));
        btn.addEventListener("click", () => select(item));
        frag.append(btn);
      });
      results.replaceChildren(frag);
    }

    function open() {
      if (isOpen || !backdrop || !input) return;
      isOpen = true;
      returnFocus = document.activeElement;
      backdrop.hidden = false;
      input.value = "";
      render("");
      input.focus();
    }

    function close() {
      if (!isOpen || !backdrop) return;
      isOpen = false;
      backdrop.hidden = true;
      if (returnFocus && typeof returnFocus.focus === "function") {
        returnFocus.focus({ preventScroll: true });
        returnFocus = null;
      }
    }

    trigger?.addEventListener("click", open);
    backdrop?.addEventListener("click", (e) => {
      if (e.target === backdrop) close();
    });
    input?.addEventListener("input", () => render(input.value));
    input?.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive(activeIdx + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive(activeIdx - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = matches[activeIdx];
        if (item) select(item);
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });

    return {
      open,
      close,
      isOpen: () => isOpen,
    };
  }

  function bindShellShortcuts({ sidebar, palette, canCloseMobileRail } = {}) {
    document.addEventListener("keydown", (e) => {
      const inInput = globalThis.AtlasBase.isEditableTarget(e.target);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (palette?.isOpen()) palette.close();
        else palette?.open();
        return;
      }

      if (e.key === "Escape") {
        if (palette?.isOpen()) {
          e.preventDefault();
          palette.close();
          return;
        }
        if (sidebar?.isMobileOpen() && (!canCloseMobileRail || canCloseMobileRail())) {
          e.preventDefault();
          sidebar.closeMobile();
        }
        return;
      }

      if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        palette?.open();
      } else if (e.key === "[" && !palette?.isOpen()) {
        e.preventDefault();
        sidebar?.toggle();
      }
    });
  }

  globalThis.AtlasShell = {
    createSidebar,
    createPalette,
    bindShellShortcuts,
  };
})();
