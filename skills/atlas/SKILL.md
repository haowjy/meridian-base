---
name: atlas
description: "Load when the human wants a walkthrough, an explanation, or a relationship map of anything (a product flow, a process or recipe, a migration, a postmortem, a story world, a place, or a codebase): annotated images with numbered callouts, short inline videos, step sequences, clickable diagrams, or a durable Markdown atlas. Its `resources/diagrams.md` holds diagram craft for any page."
model-invocable: true
user-invocable: true
metadata:
  type: reference
---

# Atlas

Build visual, browsable guides for a human reader across three jobs:

- **Walkthroughs** — how something works or happens, step by step. Lead with an
  ordered sequence of pictures or short clips, each with one line of text saying
  what is happening and why.
- **Explanations** — help a person understand a subject. Start from what the
  reader already knows, show the real thing, then explain the mechanism behind
  it.
- **Relationship maps** — who or what connects to what and how: a system's
  parts, a story's characters, an organisation, a family, or ideas.

## Show More Than You Tell

Every view should let the reader see the thing before reading paragraphs about
it:

- **Annotated images** draw numbered boxes, arrows, and short labels over the
  full picture so the reader's eye lands on the exact part.
- **Short inline videos** show motion, timing, and transitions that a static
  frame cannot. Keep each clip focused on one behavior, with a poster frame and
  optional captions or chapter marks.
- **Step sequences** walk through a flow one frame or clip at a time, with a
  progress indicator, arrow-key navigation, and one line of text per step.
- **Diagrams** show invisible structure — relationships, boundaries, lifecycles,
  and flows — keeping each diagram to roughly ten boxes and a few words per
  label (`resources/diagrams.md`).
- **Stamping:** For a point-in-time walkthrough of something that changes, stamp
  the page with what version, date, or edition it describes so a future reader
  knows whether it is still current.

## Pick the Output Form

- **Standalone HTML Walkthrough / Explainer** (`resources/walkthrough.md` +
  `assets/walkthrough/index.html`): Choose this for a walkthrough, explanation,
  briefing, review, or postmortem the reader browses now — especially when
  combining step sequences, annotated images, inline video, clickable diagrams,
  state/phase tabs, and comparisons. Single offline `file://` HTML file beside
  its media folder.
- **Durable Markdown Atlas** (`resources/markdown-atlas.md` + `assets/atlas/`):
  Choose this when a relationship map lives beside what it describes (a story
  cast, an org map, a living architecture) and people or agents will keep
  editing it over time. Markdown pages with one Mermaid diagram each, served
  and checked by `assets/atlas/`.
- **Making media** (`resources/media.md` + `scripts/`): Load when capturing
  images and regions, rendering numbered callout boxes/arrows, or trimming and
  encoding video clips with posters.
- **Software or codebase subjects** (`resources/codebase.md`): Load only when
  the subject is software — covers code links on callouts, import-checked
  arrows, state machines from source, repository atlas checks, and capturing
  element boxes from a live web page.
- **One diagram on another page:** Open `resources/diagrams.md`.
- **Custom React node graph:** Open `resources/react-flow.md`.
- **Mostly prose or tables without visual walkthroughs or clickable maps:** Use
  `/structured-artifact` directly instead of `/atlas`.
