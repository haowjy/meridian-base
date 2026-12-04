# Standalone HTML Walkthrough

Use this mode for a single-topic, offline `file://` walkthrough, explanation, or
briefing combining step sequences, annotated images, inline video clips,
clickable diagrams, state/phase tabs, comparisons, and an evidence gallery.

## Start From the Shell

Copy `assets/walkthrough/index.html` into the deliverable folder (beside
`images/` and `videos/` as needed) and replace its placeholder views, inline
SVGs, `INSPECTORS`, `STEPS`, and `EVIDENCE` data.

Keep the file self-contained: inline CSS, JS, and SVG, plus relative paths to
local images and videos. Do not add CDN scripts, external fonts, or `fetch()`
calls, so the page opens directly over `file://` with networking off.

## Choose the Views

Keep only the views the subject actually needs; delete unused nav items and
sections rather than padding them.

- **Overview (first view):** States what the subject is, what version or date it
  describes, and its main point without a click (`/structured-artifact`), paired
  with a top-down clickable SVG map and sticky inspector.
- **Step Sequence (walkthrough):** An ordered run of steps (`STEPS`), each
  showing either a single annotated image (`type: "callout"`, `shot`), an inline
  video clip (`type: "video"`, `video`), or multiple items in order via
  `media: [{ type: "callout" | "video", shot | video, label? }]`, plus one
  concise line of text (`caption`). Supports Previous/Next buttons, clickable
  progress track, `ArrowLeft`/`ArrowRight` keyboard navigation, a **Step by step
  / All steps** view toggle (for readers who prefer scrolling through every beat
  at once), and an optional `diagramLink` (`"<group>/<node>"` string, or
  `{ target: "<group>/<node>", label }` for a custom button label) that jumps to
  and selects the corresponding box in a diagram.
- **Deep dives (optional):** One view per major part, phase, or arc, each with
  its own clickable SVG + inspector and concise tables or panels.
- **States / Phases (optional):** Tabbed switcher (`role="tablist"`) where each
  lifecycle has a clickable SVG + inspector. Keep edge labels to a few words
  (`resources/diagrams.md`).
- **Comparisons / Decisions (optional):** Side-by-side panels (e.g., Before vs.
  After, Option A vs. Option B) and a Decisions table (`Decision`,
  `Recommendation`, `Alternative / Tradeoff`).
- **Evidence Gallery (optional):** Category filter pills (counts computed from
  `EVIDENCE`), responsive card grid, and a keyboard-accessible lightbox (`Esc`
  closes, pauses any video, and returns focus to the trigger). Each entry sets
  `type: "image"` (with `src`), `"callout"` (with `shot`), or `"video"` (with
  `video`), plus an optional `id` so any button outside the gallery can open it
  via `data-open-evidence="<id>"`; see the example constants in
  `assets/walkthrough/index.html`. Label any drawn mockup clearly so it cannot
  be mistaken for an observed capture (`/structured-artifact`
  `resources/images.md`).

## Media Data Shapes

### Annotated Image (Callout Overlay)

Uses the same `screens` region format as the Markdown Atlas and `scripts/`
(`resources/media.md`), with optional `note` and `arrow`:

```js
{
  image: "images/example.png",
  width: 1280,
  height: 800,
  title: "Screen or photo title",
  regions: [
    {
      id: "part-1",
      label: "Short label",
      x: 120, y: 80, w: 240, h: 48,
      note: "One-line explanation shown in the legend.",
      arrow: [40, 40], // optional [fromX, fromY] leader arrow tail
      color: "#1d4ed8", // optional CSS highlight colour
      map: "ov/entry", // optional "<group>/<node>" jump target (same shape as Markdown Atlas)
      code: "optional/source/path" // optional code reference rendered in the legend
    }
  ]
}
```

The shell gives the image full stage width and renders an aligned
`<svg viewBox="0 0 width height">` overlay with numbered boxes, leader arrows,
and an `evenodd` spotlight cutout mask that dims the rest of the image when a
region is hovered, focused, or selected. Clicking a callout reveals a **Zoom**
button (whenever zooming would enlarge that region) to inspect small controls
up close, and hover/click/keyboard-focus syncs with the compact legend grid
below the image.

### Inline Video

```js
{
  src: "videos/example.mp4",
  poster: "videos/example.poster.jpg",
  vtt: "videos/example.vtt", // optional external WebVTT track
  micro: true, // optional: muted inline loop with no native controls; skips autoplay under reduced motion
  alt: "Short description of what happens in the clip",
  chapters: [
    { time: 0, label: "Start" },
    { time: 4.5, label: "Key transition" }
  ],
  captions: [
    { start: 0, end: 3.5, text: "First thing that happens." },
    { start: 3.5, end: 7.0, text: "Result shown on screen." }
  ]
}
```

Use `micro: true` for short 2–10s silent clips that act like animated
screenshots (they have no native controls, loop muted while visible, skip
autoplay under `prefers-reduced-motion`, and toggle on click). Longer clips with
`chapters` render a scrubbable segmented chapter timeline. Every video pauses
automatically when less than 40% of it is on screen, when switching steps, or
when opening/closing the lightbox. Inline `captions` render as a synced caption
bar below the player so captions work reliably over `file://` without browser
CORS blocks on external `.vtt` files; `vtt` adds an optional `<track>` alongside
it, and the Captions toggle controls both.

## Wire Diagrams and Layout

- **Clickable SVG nodes:** Give each box
  `class="node-g" data-inspector="<group>" data-node="<id>" role="button" tabindex="0" aria-pressed="false"`.
  Add `selected` to one box per diagram (`class="node-g selected"`) so the
  script initializes its inspector on load and no inspector starts blank.
  Inspector entries take `refs` (or `paths` for codebases) for reference links.
- **Hold the layout still:** Keep `min-width: 0` on `.atlas-stage > *` with
  `overflow-x: auto` on `.diagram-card` so wide SVGs scroll inside their card
  with zero page-level horizontal overflow at `375px`.
- **Escape dynamic text:** Pass every string interpolated into `innerHTML`
  through `esc()` so angle brackets and quotes render literally.
- **Visual and copy craft:** Keep the neutral surface palette, hairline borders,
  and light/dark toggle. Follow `/design-craft` for copy (no interface
  narration, no emoji headings).

## Verify Over `file://`

Open the delivered `index.html` directly via `file://` in a browser
(`/structured-artifact` `resources/delivery.md`):

- Check desktop (~1280px) and mobile (`375px`) widths: zero console or page
  errors, zero horizontal page overflow, readable contrast in both light and
  dark themes. Scroll the evidence gallery before checking `img.complete`
  because gallery thumbnails use `loading="lazy"`.
- Exercise every control: top-bar navigation at desktop and mobile (`375px`),
  stepping through the step sequence (buttons, progress track, `ArrowLeft`/`ArrowRight`,
  and the **All steps** scroll toggle), activating callout spotlights and the
  **Zoom** toggle, jumping from a `diagramLink`, playing a video and scrubbing
  chapter markers, clicking and keyboard-selecting diagram nodes, switching tabs,
  filtering the gallery, opening and closing the lightbox (`Esc` returns focus
  and pauses video), and toggling the theme.
