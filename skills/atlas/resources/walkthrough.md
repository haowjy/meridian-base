# Standalone HTML Walkthrough

Use this mode for a single-topic, offline `file://` walkthrough, explanation, or
briefing combining step sequences, annotated images, inline video clips,
clickable diagrams, state/phase tabs, comparisons, and an evidence gallery.

## Author Small Sources, Compile One Offline File

Do **not** copy or hand-edit the 85 KB compiled `assets/walkthrough/index.html`.
Instead, author only your topic's small source files and compile them with
`scripts/build-walkthrough.mjs`, which inlines the shared runtime (`shell.css`,
`shell.js`, `template.html`) into one self-contained offline `file://`
`index.html`:

```sh
# Optional: scaffold a minimal starter (walkthrough.json + views.html)
node <skill-dir>/scripts/build-walkthrough.mjs --init my-explainer/

# Compile into one standalone offline HTML file
node <skill-dir>/scripts/build-walkthrough.mjs --in my-explainer/walkthrough.json --out my-explainer/index.html
```

**What you write (3 small files beside `images/`, `videos/`, and `screens.json`):**

1. **`walkthrough.json`** — metadata, top-bar nav, and interactive data:
   ```json
   {
     "title": "Topic Name — Walkthrough",
     "brand": "Topic Name",
     "stamp": "Edition or date",
     "views": "views.html",
     "extraCss": "extra.css",
     "screens": "screens.json",
     "nav": [
       { "view": "overview", "label": "Overview" },
       { "view": "steps", "label": "Walkthrough", "countKey": "steps" },
       { "view": "evidence", "label": "Captures", "countKey": "evidence" }
     ],
     "inspectors": { "ov": { "entry": { "kicker": "...", "pill": ["accent", "..."], "title": "...", "body": "...", "bullets": ["..."], "refs": ["..."] } } },
     "steps": [ ... ],
     "evidence": [ ... ]
   }
   ```
   - `extraCss` and `screens` are optional.
   - When `screens` points to a `screens.json` manifest (`resources/media.md`),
     any `shot: "<shot-id>"` string in `steps`, `step.media`, or `evidence` is
     resolved and validated automatically at build time (never copy-paste
     `screens.json` into JS!).
2. **`views.html`** — only the `<section id="view-<id>" class="view">...</section>`
   fragments (your overview lead, inline clickable SVGs, comparison tables,
   stepper container `#stepper`, gallery container `#galleryGrid`). See
   `assets/walkthrough/example/views.html` for the exact container IDs.
3. **`extra.css`** (optional) — small topic-specific styles, without touching
   the shared runtime CSS.

Keep the output self-contained: no CDN scripts, external fonts, or `fetch()`
calls, so `index.html` opens directly over `file://` with networking off.

## Choose the Views

Keep only the views the subject actually needs; omit unused nav entries and
sections rather than padding them.

- **Overview (first view):** States what the subject is, what version or date it
  describes, and its main point without a click (`/structured-artifact`), paired
  with a top-down clickable SVG map and sticky inspector.
- **Step Sequence (`view-steps`):** Driven by `steps` in `walkthrough.json`.
  Each step shows either a single annotated image (`type: "callout"`, `shot`),
  an inline video clip (`type: "video"`, `video`), or multiple items in order
  via `media: [{ type: "callout" | "video", shot | video, label? }]`, plus one
  concise line of text (`caption`). Supports Previous/Next, progress track,
  `ArrowLeft`/`ArrowRight`, a **Step by step | All steps** scroll toggle, and
  optional `diagramLink` (`"<group>/<node>"` string or
  `{ target: "<group>/<node>", label }`).
- **Deep dives / States & Phases (optional):** Clickable SVG + sticky inspector,
  or tabbed switcher (`role="tablist"`). Keep edge labels to a few words
  (`resources/diagrams.md`).
- **Comparisons / Decisions (optional):** Side-by-side panels and a Decisions
  table (`Decision`, `Recommendation`, `Alternative / Tradeoff`).
- **Evidence Gallery (`view-evidence`, optional):** Driven by `evidence` in
  `walkthrough.json`. Category filter pills (counts computed automatically),
  responsive grid, and keyboard-accessible lightbox (`Esc` closes, pauses video,
  returns focus). Each entry sets `type: "image"` (`src`), `"callout"` (`shot`),
  or `"video"` (`video`), plus optional `id` for `data-open-evidence="<id>"`
  triggers outside the gallery. Label drawn mockups clearly
  (`/structured-artifact` `resources/images.md`).

## Media Behavior in the Runtime

- **Annotated images (`shot`):** Uses the `screens.json` region format
  (`resources/media.md`). The runtime gives the image full stage width, draws
  numbered boxes/arrows and an `evenodd` spotlight cutout mask when a region is
  hovered/focused/selected, reveals a **Zoom** button after click whenever
  zooming enlarges the target, and renders a 2-column legend grid below.
- **Inline video (`video`):**
  ```json
  {
    "src": "videos/example.mp4",
    "poster": "videos/example.poster.jpg",
    "micro": true,
    "alt": "Short description of what happens in the clip",
    "chapters": [{ "time": 0, "label": "Start" }, { "time": 4.5, "label": "Next" }],
    "captions": [{ "start": 0, "end": 3.5, "text": "First thing that happens." }]
  }
  ```
  - Use `micro: true` for short 2–10s silent clips that act like animated
    screenshots (no native controls, muted inline loop while visible, skips
    autoplay under `prefers-reduced-motion`, click toggles play/pause).
  - Longer clips with `chapters` render a scrubbable segmented timeline.
  - Every video pauses automatically below 40% visibility, on step/view change,
    and on lightbox open/close. Inline `captions` render in a live bar below
    the player (offline-safe over `file://`); optional `vtt` adds a `<track>`.

## Wire Diagrams and Layout

- **Clickable SVG nodes:** Give each box
  `class="node-g" data-inspector="<group>" data-node="<id>" role="button" tabindex="0" aria-pressed="false"`.
  Add `selected` to one box per diagram (`class="node-g selected"`) so no
  inspector starts blank. Inspector entries accept `refs` (or `paths`).
- **Hold the layout still:** Keep `min-width: 0` on `.atlas-stage > *` with
  `overflow-x: auto` on `.diagram-card` so wide SVGs scroll inside their card
  with zero page-level horizontal overflow at `375px`.
- **Visual and copy craft:** Keep the neutral palette, hairline borders, and
  light/dark toggle. Follow `/design-craft` for copy (no interface narration,
  no emoji headings).

## Verify Over `file://`

Open the compiled `index.html` directly via `file://` in a browser
(`/structured-artifact` `resources/delivery.md`):

- Check desktop (~1280px) and mobile (`375px`) widths: zero console or page
  errors, zero horizontal overflow, readable contrast in light and dark themes.
  Scroll the gallery before checking `img.complete` (`loading="lazy"`).
- Exercise every control: top-bar nav, stepping (buttons, progress track,
  `ArrowLeft`/`ArrowRight`, **All steps** toggle), callout spotlights and
  **Zoom**, `diagramLink` jumps, video playback/scrubbing, diagram nodes, tabs,
  gallery filters, lightbox (`Esc` returns focus), and theme toggle.
