# meridian-base

The agents and skills every Meridian project gets: spawning and delegation, work
tracking, the knowledge layers (`AGENTS.md`, `.context/`, the KB) and the agents that
keep them, plus the model aliases in `mars.toml`. meridian-dev-workflow and
creative-writing-skills depend on it and bundle it into their plugins. Codex and
OpenCode plugin users get its skills but no agents, so an agent a skill names
doesn't resolve for them (meridian-dev-workflow's `AGENTS.md`).

## Atlas code

`skills/atlas` is code as well as prose: lint and format it with
`bunx @biomejs/biome@2.6.9 check --write skills/atlas` (`biome.json`; `vendor/` is generated or
third-party and excluded) and test it with `bun test skills/atlas`. After changing the engine's
`js/`, rebuild the starters' bundle `assets/explainer/atlas-map.js` with
`node skills/atlas/scripts/bundle-map.mjs` (no argument: that path is the default).
When you replace a library in `assets/atlas/vendor/`, update its pinned CDN URL in the `cdn` table
of `scripts/init-explainer.mjs`: `publish-artifact.mjs` hashes the vendored file for the published
page's `integrity`, so a stale URL fails to load there.

## Model Aliases

Define an alias with the bare canonical model ID and no `provider`, and let Mars
resolve the runnable provider through harness discovery. Set `provider` only when two
providers serve the same model ID and Mars picks the wrong one.

```toml
[models.kimi]
harness = "opencode"
model = "kimi-k3"
```

After changing a `[models.*]` entry, run `uv run scripts/models_table.py` to
regenerate the README model table; `--check` fails when it is stale.

## Watching

- **Running spawns (`/work-artifacts`).** On the next lead runs that delegate: scope added while a spawn runs reaches it as a message, not only in the work directory.
- **Reports without `/information-hierarchy`.** On the next long reports
  and HTML pages: the first view still says what the piece is and gives its
  point, and a decision write-up carries the background the human needs to
  decide. If reports get worse in either direction, bring back the line
  that would have prevented it, not the whole skill.
- **What goes to the human (`/explore-and-engage` Asking the Human,
  `/intent-modeling`).** On the next lead runs that list what needs the user
  (watch the Flow product lead once relaunched):
  - the list holds only decisions the project's principles and the user's
    earlier decisions leave open;
  - no question the user already answered comes back, including ones other
    leads raised;
  - a call the principles settle is made and reported among what was done,
    never put as "shall I record it as decided?";
  - nothing already fixed or released is on it, and an action only the user
    can take that blocks nothing is filed as an issue;
  - questions sit under a heading per decision branch, each with background
    and a recommended answer, no internal IDs, and those hanging on an open
    answer wait; facts are looked up, and a conversational question stays
    in chat;
  - an idea the user floats comes back weighed, is acted on when the
    principles settle it, and is relayed to a lead as their idea, not a
    decision.
  Watch for the overcorrection: a lead deciding a product call the
  principles don't settle, or stretching "delete" to cut a feature.
- **A check runs now, the read goes first (`/explore-and-engage`).** On the
  next lead runs: a check the lead can run now starts in that turn, not
  "next"; where the runtime makes it wait for spawns, it sends its read
  before waiting.
- **`/grill` zooms out first.** On the next grilling: it zooms out to what
  the plan is for first, and stops when no decision is open.
- **`/handoff` starts a lead beside the sender.** On the next handoffs: the
  sender keeps to what stays with it and leaves handed-over work to the new
  lead; a lead on separate work starts its own work item before writing; a
  session moving its own work stops once the user starts the new one.
- **The KB records why (`/knowledge-layers` The KB Records Why).** On the
  next kb-lead captures: pages state the behavior with its reason, carry no
  decision IDs or bare rejected-option lists, and options the human floated
  stay in the work directory; kb-lead opens the passages session-miner
  points to rather than working from its notes. On the next run where the
  human asks against a recorded choice: the agent says once what the record
  says, then does what was asked (`/intent-modeling`), without demanding
  evidence first.
- **Leads read for themselves; explorers find (`/zoom-out`,
  `/explore-and-engage`, `explorer`).** On the next runs that orient or
  plan: the agent reads the docs along the path itself, and in a large
  area spawns explorers to find what's related, each in its own area, then
  reads what they point to. Watch for explorers spawned on a small area,
  and for agents that work from an explorer's summary without opening the
  files.
- **The work directory stays current (`/work-artifacts`).** On the next
  long lead runs: the state says where things stand now, finished and
  answered items leave it, and each decision carries its reason. Watch for
  append-only logs.
- **Recorded choices read as tradeoffs (`/knowledge-layers` Every Choice
  Is a Tradeoff).** On the next runs that write `AGENTS.md`, `.context/` or
  KB pages: no "invariant" sections, no must/never rules the human didn't
  say, each choice with its reason and cost; agents that meet a recorded
  choice whose reason no longer holds change it and report, instead of
  asking. Watch for the opposite failure: a choice the human made dropped
  on an agent's own judgment.
- **`/handoff` ends with a launch command.** On the next handoffs, muse's
  included: the agent reads Meridian's handoff launch guidance and prints
  the full command (`-C`, `-a`, `--prompt-file`, `--from`, and `--work` or
  `--task-dir` where they apply), not only the brief's path.
- **session-miner quotes (`session-miner`).** On the next mining: each
  passage comes as the human's verbatim words with a cursor that opens it
  in one step, and the caller still opens the passages it relies on. On a
  run without Meridian: it finds the harness's transcript files and gives
  file and line. On the next run on Pi or with an incomplete search: it
  loads `sessions__meridian` through `meridian skills`, its cursors carry
  no stray `--tools`, and it lists unsearched sessions instead of "not
  found".
- **kb-lead deletes what a change made stale (`resources/capture.md`).** On
  the next captures: it searches for old names too, deletes or rewrites
  pages the code now contradicts, keeps a chosen direction that isn't built
  yet, marked so, reorganizes the pages it touched, and its report leads
  with deletions. One `cold-reader` reads all the new prose.
- **Atlas form choice and catch-up (`skills/atlas/SKILL.md`,
  `skills/atlas/assets/templates/catch-up/index.html`).** On the next `/atlas` runs: the agent picks a form
  that fits what it is showing instead of defaulting to `editorial`. On the
  first catch-up pages: open questions carry a `data-id`, and `data-options`
  where choices apply; the starter's authoring comment is enough to use those
  hooks without other guidance; the agent reads `answers.json` on each update,
  acts on new answers and resolves those items. On the first real use of **Save** in Chrome or Edge: the
  folder prompt, the one-click permission on a later visit, and the file
  landing beside `index.html` (only a stand-in folder has been tested).
