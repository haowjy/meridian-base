# Software & Codebase Guidance

Load this resource only when the subject of a walkthrough, explanation, or
relationship map is software or a codebase.

## Explaining Code Mechanics (Standalone Walkthrough)

- **Stamp the commit:** Show the branch and short commit SHA (e.g. `main @
  5f63f868bb`) in the walkthrough header so readers know exactly what code the
  explainer describes.
- **Start from what the user sees, then drop to the code:** Put the user-facing
  step sequence (screenshots with callout overlays and short MP4 clips) before
  the internal module diagrams and state machines. Link step frames to the
  internal diagram boxes (`diagramLink`) so a reader can jump from a UI action
  to the component or server handler behind it.
- **Code references on callouts and inspectors:** Populate `code` on `screens`
  manifest regions and `paths` (or `refs`) on diagram inspector nodes with real
  repo-relative paths verified against the current tree.
- **State machines from source:** Draw every state, transition, and failure exit
  that exists in the code (not an idealized version). Put short transition names
  on arrows and conditions/guards in a companion table or inspector
  (`resources/diagrams.md`).

## Capturing Web UI With Exact Element Boxes

Use `scripts/capture-regions.mjs` to snap a screenshot and measure CSS selector
bounding boxes in one step, avoiding hand-estimated coordinates:

```sh
# Capture from a URL
node <skill-dir>/scripts/capture-regions.mjs \
  --url http://localhost:3000/dashboard \
  --viewport 1280x800 \
  --out screens.json \
  --shot dashboard \
  --image images/dashboard.png \
  --title "Dashboard overview" \
  --region "nav=[data-testid=sidebar]:Navigation sidebar" \
  --region "actions=.toolbar-actions:Primary actions"

# Or capture from an already-authenticated agent-browser session
node <skill-dir>/scripts/capture-regions.mjs \
  --session my-app \
  --out screens.json \
  --shot review-bar \
  --image images/review-bar.png \
  --title "Review bar" \
  --region "apply=[data-testid=apply-btn]:Apply button"
```

`--region` splits on the last colon (`id=selector:Label`). For many regions or
preset callout metadata (`note`, `arrow`, `map`, `code`), pass
`--regions-file <spec.json>` containing a JSON array of
`{ id, selector, label, ... }`.

After capture, add `note`, `arrow`, `map`, or `code` fields to the generated
`screens.json` as needed, then verify with
`node <skill-dir>/scripts/annotate-image.mjs --manifest screens.json --check`.

For motion and transitions, record with `agent-browser` (using a mock or fast
local backend so recordings stay crisp and repeatable), then trim and encode
with `scripts/prep-video.mjs` (`resources/media.md`).

## Codebase Checks in the Durable Markdown Atlas

When adopting `assets/atlas/` as `tools/atlas/` in a software repo, these config
keys in `atlas.config.mjs` hold the map to the source tree (full reference in
`assets/atlas/README.md`):

- `arrows: { imports: true }` — requires every solid arrow between code boxes
  (`domain`, `feature`, `module`, `package`) to be backed by a real value import
  from the `from` box's `Paths` to the `to` box's `Paths`. Draw injected ports,
  callbacks, or type-only relations with dotted arrows (`-.->`).
- `coverage` and `services` — fail when a matching source directory or service
  is not covered by any box's `Paths` or `Opens`.
- `dependencies` — checks module and file import rules against the table in
  `dependencies.md`.
- `stateMachines` — ensures every state machine doc matching the configured
  pathspec is indexed and linked from a box.
- `screens` — checks that every `Shot` image, pixel bound, `map` route, and
  `code` path resolves.

To migrate an older project-local copy of the engine, replace it with
`assets/atlas/` unchanged, update scripts, dev-server plugin imports, viewer
URLs, and docs, and put `node tools/atlas/check.mjs <config>` in the
repository's check gate. Note in the repo's `AGENTS.md` that engine fixes land
in `/atlas` first and are copied in unchanged.
