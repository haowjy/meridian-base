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

- **Walkthroughs** — how something works or happens, step by step: ordered
  frames or short clips, each with one line of text saying what happens and why.
- **Explanations** — start from what the reader already knows, show the real
  thing, then explain why it works that way.
- **Relationship maps** — who or what connects to what and how: a system's
  parts, a story's characters, an organisation, a family, or ideas.

## Show More Than You Tell

Let the reader see the thing before reading paragraphs about it:

- **Annotated images:** numbered boxes, arrows, spotlight cutouts, and zoom on
  the full picture.
- **Short inline videos:** motion and transitions a still cannot show, sized to
  the clip with a poster and optional captions or chapters.
- **Step sequences:** one frame or clip at a time, keyboard-navigable, with a
  scroll-all toggle for scanning.
- **Diagrams:** invisible structure — roughly ten boxes, a few words per label
  (`resources/diagrams.md`).
- **Stamping:** mark point-in-time walkthroughs with the version, date, or
  edition they describe.

## Pick the Output Form

- **Standalone HTML Walkthrough / Explainer** (`resources/walkthrough.md`):
  Point-in-time offline `file://` HTML compiled from small source files via
  `scripts/build-walkthrough.mjs` (never hand-edit the 85 KB output shell).
- **Durable Markdown Atlas** (`resources/markdown-atlas.md` + `assets/atlas/`):
  Markdown pages with one Mermaid diagram each, living beside what they
  describe when people or agents will keep editing them over time.
- **Making media** (`resources/media.md` + `scripts/`): `screens.json` region
  manifests, image callout baking (`annotate-image.mjs`), and video prep
  (`prep-video.mjs`).
- **Software or codebase subjects** (`resources/codebase.md`): Load only for
  software — commit stamps, code links, import-checked arrows, state machines
  from source, repo atlas checks, and browser capture (`capture-regions.mjs`).
- **One diagram on another page:** `resources/diagrams.md`.
- **Custom React node graph:** `resources/react-flow.md`.
- **Mostly prose or tables without visual walkthroughs or clickable maps:**
  `/structured-artifact`.
