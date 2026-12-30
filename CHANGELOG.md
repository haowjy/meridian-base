# Changelog

Be brief. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versioning: [SemVer](https://semver.org/). Versions before 0.0.13 in git history only.

## [Unreleased]

## [0.36.1] - 2026-12-30

### Changed

- `work-artifacts` and `knowledge-layers` now keep throwaway files (probe runtimes, temporary clones, logs, dumps, builds) in the runtime scratch or temp folder instead of the work directory, and name concrete durable homes for findings, reusable scripts, research, and costly data. ([#52](https://github.com/haowjy/meridian-base/pull/52))
- `sweeper` now checks the work's scratch folders when work finishes or a PR is ready to save anything worth keeping, and fans out parallel `explorer` and `session-miner` helpers on multi-session, large-scratch, or large-tree sweeps while reading small finished changes directly. ([#52](https://github.com/haowjy/meridian-base/pull/52))

## [0.36.0] - 2026-12-30

### Added

- research-note and `sources/` filing in `/kb-capture` and `/knowledge-layers` (even for open choices), settled-flag clearing, and safe work-dir cleanup of superseded scratch and media without deleting source code, build dirs, or worktrees. ([#49](https://github.com/haowjy/meridian-base/pull/49))

### Changed

- renamed `kb-lead` to `sweeper` (`agents/sweeper.md`, `/sweeper`, hidden `sweeper-skill`) to match its scope around the primary output (KB, research trees, colocated docs, and work dirs), keeping `mode: primary` and calm wrap-up timing. ([#49](https://github.com/haowjy/meridian-base/pull/49))

## [0.35.31] - 2026-12-30

### Changed

- `kb-lead` now runs in `mode: primary` (avoiding Meridian CLI's forced 5-minute Claude cache TTL override on subagents) and `/kb-lead` can brief an interactive `kb-lead` via `/handoff` when requested while keeping background spawn as the default. ([#48](https://github.com/haowjy/meridian-base/pull/48))
- `/llm-writing` now appears in user `/` menus while staying `model-invocable: false`. ([#48](https://github.com/haowjy/meridian-base/pull/48))

## [0.35.30] - 2026-12-29

### Changed

- hide 18 internal and worker skills from `/` menus (`user-invocable: false`) and declare Mars 0.56.14 skill cascades (`skills:` / `subagents:`) across agents and skills. ([#46](https://github.com/haowjy/meridian-base/pull/46))
- launchers (`/cold-reader`, `/kb-lead`, `/session-miner`, `/web-researcher`) now load their hidden worker skills directly on skills-only hosts instead of asking users to type hidden commands. ([#46](https://github.com/haowjy/meridian-base/pull/46))

### Fixed

- the Markdown atlas instructions say that adding the engine to a project needs pnpm 11 or later. With pnpm 10, it installs once and then breaks on a clean install. ([#45](https://github.com/haowjy/meridian-base/pull/45))

## [0.35.29] - 2026-12-28

### Changed

- projects install the Markdown atlas engine as a pinned package from a release tag, instead of copying its folder in. It adds the commands `atlas-md-check`, `atlas-md-serve` and `atlas-md-layout`. ([#44](https://github.com/haowjy/meridian-base/pull/44))

### Fixed

- `check.mjs` passed without checking anything when it was run through a linked folder, as an installed package is. ([#44](https://github.com/haowjy/meridian-base/pull/44))

### Removed

- the atlas check no longer compares a project's copy of the engine with the installed skill. ([#44](https://github.com/haowjy/meridian-base/pull/44))

## [0.35.28] - 2026-12-28

### Fixed

- the atlas viewer says so when only its map stylesheet fails to load. It used to show a broken map when the browser had that file cached. ([#43](https://github.com/haowjy/meridian-base/pull/43))

### Removed

- the `/atlas` skill's own tests are no longer part of what gets installed. They stay in this repository. ([#43](https://github.com/haowjy/meridian-base/pull/43))

## [0.35.27] - 2026-12-28

### Changed

- `/atlas` loads its viewer's libraries from a CDN instead of shipping them, so the skill is 664 KB instead of 2.6 MB. The viewer now needs a network connection. ([#42](https://github.com/haowjy/meridian-base/pull/42))
- the atlas layout command, and the check when only some of a page's boxes have saved positions, download ELK (the layout library) once per machine and keep it in `~/.cache/atlas`. ([#42](https://github.com/haowjy/meridian-base/pull/42))

## [0.35.26] - 2026-12-28

- `/kb-capture`: scope source-verification to brief claims that contradict existing docs or look unclear, instead of re-verifying every clean claim in the brief.

## [0.35.25] - 2026-12-28

- Extract `explorer`, `session-miner`, `kb-lead`, and `cold-reader` worker methods into `model-invocable: false` skills (`explorer-skill`, `session-miner-skill`, `kb-lead-skill`, `cold-reader-skill`) so those agents stay thin wrappers and sessions not using subagents can load the methods directly.
- Add optional user-facing launcher skills (`kb-lead`, `cold-reader`, `session-miner`, `web-researcher`, `model-invocable: false`, `mode-shift`) for slash-command dispatch.

## [0.35.24] - 2026-12-28

- `/intent-modeling`: separate the human's binding decisions (goals, taste, tradeoffs) from their factual claims and premises (leads to verify against code, the running system, or primary sources before acting or publishing, pushing back plainly with evidence when they clash).

## [0.35.23] - 2026-12-28

- `/kb-capture` and `kb_metrics.py`: report crowded flat directories (`--flat-threshold`), heavy hubs/indexes (`--hub-links`, unique in-tree links), and heaviest retrieval path-word chains; treat flatness and hub size as retrieval diagnostics alongside hop depth, run `kb_metrics.py` on incremental adds to growing folders/indexes, and strip work-dir/spawn jargon from ordinary KB prose while keeping recurring-mistakes provenance.
- `/handoff`: separate confirmed human decisions from floated ideas or unproven assumptions, and include coordinator-hub routing rules when applicable.

## [0.35.22] - 2026-12-28

- `websearch` and `webfetch`: suggest the `treg` CLI (`:free` daily tier where supported) for TikTok, Instagram, YouTube, and Facebook search, profiles, comments, and transcripts.

## [0.35.21] - 2026-12-28

- `kb-lead`: move `knowledge-layers` from `skills.load` to `skills.available` (cutting eager skill text by ~39% while keeping `qi-maintenance` eager for its capture-time gap test).
- Add and reorder budget-model fallbacks (`haiku`, `hy4-flash`, `luna`, `glm-flash`) across `kb-lead`, `cold-reader`, `explorer`, `session-miner`, `subagent`, and `web-researcher`, keeping each agent's existing default model.

## [0.35.20] - 2026-12-28

- `cold-reader` sets `standing-context: false`, so meridian-cli and Meridian Flow don't give it the project's standing orders or the goal of the work it is checking.

## [0.35.19] - 2026-12-27

- Atlas: Mermaid pie charts use the page's colors, and their percentages can be read. 0.35.18 wrote them in white on Mermaid's own pale slices. Mermaid now loads from jsDelivr, whose copy accepts the slice colors.

## [0.35.18] - 2026-12-27

- Atlas: every color it draws follows its CSS variables, so a page that sets them restyles graph arrows, labels and dot grid, the minimap, charts, Mermaid diagrams and mindmaps too. New variables: `--edge`, `--edge-label`, `--canvas-dot`, and `--series-1` to `--series-8` for chart colors. Charts and mindmaps now use the Atlas palette instead of their libraries' own, and mindmap text is readable in dark mode.
- Atlas: the details panel no longer shows a node's kind when it only names a color (`slate`, `amber`…); any other kind word still shows as a label.
- `/atlas`: labels on a graph's arrows no longer cover each other or a node. A label that would slides along its own arrow to the nearest clear spot where there is one, also after a drag or a collapsed group; labels that were already clear stay where they were. Labels are drawn above every arrow, so no line runs through the words.
- Atlas: a collapsed group and its arrows no longer flicker while you drag another node.
- Atlas: a host page can set the theme and hear the reader's choice. It sets `<html data-atlas-theme>` to `light` or `dark`, before the Atlas loads or later, and gets an `atlas-theme` event when the reader presses the Atlas's button, which now also matches the page after Back and Forward. See `runtime/atlas/README.md`.

## [0.35.17] - 2026-12-27

- `kb-lead`, `/kb-capture`: make agent retrieval the explicit optimization target (balancing page size in words against keeping hot topics within two hops without bloating auto-loaded `AGENTS.md`, and flattening pure-routing index layers) and add `skills/kb-capture/scripts/kb_metrics.py` to measure file word counts, hop depth, intermediate routing hubs, unreachable pages, and fewest-hop vs. lightest-word paths (with `--topic` and `--exclude`).

## [0.35.16] - 2026-12-27

- `wsearch` falls back to TinyFish when SearXNG is down or finds nothing, so it also works on a machine without SearXNG. It uses `TINYFISH_API_KEY` or the key `tinyfish auth set` saved.
- `WSEARCH_ORDER` and `WFETCH_ORDER` set which backends `wsearch` and `wfetch` try, and in what order.

## [0.35.15] - 2026-12-26

- Drop boilerplate `notebook: deny` from `cold-reader`, `explorer`, `kb-lead`, and `session-miner`.

## [0.35.14] - 2026-12-26

- `/research-web`: new `resources/society.md` for how people live and what they argue about, by country, age and class. It names the kinds of place to look, with a few example sites, and how to find more.
- `/research-web` `resources/trends.md`: name the specific joke, phrase or story, one culture at a time. Adds the sites that track memes and the Japanese web-novel rankings.

## [0.35.13] - 2026-12-26

- `wfetch` tries a plain request first and opens the browser only when the page is blocked, nearly empty or short enough to be a JavaScript app's shell. Royal Road and Webnovel pages take 1-3 seconds instead of 14-18. `--strategy browser` forces rendering.
- `wfetch` returns whole lists and indexes (Webnovel chapter lists, Royal Road rankings, Hacker News, GitHub issues), where it used to keep a cookie notice or a stray link.
- `wfetch` returns plain text and JSON as they are, and no longer accepts a security page from Jina, or a block or login page, as the content.
- `wfetch` no longer works around blocks on Reddit and X, whose terms forbid it.
- `/research-web`: Reddit questions go to an OpenAI model's built-in search, which opens whole threads; X questions go to Grok. The unofficial Reddit archives are gone.
- `/research-web`: new `resources/trends.md` for what people are into now: open trend feeds, what the closed platforms allow, and how to write down the moment.
- `wfetch` tries TinyFish last where a key is set. That sends it the page's URL, and on a paid plan each call is billed.
- `wfetch` finds Playwright's browser when a sandbox makes it move its cache.

## [0.35.12] - 2026-12-25

- `/websearch`, `/webfetch` and `/research-web`: use the built-in web search and page fetch first. `wsearch` and `wfetch` are for when those are missing, blocked or thin, and `wfetch` also for a page's exact text. Researchers no longer run `wsearch` just to save search results.
- `/webfetch`: the TinyFish page now says search and fetch are free on the Hobby plan up to an allowance.

## [0.35.11] - 2026-12-25

- `/correct`: diagnoses across instruction-file failure modes (never loaded, wrong/stale, contradictory, weak wording/bloat/misplaced inline reference, missing rule), local/user config and prompts, code, and installed packages; stays report-only when asked only why; checks self-patches written during the failing session; adds `resources/installed-prompts.md` for tracing bundled items to their true source repo, choosing the lightest local customization (including Mars `append_instructions`), and drafting an upstream issue.
- `/intent-modeling`: when the goal is ambiguous or the human has corrected the same reading more than once, acts only within cheap-to-undo local work and names held outward actions (releases, publishing, messages that redirect other leads) until they reply.
- `/qi-layer`: notes that Antigravity and Codex do not auto-load nested `AGENTS.md` files below their start directory, asks links to say when and why to open the target, and states that prose rules get skipped rather than followed almost always.

## [0.35.10] - 2026-12-25

- The model aliases moved to [meridian-base-models](https://github.com/haowjy/meridian-base-models), which installs with this package. Same names, same models. A new alias now reaches you with `meridian mars upgrade`, without a release of this package.

## [0.35.9] - 2026-12-23

- feat(knowledge-layers): record where people are now, not what they said

## [0.35.8] - 2026-12-23

- `/llm-writing`: conversational bleed has its own section, with a test for the kind that reads smoothly: what question does this sentence answer, and would this reader ask it?
- `cold-reader` makes a second pass with that test. Looking only for places a reader gets lost misses it.
- `/llm-writing`: use American English spelling by default.
- Removed that kind of sentence from nine skills. The `/atlas` examples no longer come from one story or from Atlas's own releases.

## [0.35.7] - 2026-12-23

- `/swarm`: no limit on how many agents or waves it uses, and it no longer asks about size before a megaswarm. It now lists its exit conditions (done, decided, dry, blocked, stuck), checks them after every wave, and names the one that ended it in the report.

## [0.35.6] - 2026-12-23

- `web-researcher`: removed `kimi` from its models.

## [0.35.5] - 2026-12-23

- `/brainstorm`: removed the opening `Load /intent-modeling` line so open brainstorming and headless brainstorming workers aren't pulled into weighing/deciding floated sparks.
- `/intent-modeling`: scoped class-of-mistake sweeps to recurring/systemic mistakes (leaving local, one-off edits scoped to the named spot) and scoped weighing floated ideas to outside open brainstorming, keeping the skill universal across dev, writing, and prompt work.

## [0.35.4] - 2026-12-23

- Added `/brainstorm` mode-shift skill (human-first raw sparks, divergence operators past defaults, assumed-certainty reality premortem with scrap-over-patch, and two-stage selection) pairing with `/grill`.

## [0.35.3] - 2026-12-22

- `session-miner`: restored `agent: deny` (paired with `mars-agents` `0.51.1`, which narrows Meridian Flow's `agent` capability to `spawn` and `thread_message` only).

## [0.35.2] - 2026-12-22

- `session-miner`: removed `agent: deny`, which Mars projects to `thread_ls` and `thread_history` on Meridian Flow (breaking session mining in Flow Spaces; Meridian CLI still denies `Agent` via platform rules).

## [0.35.1] - 2026-12-22

- `skills/atlas/assets/atlas/check.mjs`: treat `--map-*` custom properties written via `setProperty` (such as `--map-fit-height` in `js/map.js`) as engine-owned so downstream `check:atlas` does not demand a theme token role for them.

## [0.35.0] - 2026-12-22

- Set `model-invocable: false` across all 18 remaining skills so only Agents that list a skill (or users invoking `/skill`) load it, and raised `requires-mars = ">=0.51.0"` so listed skills stay loadable in harness folders and plugins.
- `web-researcher`: added `webfetch` and `websearch` under `skills.available` so they stay loadable when `/research-web` names them.
- `/atlas`: added a Fast Path so cheap models write a working `.html` page in one go instead of exploring skill internals (#33), switched Meridian Flow guidance to rely on Flow's automatic `page:` save check (moving local `atlas-check.mjs` and HTTP serving into `resources/local-cli.md`), documented Flow image/link support, and clarified `::: cards cols=2|3|4`.
- `session-miner`: denied unused built-ins (`web`, `agent`, `task`, `notebook`, `workflow`, `cron`, `notifications`, `worktree`, `remote_trigger`, `schedule_wakeup`) so spawns stay read-only and lean.

## [0.34.3] - 2026-12-22

- `web-researcher` runs on `deepseek` first, then `helium`.

## [0.34.2] - 2026-12-22

- `web-researcher`: `deepseek` is back on its list, between `grok` and `sonnet`.

## [0.34.1] - 2026-12-22

- `web-researcher` tries `helium`, `terra` (medium effort), `grok`, `sonnet`, then `kimi`. `deepseek` and `haiku` are off its list.

## [0.34.0] - 2026-12-22

- `web-researcher` lives here now, moved from meridian-dev-workflow, and also replaces meridian-prompter's `web-prompt-researcher`. It runs on `helium` first, and `luna` is off its list: it often answered from search snippets without opening a page. Meridian 0.41 and 0.42 run their own built-in `web-researcher` and `explorer` instead of this package's, so update Meridian too.
- `/research-web`: new `resources/model-behavior.md` for questions about how a model or prompting technique behaves, and the resources are a list to pick from before the first search. Researchers save the raw text of the pages and searches they rely on, and quote from it.
- `explorer` opens its report with the files and folders that bear on the question.

## [0.33.2] - 2026-12-21

- `mars.toml`: updated `opus` description for Opus 5.6 visual/spatial strength and refreshed `opus`/`sonnet` profile effort comments for 5.6 (keeping `default_effort = "high"` on both).

## [0.33.1] - 2026-12-21

- `/atlas`: `Opens:` controls on cards, graph nodes and the inspector are real `<a href>` links, so a host that frames the page (a sandboxed `srcdoc` iframe) can catch the click; history writes that an opaque-origin frame refuses no longer crash the page (hash routing still works in tabs and on `file://`); a refused clipboard write no longer shows "Copied". The authoring boilerplate pins this version.

## [0.33.0] - 2026-12-21

- New `/swarm` mode-shift skill (`model-invocable: true`) with domain and scale resources (`research`, `megaswarm`, `competing`, `code`).
- `/research-web`: fall back to the work directory before the working directory when neither the brief nor project instructions name an output path.

## [0.32.1] - 2026-12-21

- `/atlas`: Mermaid blocks now accept optional `[id] ["Title"] [height=N]` (and `{#id}`) on fenced ```` ```mermaid ```` / `~~~mermaid` headers, fall back to Mermaid YAML frontmatter `title:` for the outline, validate non-empty bodies, use Atlas-native light/dark `theme: "base"` styling with `useMaxWidth: false` and scoped SVG `<defs>` IDs, and render in a pan/zoom viewport with drag-to-pan, cursor-centered wheel/pinch zoom, double-click Fit/100% toggle, and `−` / `100%` / `+` / `Fit` frame controls.

## [0.32.0] - 2026-12-21

- Removed `kb-maintainer`; `kb-lead` now sweeps and restructures documentation trees directly. Update any `mars.toml` or config naming `kb-maintainer` to `kb-lead`.
- `/knowledge-layers`: dropped the structural-role deletion caveat left over from `kb-maintainer`.

## [0.31.0] - 2026-12-20

- New `/first-principles` mode-shift skill: sweeps primary sources, history, and outside references to separate verified facts from inherited constraints and copied analogies, exposes the solution-free goal and ground-up minimum, and works through the load-bearing issues with the user before designing or committing.

## [0.30.0] - 2026-12-20

- Model aliases: replace `hydrogen` with `helium` (Gemini Helium, `default_effort = "high"`); `hydrogen` is removed, so update any `mars.toml` or `~/.mars/config.toml` that names `hydrogen` to `helium`. Remove speed/cost warnings from `opus`, `grok`, and `kimi` descriptions so leads don't override configured defaults (`fable` keeps its warning since no profile defaults to it).
- `cold-reader`, `explorer`, `kb-maintainer`, `session-miner`, `subagent`: replace `hydrogen` with `helium`.

## [0.29.1] - 2026-12-20

- `/atlas`: added "Upgrading or Improving an Existing Page" steps to `SKILL.md` (converting legacy copied-asset explainers, bumping the pinned `@v...` runtime tag, deduplicating entities into `{#id .kind}`, and splitting oversized graphs/pages into subpages) and updated the pinned CDN boilerplate tag to `v0.29.1`.

## [0.29.0] - 2026-12-20

- `/atlas`: rebuilt as a single CDN ESM runtime (`runtime/atlas/atlas.js` + modular `styles/{tokens,layout,graph,blocks}.css`, powered by React Flow v12, Dagre, and lazy-loaded ECharts, Markmap, and Mermaid) with flat-coordinate `<ViewportPortal>` auto-expanding/shrinking groups, typed interactive node cards, scroll-to-zoom image lightbox, and fail-closed `skills/atlas/scripts/atlas-check.mjs` validator sharing `skills/atlas/scripts/parser.js`. Added `::: timeline`, `::: cards`, and `::: stats` directives, `resources/blocks.md`, and deleted the 7 legacy HTML templates, `assets/explainer/`, `init-explainer.mjs`, `publish-artifact.mjs`, `bundle-map.mjs`, `annotate-image.mjs`, `prep-video.mjs`, and `catch-up-artifact.md`.
- `/atlas` IDs, references, and multi-page support: define an item once (`{#id .kind}` on a card heading, timeline milestone, or shot region) and reuse it from any graph edge or `group <id> "Label" : a b c` line, a timeline `- @id` row, or a `[text](#id)` link; `- Opens/File/Link:` mean the same in cards, graph details, and timelines; frontmatter `focus:`, `source:`, and `parent:` (hub back-crumb validated on disk). `parseAtlas()` returns page-wide `items`, `edges`, `views`/`viewsById`, `outline`, and `links`, and `atlas-check.mjs` fails on duplicate IDs and unresolved references with closest-ID suggestions. Fixed heading-ID drift on headings containing `&` or `'`.
- `/atlas` unified shell: one shell replaces the `Read | Map` switch. Every visual block has a `⤢` Focus button; the left panel is the page outline when reading and a views switcher plus Figma-style layers tree when focused; the right panel inspects any selected item (body, facts, clickable `file=` link via `source:` or copy pill, relations, views it appears in, and `⤢` to open any item as its own full-page view at `#page/item`) or relation. Clicking a card (3-line preview + direct `Open ↘` button), milestone, shot hotspot, node, or edge selects it; a selected edge dims everything but its two ends. A focused `::: cards` block toggles Grid | Canvas, drawing page relations between its cards. Hardened URL schemes (`safeHref`), Mermaid `securityLevel: "strict"`, and mobile drawers.

## [0.28.3] - 2026-12-16

- `/research-web`, `/websearch`, `/webfetch` and their resources cut by about half: what a strong model does unprompted is gone. `wfetch` no longer prints urllib3's SOCKS warning on every run.

## [0.28.2] - 2026-12-16

- `/research-web` names the `websearch` and `webfetch` skills without a slash, so packages that ship `research-web` without them (creative-writing-skills) pass their reference check.

## [0.28.1] - 2026-12-16

- `/research-web`: moved here from meridian-dev-workflow so every package's researchers share it, and now model-invocable. Adds reading-depth labels (`snippet`, `abstract`, `full`, `blocked`), a stop rule, backing off a host that rate-limits, and following what a site publishes for agents (`llms.txt`, Markdown pages, API, `robots.txt`). New advice resources: `literature-review.md` (scholarly catalogs, citation walks, full text before a claim, API keys) and `social.md` (forum and social platform APIs, weighing and citing posts).
- `/research-web`: new advice resources `software.md` (version skew, versioned docs, `llms.txt`, changelogs, package registries) and `archives.md` (digitized newspapers, books and records: each archive's API, limits and terms, and how to weigh a primary source); judge an unfamiliar source by searching its author and outlet; cite where a claim started, not the page that repeated it; write findings to a file (where the brief says, else where the agent's instructions keep research notes, else the task's working directory) and report its path. New `deep-research.md` for deep or exhaustive requests: several unlike angles, following the sources a page cites, staying on a thread while it pays off, and a running list of open threads in the work directory.
- New `/websearch` and `/webfetch`: shell search and fetch for harnesses without built-in web tools, or when those are blocked. Each installer sets up the helper command, reports which backends answer, and has an optional flag for each one (a local SearXNG or FlareSolverr container, Playwright's Chromium, Exa, Brave and Jina keys); `resources/setup.md` in each skill lists every backend with what it adds and costs. `wfetch` never tries its stealth method on arXiv, PubMed Central or Europe PMC, whose terms forbid it.

- `/explore-and-engage`: evidence now includes the world outside the project, and a design for a problem other tools face too looks at how they handle it. What an agent remembers about outside tools, models, papers or how others build something is a lead to check: it searches or reads the source before a recommendation, design or decision rests on it. A read shared while evidence comes in marks what is still unchecked.

- Model notes no longer give effort advice (sonnet, hydrogen, neon): agent profiles set effort, and the advice invited spawners to override it. It stays as a comment above each alias for profile authors.

## [0.28.0] - 2026-12-16

- Removed the `muse-contributor` model alias; its free endpoint is going away.
- `/zoom-out`: the description no longer says "step back", so it doesn't compete with meridian-dev-workflow's `/step-back-review`; `/zoom-out` is for getting your bearings in an area.
- Model notes (`mars.toml`, README table): each model's `description` now says only what the model is like (opus careful with strong design judgment, neon fast and literal, astra persistent toward a checkable result, sol brute strength on hard technical work), with no task list, quirks or advice on handling it; which model fits a job goes in that agent's per-model `when` notes. Removed every model's `prompting` guide. The `prompting` field still works in a user's or project's config.

## [0.27.5] - 2026-12-16

- `session-miner`: names no tool. It mines the history and returns, for each passage, the command (or transcript file and line) that opens it; how to read sessions comes from whatever session skill the harness lists, so the agent no longer goes stale when `session log` flags change.

## [0.27.4] - 2026-12-16

- `/kb-capture`: each fact goes on one page and the others link to it. A blind audit of five real captures found the same finding and numbers copied across up to four pages, with contradictions between the copies.

## [0.27.3] - 2026-12-16

- `/knowledge-layers` `resources/recurring-mistakes.md`: no longer points to `/correct`, so packages that bundle it without `/correct` have no dangling reference.

## [0.27.2] - 2026-12-16

- Recurring-mistakes log: a fix prefers a check that runs every time (a script, a reviewer's checklist line, a template field, a permission, or a test, lint or hook in code) over a rule an agent has to remember.
- Dropped "settled" as a gate for what reaches the KB (`kb-lead`, `/kb-capture`, `/knowledge-layers` and `resources/code.md`, `/work-artifacts`, `/qi-maintenance`, `/llm-writing` `resources/cold-read.md`): the KB records what holds now (current choices, reasons, and what finished work established) and updates or deletes pages when choices change; what is still being tried stays in the work directory.
- Removed overly prescriptive workflow rules, caps, and redundant permission grants in `cold-reader`, `explorer`, `kb-lead`, `/correct`, `/llm-writing`, `/llm-writing` `resources/cold-read.md`, and `/work-artifacts` (item-by-item check order, fixed 1-2-3 doc-reading sequence, blanket ban/soft directive on delegating in `kb-lead`, forbidding bundled code fixes in `/correct`, mandatory scratch files for messages, single-spawn / one-line-per-rejection caps in cold reads, and redundant tidying permission in `/work-artifacts`).
- `/kb-capture`, `/knowledge-layers`: set `kb-capture` to `model-invocable: false` and pointed `knowledge-layers` Ingest at spawning `kb-lead` (or `/kb-capture` where no `kb-lead` agent is available).
- `/shared-dao`: removed the force-load of `/qi-layer`.
- `explorer`: reads project instruction files and colocated docs generically, marks direct reads vs. inferences (with what each rests on), and lists what it searched for and didn't find.
- `/kb-capture`, `/work-artifacts`, `kb-lead`: replaced `knowledge-layers/resources/capture.md` with `/kb-capture` (loaded by `kb-lead`), with a cold read of added or rewritten pages before it counts as done; moved work-item tidying into `/work-artifacts`. `kb-lead` is now a short general prompt: the main agent's secretary for secondary docs, keeping them organized, including deleting what no longer matters and plain writing (`/llm-writing`); it fixes the work and the docs beside it when sure and reports to its caller when not. Domain rules live in resources (`/knowledge-layers` `resources/code.md`; fiction's in `/story-memory`).
- `/knowledge-layers`, `/qi-maintenance`, `/qi-layer`, `kb-maintainer`: follow each project's own layout and conventions (including existing `CLAUDE.md`, KB decision registers, and harness-agnostic KB discovery); moved the `.context/TODO` / `FUTURE` pattern to `knowledge-layers/resources/deferred-work.md`.
- Recurring-mistakes log (`/knowledge-layers` `resources/recurring-mistakes.md`, `/kb-capture`, `/correct`): per-KB log of recurring problems across separate work (with session IDs), written generally from the start; once a mistake keeps recurring, kb-lead offers a fix (area docs, project instructions, or a local skill) with the models it was seen on, to recheck when models change; `/kb-capture` mines sessions for what existing records leave out.

## [0.27.1] - 2026-12-16

- `kb-lead`: given a work item, it now mines the item's session history and related sessions with `session-miner` and organizes the item's artifacts, following the project's own layout first: it updates what changed, deletes or archives what is stale, and writes for a reader who was in none of the sessions. It still moves only what settled into the KB.

## [0.27.0] - 2026-12-15

- Model aliases: `argon` and `argon-contributor` removed; `deepseekpro` commented out; new `glm-flash` (GLM 5.3 Flash), the cheapest open-weight worker, and `glm` pinned to GLM 5.3 (it matched nothing runnable before): the open-weight pick for fiction, since fiction writers report the newer GLM 5.4 writes worse prose.
- `session-miner`: `glm-flash` (GLM 5.3 Flash, the new cheapest open-weight alias) as its last automatic backup, so its list covers Claude, GPT, Google and an open-weight model; `deepseek` stays on request only (too slow here).

## [0.26.4] - 2026-12-11

- `/work-artifacts`: running agents don't reread work-directory files; message them any change they need, such as added scope.

## [0.26.3] - 2026-12-10

### Removed
- `composer` model alias from `mars.toml` (Cursor is retired in Mars).

## [0.26.2] - 2026-12-10

### Added
- `hy4-flash` model alias in `mars.toml` for fast, cheap low-context prose and cold reads.

### Changed
- `cold-reader`: defaults to `hy4-flash`, with `terra` as its first backup.

## [0.26.1] - 2026-12-09

### Changed
- `/atlas` catch-up: removed `resources/catch-up.md` and `resources/catch-up-patterns.md` so the starter template stays the example with fewer layout prescriptions; folded the script and answer-saving mechanics into `assets/templates/catch-up/index.html`'s authoring comment, and reframed the starter's activity section as what the agent did.

## [0.26.0] - 2026-12-09

### Added
- `/atlas`: a **catch-up** form, a living page the agent keeps current so the user can catch up and answer questions without being interrupted. `resources/catch-up.md` covers the starter's mechanics (`data-id`, `data-options`, `data-group`, `data-done`, `data-updated`, inline `.fold` toggles, full-width `.request` entries with an optional side-by-side `.before`/`.now` pair, copyable inline code, and `answers.json`); optional section, table, and `history.html` chapter suggestions live separately in `resources/catch-up-patterns.md` so the agent adapts or drops them to fit the work. The user answers on the page with option buttons and a note; Chrome and Edge save to `answers.json` beside `index.html` after one folder prompt (the whole file each time, merged and swapped in once written), other browsers download it. A question counts as answered once its answer is saved there or the agent resolves it; an option picked or a note typed before that leaves it open in every count. Resolved items (`data-done`) and items saved as answered on an earlier visit fold into one collapsed **Answered (N)** `<details>` section after the open items (answering mid-visit leaves the card in place until the next load); a group select sits on the heading row above the first item only when several groups each have open items and remembers its choice; the top bar keeps its open count at zero, so nothing beside it moves; find-in-page still reaches folded and group-filtered questions. Starter: `init-explainer.mjs --template catch-up`. The "On this page" outline sits on the left and shows only on pages with 6+ top-level sections and no `.timeline` (shorter pages and `history.html` center the reading column with no empty side columns); embedded maps start with the details side panel closed and open it when a box is clicked; tinted "new since you last looked" blocks outside `.item` carry a small "New" label.
- `/atlas` catch-up page as a private claude.ai artifact the user answers from a phone: published, it saves each answer to the artifact's database (`answers/<data-id>`, the same fields as an `answers.json` entry) on its own and loads them back, with no folder prompt or download; as a local file it saves to `answers.json` as before. Withdrawing an answer saves it empty (no option, empty note) instead of letting the saved answer come back. `scripts/publish-artifact.mjs` writes each HTML file to publish (`index.html`, `history.html`), loading React, ReactDOM, xyflow, ELK and marked from pinned jsdelivr builds checked by hash, and prints the files to publish. Guide: `resources/catch-up-artifact.md` (setting the page's title and `claude:search` description, first publish, the database rules, republishing only the changed files to the slug kept in `artifact.json` with the version from the last publish or `get_artifact`, reading answers). The catch-up starter carries a `claude:search` meta after its title.
- `/atlas` catch-up page: snapshots unsent drafts (note text and picked option, keyed by `data-id`), open folds (including the answered section), the active group filter, and theme through `window.claude.hot`, so an in-progress note survives a claude.ai artifact republish; items resolved or removed in the new version are ignored.

### Changed
- `/atlas` doc starter: the "On this page" outline sits on the left of the text, as in the catch-up starter. multidoc keeps it on the right, since its left column lists the documents.
- `/atlas`: SKILL.md lists every form (the six HTML starters, catch-up, the Markdown atlas), each with what it suits, so the agent picks from what it needs to show; the starter list moved there from `resources/walkthrough.md`.
- `/atlas` maps on a phone (below 720px): the opening view fits the whole map instead of cropping it at reading size, and the details panel starts folded behind the map's details button (opens below the map when a box is tapped) in the catch-up, doc, editorial, multidoc, tabbed, scrolly and canvas starters. At every width the embedded map's frame in the catch-up, doc, editorial, multidoc and tabbed starters takes the height the map needs at the zoom its width allows (up to its old height, and half the screen on a phone), so a short map leaves no tall empty frame; rotating a phone or resizing the window across that width fits it again. Full screen still shows it at reading size. Refresh a copy with `init-explainer.mjs --refresh-assets`.

### Fixed
- `/atlas` maps: picking a box with no notes section of its own threw and left the panel unchanged; it now shows the box's name, kind and arrows.
- `/atlas` doc and multidoc starters: the "On this page" outline scrolled away under the top bar instead of staying in view. Refresh a copy with `init-explainer.mjs --refresh-assets`.
- `/atlas` explainer maps: a line the map format rejects (an arrow without a quoted label, say) printed `parse notes: [Object, Object]`; the console now names each one with its line in the map.

## [0.25.12] - 2026-12-08

### Changed
- Core text no longer assumes a git repo or a code project, so it holds for research, writing or other work in a folder without git. `explorer`, `/work-artifacts`, `/qi-layer`, `/correct`, `/knowledge-layers` (and its capture steps) and the project-knowledge bootstrap say "task directory", "project" and "files" where they said "source checkout", "repo" and "code"; the bootstrap's AGENTS.md checklist asks how the work runs and is checked, with run/test/lint/build as the code-project case. Text about code projects (`/knowledge-layers` `resources/code.md`, the git context and workspace bootstraps) is unchanged.

## [0.25.11] - 2026-12-06

### Changed
- `/atlas` engine: the import reader remembers which paths are files, so `check.mjs` stops repeating the same `stat` calls for every extension it tries. On a 12,593-import map the check went from 3.6 s to 0.75 s.

## [0.25.10] - 2026-12-06

### Changed
- `/atlas` engine tests run with `node --test` instead of `bun test`. They use only `node:test` and `node:assert`, and the engine has no dependencies, so they need no install and no package manager.

## [0.25.9] - 2026-12-06

### Changed
- `session-miner` tries sonnet first when terra can't run. deepseek no longer runs as an automatic backup; in a live test it took 12 minutes on a task sonnet finished in 38 seconds. It still runs with `-m deepseek`.
- `session-miner`: names `meridian skills sessions__meridian` as the guidance to read first; quotes only what the human typed, never summaries or briefs, with the agent's question beside a short reply; cursors are `meridian session log` commands that run as written, without `--tools` unless the quote is tool output; an incomplete search's sessions are listed as unsearched, never "not found". Its description says it is read-only and writes no files.

## [0.25.8] - 2026-12-05

### Changed
- Model notes from use, written to act on: `description` says when to pick a model, `prompting` how to brief it and why, `note` an effort setting. `opus` (brief: mark decisions settled, name what needs no confirmation and unwanted guardrails), `neon` (exact instructions, fixes, cleanup, UI, user-facing writing; brief: report what it didn't verify, review its work; `default_effort = "high"`; drop stale "never launches it"), `sol` (brute-strength long work; brief: checkable finish line, binding rules, verify claims), `astra` (proof or persistence; brief: scope tightly), `fable` (rare step-back only), `deepseek` and `luna` (bounded tasks; briefing reasons), `argon` (inline-text rule moved to prompting), `glm`, `terra` cleanups. Effort notes on `sonnet`, `hydrogen`.
- `/atlas` docs: `SKILL.md` says both outputs are copies and how to keep each current after the skill updates; the walkthrough's refresh section speaks to an explainer's author, not the skill's maintainer.

## [0.25.7] - 2026-12-05

### Fixed
- `/atlas`: in the `multidoc` starter, a wide map re-sizes when the sidebar collapses or opens, instead of keeping its old width and spilling under the sidebar. Between 720px and 900px its details panel sits beside the map again, instead of a cut-off panel over a half-empty map.

## [0.25.6] - 2026-12-05

### Changed
- `/atlas`: move shared starter code out of the six templates into classic modules under `assets/explainer/` (`explainer-base`, `explainer-docs`, `explainer-shell`, `explainer-media`), copied on demand by `init-explainer.mjs` when a starter's `index.html` references them. Every starter now remembers its light/dark theme choice; callouts support hover, focus, click, and map-jump legend buttons across `editorial`, `tabbed`, and `scrolly`; the chaptered video player is keyboard-accessible (`role="slider"`, arrow-key seeking, `micro` loop) in both `editorial` and `tabbed`; `canvas` Read mode shares prose/table/code-copy enhancements with `doc` and `multidoc`.
- `/atlas`: the map, details-panel, and `⌘K` palette styles live once in the engine's `styles/map.css`, which the viewer and every starter load (starters copy it as `assets/atlas-map.css`); the starters drop their own copies, so dotted arrows, broken frame outlines, layout errors and `- View:` labels now render in `doc` and `multidoc` too. The viewer and starters also share one `⌘K` palette (`palette.js`) and clipboard helper (`dom.js`) through `atlas-map.js`; starter-only map code (`atlas-map.js`, `mountMaps`) moves from the engine to `assets/explainer/`.
- `/atlas` engine: split the map panel, full screen, search and viewer chrome from the canvas and router. Page checks and dependency rules now run through an importable checker; the command-line output and exit codes are unchanged.

### Fixed
- `/atlas`: `tabbed`'s Walkthrough and Evidence tabs render again (their markup and script used different element ids). Arrow keys a control inside a step handles, such as seeking a video or switching tabs, no longer also change the step. `editorial`'s optional walkthrough steps work when their sample is uncommented.

## [0.25.5] - 2026-12-05

### Changed
- `/atlas`: in the `doc` and `multidoc` starters, an embedded map spans up to 1280px across the page instead of the 700px text column, and stands taller, so it can be read beside its details panel. `data-width="text"` keeps a map in the column.

## [0.25.4] - 2026-12-05

### Fixed
- `/atlas`: inline code in a table cell no longer breaks mid-word and squeezes its column; it wraps at spaces, and a table too wide for the page scrolls.

## [0.25.3] - 2026-12-05

### Changed
- `/atlas`: scaffold offline HTML explainers with `init-explainer.mjs` and six editable starters (`editorial`, `tabbed`, `canvas`, `scrolly`, `doc`, `multidoc`). The shared React Flow map engine replaces the standalone Markdown compiler and SVG renderer.
- `/atlas`: the viewer gets a collapsible level tree, breadcrumb top bar, `⌘K` search across levels, a `Read | Map` toggle, full screen and icon map controls.
- `/atlas`: tests run with `bun test`; the engine and starters follow Biome (`biome.json`, the same formatting and rules as meridian-flow). `routes.test.mjs` checks a project atlas only when `ATLAS_CONFIG` names one.

- `/atlas` engine: boxes without saved positions are laid out by ELK (layered, honoring the flowchart direction and frames; long thin pages wrap into rows). "Save layout" in the viewer writes positions into the page; `layout.mjs` prints or writes them for agents; `check.mjs` reports overlapping boxes and unroutable arrows. The details-panel button moves into the map toolbar so it works in full screen.
- `/atlas`: docs pass. The engine README shows a box section and what each item holds; the engine's `AGENTS.md` and `.context/` no longer repeat each other.

### Fixed
- `/atlas` engine: a page too big to fit at a readable zoom opens at its start (the first box of the numbered path near the edge), not with that box in the middle of the screen.
- `/atlas` starters: map labels showed a literal `&amp;`.
- `/atlas` engine: a token block the config lists as `@theme static` (Tailwind v4 static tokens) is served as `:root`, so the viewer gets its colors; before, it was served under its own selector, which browsers ignore.
- `/atlas`: American spelling throughout (`color`, `center`, `neighbor`, `labeled`), so the engine can be copied unchanged into an en-US project.

## [0.25.2] - 2026-12-04

### Changed
- `/atlas`: trim redundant report-style first-view/expansion rules from `SKILL.md` and redundant static-delivery boilerplate from `resources/walkthrough.md`.

## [0.25.1] - 2026-12-04

### Changed
- `/atlas` engine (`assets/atlas/AGENTS.md`, `assets/atlas/.context/CONTEXT.md`): add `Start here` links and relative file links matching downstream context checks.

## [0.25.0] - 2026-12-04

### Added
- `/atlas` walkthrough shell: click-and-drag panning on zoomed `.map-viewport` diagrams with `grab`/`grabbing` cursors and post-drag click suppression.

### Changed
- `/atlas`: fold `/structured-artifact`'s first-view/caveat rules, image honesty rules, and offline `file://` verification checklist into `/atlas` (`SKILL.md`, `resources/walkthrough.md`, `resources/media.md`, `resources/react-flow.md`).

### Removed
- `/structured-artifact` skill: superseded by `/atlas`'s Markdown-first HTML compiler and runtime.

## [0.24.1] - 2026-12-04

### Changed
- `/atlas` walkthrough shell: replace the "Dark theme" text button in the top bar with a compact 32×32 sun/moon icon toggle to save horizontal header space.

## [0.24.0] - 2026-12-04

### Added
- `/atlas` Markdown-first walkthrough authoring (`scripts/walkthrough-md.mjs`): author one GitHub-readable `walkthrough.md` (frontmatter, Markdown prose/tables/inline images, optional `:::view`, `:::cards`/`:::compare`, `:::map` with inline Mermaid or Markdown Atlas `page` + `hidden` drill-down child maps, `:::tabs`, `:::steps`, `:::gallery`, and `evidence:<id>` triggers) and compile to a single offline `file://` `index.html` via `build-walkthrough.mjs`. `--init` now scaffolds a single-page `walkthrough.md` starter by default (`--init --json` keeps JSON scaffolding).

### Changed
- `/atlas` prompt & docs polish (from strict `/prompt-review` and open-source skill research): add negative triggers in `SKILL.md`, instruct agents never to read runtime CSS/JS, show the exact Atlas Mermaid syntax in `resources/walkthrough.md`, move web capture (`capture-regions.mjs`) to `resources/media.md`, and update `resources/codebase.md` to Markdown directive names.

## [0.23.0] - 2026-12-04

### Added
- `/atlas` standalone walkthroughs (`scripts/build-walkthrough.mjs`, `assets/walkthrough/`): omit the top-bar tab strip automatically for single-view or un-tabbed scrolling pages, and compile inline Mermaid flowcharts or Markdown Atlas `.md` pages (`maps` + `<!-- MAP:<id> -->`) using `assets/atlas/js/`'s layout and collision-free orthogonal router into offline interactive maps with auto-generated inspectors, recursive `- Opens:` stacked-card drill-down, breadcrumbs, and zoom/fit controls.

## [0.22.1] - 2026-12-04

### Fixed
- `/atlas` engine (`assets/atlas/serve.mjs`): report a clear message naming the busy port and suggesting another port on `EADDRINUSE` instead of an unhandled Node error stack trace.

## [0.22.0] - 2026-12-04

### Added
- `/atlas`: split the standalone walkthrough runtime (`assets/walkthrough/shell.css`, `shell.js`, `template.html`, `example/`) and add `scripts/build-walkthrough.mjs` to compile small author sources (`walkthrough.json` + `views.html` + optional `extra.css` + `screens.json`) into a single offline `file://` `index.html`. `--init` scaffolds a ~50-line starter, and string `shot` IDs resolve and validate straight from `screens.json`.

### Changed
- `/atlas`: tighten `SKILL.md` and `resources/walkthrough.md` around the compiler workflow and remove the duplicate region schema from `walkthrough.md`.

## [0.21.0] - 2026-12-04

### Changed
- `/atlas` walkthrough shell: a slim sticky top bar replaces the side rail and mobile menu, giving media full stage width. Annotated images use an SVG `evenodd` spotlight cutout mask and optional zoom-to-callout. Video frames fit the clip's natural aspect ratio (no black pillarboxes), chapters form a scrubbable segmented timeline, and `micro: true` clips loop muted while on screen. Steps support both Step-by-step and All-steps scroll modes.

## [0.20.0] - 2026-12-04

### Changed
- `/atlas`: reframe around walkthroughs, explanations, and relationship maps of any subject from a human reader's point of view, with progressive disclosure for software/codebase specifics (`resources/codebase.md`) and durable Markdown Atlas guidance in `resources/markdown-atlas.md`.

### Added
- `/atlas` walkthrough shell (`assets/walkthrough/index.html`): live SVG callout overlays over full images (sharing the `screens` manifest format and `"<group>/<node>"` `map` links), inline video with posters, chapter marks, and offline-safe captions over `file://`, and a keyboard-navigable step sequence (`STEPS`, including multi-media `step.media`).
- `/atlas` media scripts (`skills/atlas/scripts/`): `capture-regions.mjs` to capture screenshots with pixel-accurate element boxes, `annotate-image.mjs` to validate `screens` manifests and render numbered SVG or baked PNG callouts, and `prep-video.mjs` to trim and encode browser-ready H.264 MP4 clips with posters (`resources/media.md`).

## [0.19.1] - 2026-12-03

- feat(atlas): add generic Standalone Walkthrough mode and tighten mode routing
- kb-lead

## [0.19.0] - 2026-12-01

### Changed
- Agent profiles use one `models:` list per agent (default first, backups, then `no-fallback` entries for on-request choices) instead of `model:` and `model-policies:`. Needs Mars 0.42.0 and Meridian 0.30.0 (`requires-mars`, `requires-meridian`).
- If your config sets `model = "x"` for an agent, the package's default is no longer kept as a backup after `x`; write `models = ["x", "..."]` to keep it.
- `neon` alias: a real description and a `note` (default effort high; avoid low).
- `/handoff`: a lead is spawned only when nobody will steer it, or started in a terminal only when the user's instructions tell you to open one for it, and how; never through the harness's agent tool.

## [0.18.5] - 2026-11-22

### Changed
- `explorer`, `cold-reader`: fall back to `hydrogen` before `haiku`, so agy can run them.

## [0.18.4] - 2026-11-22

### Changed
- `/llm-writing`: Write for the Reader opens by naming the reader and what they have and lack, covers replies in chat (the person who asked didn't see your work), and revises as that reader. `cold-reader` briefs say what each reader already knows.
- `session-miner`, `subagent`, `kb-maintainer`: fall back to `hydrogen` before `sonnet` when their own models can't run, as on agy.

### Added
- If your config sets `model = "x"` for an agent, the package's default is no longer kept as a backup after `x`; write `models = ["x", "..."]` to keep it.
- `neon` alias: Gemini 4 Neon, which agy serves.

## [0.18.3] - 2026-11-21

### Changed
- `glm` matches the newest `glm-*` model on any provider instead of pinning opencode-go's `glm-5.2`, with a description of where it's strong.
- README model table: one row per alias with its description, matching the one-line descriptions; the score columns they no longer carry are gone, and `hydrogen` is listed.
- `/atlas`: link `resources/react-flow.md` from `SKILL.md` (fixing orphan resource after the 0.18.0 move) and trim description under 300 chars.
- `/atlas`: drop the note about where engine changes go; the engine's own `README.md` and `AGENTS.md`, copied into the project, already say it.
- `/llm-writing`: the description leads with reports, docs and prompts instead of commit messages and PR bodies.
- `/qi-layer`, `/knowledge-layers`, `kb-maintainer`: wording that assumed a codebase now covers any project's files ("reading the files", "pages and code", "restructure").
- `explorer`: drop the pointer to a project guidance graph, which only Meridian has and announces itself.

## [0.18.2] - 2026-11-20

### Added
- `/atlas` engine: a labelled Mermaid `subgraph` draws as a frame around its boxes; a page can carry box positions (`%% at <box id> <x> <y>`, copied from the viewer's Legend after dragging); a page can say which view it is (`- View: <kind>`); a config can list `documents`, opened from a Docs menu in the top bar; a wireframe opens full size; the details panel resizes and hides.

### Changed
- `/atlas` engine: arrows are routed around boxes, frame titles and each other, with every label on its own arrow, and `node --test` in the engine directory asserts it on the example atlas, the project's atlas and generated diagrams. A box that opens a page is drawn as a stacked card. Opening a page shows the whole level clear of the controls; the breadcrumb floats over the map. Light and dark is one icon.
- `/atlas` `resources/diagrams.md`: keep connection labels short and put the sentence in a table under the diagram.

## [0.18.1] - 2026-11-19

### Changed
- Agents are named in backticks without `@` (`explorer`, not `@explorer`): in Claude Code a bare `@path` in a skill or AGENTS.md loads that file.

## [0.18.0] - 2026-11-18

### Added
- `/atlas`: maps you click down through, of anything with parts and relationships (a codebase, a design, a story's cast): Markdown pages with one Mermaid diagram each, how to draw them, and the engine projects copy in (`assets/atlas/`, the viewer and check from meridian-flow and voluma). The engine uses a neutral palette when a project names no design tokens, and its check fails when a project's copy differs from an installed skill's.

### Changed
- `/structured-artifact`: its diagram and React Flow guides move to `/atlas`, which it points to for diagrams.

## [0.17.0] - 2026-11-18

### Removed
- `/information-hierarchy`. Its ranking formula shaped every long report without fixing what went wrong in them, and the method it was missing for screens now lives in meridian-dev-workflow's `/information-architecture`. Agents and `/llm-writing` no longer load it.

### Changed
- `/structured-artifact`: states what the first view of a page shows and what goes behind expansion, in place of loading `/information-hierarchy`. `resources/images-and-mockups.md` is now `resources/images.md`, cut to the lines a model would otherwise miss.

## [0.16.7] - 2026-11-16

### Removed
- `/intent-modeling`: the sentence on departing from a record, which repeated `/knowledge-layers`.

## [0.16.6] - 2026-11-16

### Changed
- What goes to the human is one test everywhere: a decision the project's principles and the human's earlier decisions leave open. `/explore-and-engage`: a recommendation resting on a principle or an earlier decision is reported as done, not put to the human to confirm; a floated idea settles nothing by itself. `/intent-modeling`: a floated idea the principles settle is the agent's call (the "without word on trust, ask" default is gone). `/knowledge-layers`: "a choice the human made" replaces "a choice only the human could make".

## [0.16.5] - 2026-11-16

### Changed
- `/explore-and-engage` Asking the Human: a question the human already answered is not listed again, including one another agent raised; a choice the project's principles or the human's stated preferences settle is the agent's to make, record and report.

## [0.16.4] - 2026-11-16

### Changed
- Model alias descriptions are one short line each, saying what the model is for.

## [0.16.3] - 2026-11-16

### Added
- `[models.hydrogen]`: Gemini 4 Hydrogen, a fast, cheap worker for agentic coding and tool loops (matches `*gemini*hydrogen*`, with `argon`'s excludes).

## [0.16.2] - 2026-11-16

### Changed
- `/explore-and-engage`: where the runtime has a lead wait for spawns before replying, it sends its read first, then waits.

## [0.16.1] - 2026-11-16

### Changed
- `/explore-and-engage`: bring the human only what is still open and waits on them (check it still holds; do what your role and the project let you do; an action of theirs that blocks nothing goes to the issue tracker); a check you can run now starts this turn. `/handoff`: unreviewed or unproven work goes in the brief as the new lead's first work.

## [0.16.0] - 2026-11-16

### Removed
- `/goal-writing` (its checklist is `/handoff`'s brief) and `/reflect`: nothing loaded or named them.

### Changed
- kb-lead runs a sweep when asked: `/knowledge-layers` KB Operations "Sweep" (was "Lint") reads each page against the project and deletes or corrects what no longer holds.
- Requires Mars 0.30 and Meridian 0.21. The `pkill -f` and `killall` denies are stated once in `[package.tools]` instead of in each of 5 agent profiles.
- `/knowledge-layers`: the three places are worded for any project, not only code (`AGENTS.md` and `.context/` sit beside what they describe, chapters included). Invariants are gone; a choice only the human could make changes when they say so. Every recorded choice, the human's included, is a tradeoff with its reason and cost, changed when the reason stops holding; written as behavior and reason, not as a rule, and without new rules for what a careful agent protects unprompted. Instructions about how agents work stay instructions. `/intent-modeling`: a record of a choice only the human could make goes back to them with the evidence instead of an invariant gate.
- `/explore-and-engage` Asking the Human: questions to the human are grouped under the decision branch each settles, each with the background to answer it cold (what it decides, what raised it, options and costs, a recommendation), named as the human would, not by internal IDs. `/grill` loads it for how to ask and keeps the zoom-out and tree walk.
- `/work-artifacts`: no `DIVERGENCE/` log; when the plan shifts, the plan is updated and the change recorded as a decision with its reason (`/review-alignment` checks against the plan as it stands, capture reads the decisions). Keep the state you own current, each decision with its reason, the alternatives it beat and whether it is settled, and delete what the work moved past instead of logging it. `/knowledge-layers` describes the work directory as the work item's state, and deleting from one needs no copy.
- `/intent-modeling`: the human's idea is passed to other agents as their idea until they confirm it as a decision.
- `/intent-modeling`: an idea the human floats is a proposal to weigh (gains, costs, what it simplifies, state it adds) and recommend on, brought to them with that weighing; acting on it before they reply follows how far they've said to trust the agent's judgment.
- `/handoff` ends with the command that starts the new lead, built from the runtime's guidance on launching a session (Meridian's `handoff__meridian`), not only the brief's path; agents that followed it literally stopped at the path.
- `/intent-modeling`: an ambiguous goal gets the likeliest reading, stated, and a question, instead of a stop to ask. `/shared-workspace` cut to its rules. `/shared-dao`, `/qi-layer`, `/zoom-out` and `/explore-and-engage` lose lines that changed nothing. `/knowledge-layers` drops a pointer to a `/qi-layer` section that doesn't exist.
- session-miner quotes the human's sentences that bear on the question, with a cursor that opens it (the session tool's open command, or transcript file and line), instead of a one-line note; without runtime guidance it reads the harness's transcript files.

## [0.15.1] - 2026-11-11

### Changed
- `/correct`: the cause decides where the fix goes; finds every copy of the cause; code causes are fixed strongest first (one supported way, types, a lint proven on a past mistake); a prompt in the repository you work in is edited at its source.

## [0.15.0] - 2026-11-11

### Changed
- `/correct`: starts from the correction the human gave, fixes the project's docs first (correcting or deleting the line that misled the agent), then the code's shape; a cause in an installed prompt becomes a note for the package's owners instead of an edit. Checks and permissions only for a repeated destructive mistake. A single occurrence may be a bad run.

### Removed
- The KB corrections register: `/knowledge-layers` `resources/corrections/`, recording corrections during capture, and kb-lead's report of repeated classes.

## [0.14.13] - 2026-11-10

### Changed
- `/knowledge-layers`: an invariant is a rule users rely on, which the human can change as its own step; invariants sit in the root `AGENTS.md` beside who the users are, with a linked `.context/` page saying how each is kept and checked. A rule that protects no one you can name is its area's contract.
- `/qi-layer`: `AGENTS.md` holds what an agent can't work out from the code (users, check commands, misleading code, choices the code doesn't show, repeated mistakes); overviews and occasional procedures go elsewhere, and rules with no exceptions become hooks, deny rules or CI checks. The root tells Codex agents to read an area's `AGENTS.md` before changing it.

## [0.14.12] - 2026-11-10

### Changed
- `/qi-layer`: instructions go in `AGENTS.md`, with no `CLAUDE.md`; Claude reads `AGENTS.md` only when no `CLAUDE.md` sits in the directory or above it.

## [0.14.11] - 2026-11-10

### Changed
- All profiles with tool rules deny `pkill -f` and `killall`: a name or pattern match also kills other agents' sessions. Stop a process by its PID.
- `/llm-writing`: one short section on writing for the reader and revising before it reaches them.
- `/intent-modeling`: shorter.
- `/knowledge-layers`: three places for knowledge: beside the code (`AGENTS.md`, `.context/`), the KB, and the work directory; colocate first. A KB page says what the project does, or what the human chose it should do, why, and what would change it. Only what the human chose or finished work established goes in the KB; options they float stay in the work directory. Topic pages, no decision IDs; a rejected option is kept only with the fact that ruled it out. Superseded content is deleted; version control is the archive.
- `kb-lead`: owns the KB's content and structure. Capture checks each page the change touched against current code and docs, deletes or rewrites what it made stale, then writes; a chosen direction not built yet stays, marked so. It merges, splits, renames and moves pages it touches; `@kb-maintainer` is for a pass over a whole tree. Its report leads with what it deleted.
- `kb-lead` loads `/knowledge-layers`, `/qi-maintenance`, `/llm-writing`; `kb-maintainer` loads `/knowledge-layers`, `/qi-layer`, `/md-validation`, `/shared-workspace`; the rest are available.
- `session-miner`: returns where sessions discuss a question: each passage's location, a one-line note, and the command that opens it. The caller reads the passages and judges what was chosen; capture and `/zoom-out` work this way.
- `/explore-and-engage`, `explorer`: find the earlier work that bears on a decision and read it yourself; in an area too large to search, an `@explorer` finds what's related first.
- `/intent-modeling`: when the human asks for something a recorded choice argues against, the agent says once what the record says and why, then does what they ask.
- `/qi-layer`: `AGENTS.md` holds only what matters most, since it loads automatically. A `CLAUDE.md` beside one starts with `@AGENTS.md`. Same in the `project-knowledge` bootstrap.
- `/goal-writing`: one list of the parts of a goal that change what the agent does, plus guardrails for "improve X" goals.
- `/information-hierarchy`, `/correct`: describe what the writer or contributor can see and why it ranks or copies as it does, and design from that.

- `/zoom-out`: step back to the bigger picture; read the docs yourself; in a large area, explorers find what's related first. `explorer`: each one gets its own area, apart from what the caller reads.
- `/handoff` leaves `/pre-dev` to the receiving lead. `session-miner` README entry matches what it returns.
- `/grill`: zoom out to what the plan is for, then walk its decision tree one cluster of questions at a time, each with a recommended answer.
- One `@cold-reader` reads all the pages a capture or change wrote.

### Removed
- `/grill-with-docs`, `/grill-with-evidence`: `/grill` covers both.

## [0.14.10] - 2026-11-09

### Changed
- `/handoff`: starts a new interactive lead beside the session, which usually keeps working; also covers moving your own work to a fresh session. The brief says what the new lead owns and what stays with the sender. Dropped the relay framing (transition brief, compacting the conversation).
- `kb-lead` description, `/knowledge-layers` `resources/capture.md`: callers pass what settled and the files that show it, not the human's decisions quoted with their hedges. Quoted chat lines got written into KB pages as rulings.
- `/knowledge-layers` corrections register: an occurrence cites the session and date and states in one line what the human corrected, instead of a short quote. A single message pulled out of its conversation misleads.

## [0.14.9] - 2026-11-08

### Changed
- `/knowledge-layers`: the KB records what the human chose or the finished work established; an idea they floated, a question, or options left unpicked stays in the work directory. Dropped the rule that a changed decision adds a record and keeps the old one (also in `resources/bootstrap.md`): the page is rewritten and git keeps history. Long-running KB cleanups found superseded records kept live under that rule.
- `/qi-maintenance`: a recorded divergence keeps the plan's intent unless a later choice replaced the plan. `/knowledge-layers` `resources/code.md`, `/zoom-out`: "settled intent" wording replaced to match.

## [0.14.8] - 2026-11-07

### Changed
- `cold-reader` and `kb-maintainer` allow the shell outright (`bash: allow`) instead of listing scoped commands. Meridian 0.21 reads scoped allows as grants that restrict nothing, so the list no longer limited them.

## [0.14.7] - 2026-11-07

### Changed
- Requires Meridian 0.20.0 or newer.

## [0.14.6] - 2026-11-06

### Changed
- `/work-artifacts`: goal shifts, update goal. Dropped "work beyond that goal gets its own item": agents read it as leave found fixes undone.

## [0.14.5] - 2026-11-06

### Changed
- `/knowledge-layers`: defines an invariant by four tests that work in any field: a property, independently checked, guarding what redoing the work can't restore, changed only as its own visible step.
- `resources/code.md`: invariants are checked by machine; a rule local to one module is a contract.

## [0.14.4] - 2026-11-06

### Changed
- `/knowledge-layers`, `capture.md`: pages state the behavior and its reason, not who said it. Invariants are few and the human names them; everything else can be rewritten on evidence.
- `/intent-modeling`: a live instruction binds its work; a recorded choice can be departed from on evidence, with a report.

## [0.14.3] - 2026-11-02

### Changed
- corrections register evidence column: "Session or spawn ID" (was run ID). Meridian names it spawn ID everywhere.

## [0.14.2] - 2026-10-30

### Changed
- `/information-hierarchy` rewritten for any reader-facing surface, UI and HTML reports alike: rank each piece by what the reader does next, write the ranking before drafting, layer by rank, keep decision-changing caveats with their claim, give the top answer the strongest emphasis and repeat the hierarchy at every scale, and check where the eye lands first.

## [0.14.1] - 2026-10-30

- simplify bash

## [0.14.0] - 2026-10-29

### Changed
- `protect-tmux-server` and `context-autosync` use the portable `[hooks]` table in `hook.toml`; their per-target fragments (`claude.json`, `codex.json`, `opencode.ts`, `pi.ts`) are gone. Requires Mars >=0.25.0.
- `protect-tmux-server` now blocks with exit 2 and the reason on stderr on every harness, instead of Claude's JSON deny.
- `context-autosync` also runs on `SubagentStop`, and on Codex and Pi where those events exist.
- Codex asks you to re-trust the changed hook handlers once.

## [0.13.7] - 2026-10-29

### Changed
- `/intent-modeling` gains The Human's Decisions: ask before departing from their invariant; change their current choice only when it buys nothing here, and report it; a tradeoff with no evidence is theirs; with no way to reach them, it goes to the caller. Another agent's account of what they want, or silence, is not their answer.
- `/explore-and-engage`: before planning or recommending, account for every earlier artifact on the subject (KB, docs, `.context/`, open and finished work items, what the human handed over): used, or stale and fixed (or listed for its owner). Description says so.
- `/work-artifacts`: a work item carries one goal; work beyond it gets its own item.
- `/knowledge-layers`: decision records are a log that never binds, kept apart from current pages; invariants live in `AGENTS.md` or the page they govern. The invariant test is now "would the human keep it even against a clearly better way". Drops the "preserve superseded decisions in place" exception.

## [0.13.6] - 2026-10-28

### Changed
- Requires meridian >=0.17.3, which ships the bundled `md-validation__meridian` skill.
- `md-validation` keeps the method (validate links and Mermaid syntax and style before committing, fix and rerun until clean, suppress narrowly, report checks you couldn't run) and the Mermaid authoring rules. The validators' commands, warning categories, suppression comments, ignore files and context names moved to `md-validation__meridian`; `resources/validation-inputs.md` is gone.

## [0.13.5] - 2026-10-28

### Changed
- explorer, kb-maintainer and session-miner drop their `bash(meridian …)` tool allows: Meridian grants every launch its read-only commands (`session log/search`, `work show/sessions`, `qi`, `kg check`, `mermaid check`), and outside Meridian they did nothing. kb-maintainer no longer gets a blanket `meridian *`.
- Skills stop stating Meridian mechanics as fact: work directories no longer "sync through git" (`work-artifacts`), `archive/` is excluded from link validation rather than assumed `.kgignore`'d (`knowledge-layers`), `/handoff` hands off to an interactive session rather than a "primary", explorer's report is no longer "saved with the spawn", and `word-choice.md`'s example uses a neutral `build` command.

## [0.13.4] - 2026-10-28

### Added
- `protect-tmux-server` now guards OpenCode (2.x `execute.before` hook) and Pi (`tool_call` event) too, through `opencode.ts` and `pi.ts` fragments that call the same `run.sh`. Each fails closed on a command that mentions `tmux` if the script can't run.

### Fixed
- `protect-tmux-server` sees the command inside `sh|bash|zsh|dash -c` (also `-lc`, `-ec`) and `eval`, recursively, and treats `xargs` as a wrapper, so `bash -c "tmux kill-server"` and `xargs tmux kill-session -t < names` are denied. Commands built at runtime (`$T kill-server`, `python3 -c`) are still out of reach.

## [0.13.3] - 2026-10-28

### Added
- `protect-tmux-server` hook (Claude and Codex): denies `tmux kill-server`, `kill-session`, `kill-window`, `kill-pane`, `source-file`, `respawn-*` and `set -g` unless the command names a private server with `-L` or `-S` (`-L default` and the default socket path don't count); sees through `VAR=` prefixes, `env`/`sudo`/`timeout`, `$(...)` and `\;` chaining, so `TMUX_TMPDIR=… tmux kill-server` no longer reaches the default server.

## [0.13.2] - 2026-10-28

### Changed
- `/llm-writing`: Scope asks what the reader came for and how they arrive, and leads with what serves them; Choose Words names the project's own names as the word list and the reader's words, not a developer's, so the skill reads the same on a novel as on a codebase. `word-choice.md` adds a story-page before/after.

## [0.13.1] - 2026-10-27

### Changed
- Agent bodies keep the job, boundaries, engagement, and report; method moved into the skills each agent loads, so each rule has one owner.
- kb-lead's capture loop is `knowledge-layers/resources/capture.md`, named from the Ingest operation; kb-lead loads `/qi-maintenance`, which now states the full colocated-gap test.
- Commissioning a cold read and acting on it is `llm-writing/resources/cold-read.md`; `/post-dev` and the capture loop point there.
- `/llm-writing`: the description names the artifacts it covers; adds Choose Words (plain words, the codebase as word list, no invented jargon, rhythm, one reading per sentence) with a before/after; conversational bleed names work-local labels, IDs, and links.
- `/knowledge-layers`: a Reader column in the layer table; the human's words outrank an agent's reading; a reference sweep when moving a doc; the full FLAG example.
- kb-maintainer loads `/md-validation`; kb-lead lists `/qi-layer` as available instead of loading it; session-miner and cold-reader drop lines their loaded skills already carry; subagent's body is empty.
- `/llm-writing`'s ambiguity rules and example moved to `resources/word-choice.md`.
- Descriptions of `llm-writing`, `information-hierarchy`, `md-validation`, `shared-dao`, `structured-artifact` and `explore-and-engage` open with the moment to load them.

## [0.13.0] - 2026-10-27

### Changed
- Agent and skill definitions use Mars schema 1; requires Mars >=0.20.0 and Meridian >=0.15.0 (meridian-cli on Mars 0.20).

## [0.12.1] - 2026-10-27

### Fixed
- The harness-setup bootstrap's `model-policies` example no longer sets `autocompact` in an `override`, which Mars 0.20.0 rejects; compaction is shown on the model alias.

## [0.12.0] - 2026-10-25

### Changed
- Requires Meridian >=0.14.5, which supplies the capabilities these prompts name and ships the moved skills.
- Agent and skill prompts name coordination capabilities instead of Meridian CLI syntax, so other runtimes can supply equivalent tools.
- Live references to runtime-owned guidance now use capability phrases; agent profiles no longer load or advertise the session-reading package skill.
- `handoff` keeps portable transition-brief and pre-checkpoint judgment while launch mechanics move to the runtime; `work-artifacts` keeps work-directory orientation, decision-placement, and divergence guidance.

### Removed
- `notify`, `session-mining`, `meridian-privilege-escalation`, and the work-item start, attach, and finish mechanics from `work-artifacts`: they describe Meridian itself and now ship with Meridian as `*__meridian` skills (`meridian skills list`). Breaking for packages that filter or load them.
- Duplicated command recipes, flags, environment variables, and the markdown validation command reference from prompt text.

## [0.11.18] - 2026-10-25

### Changed
- Requires Meridian >=0.14.0 and Mars >=0.18.0 for portable network policies.
- `@kb-maintainer` explicitly keeps shell network access under its workspace sandbox.
- `meridian-privilege-escalation` covers the sandboxed caller's network floor and the per-launch network controls.

## [0.11.17] - 2026-10-25

### Changed
- Requires Meridian >=0.13.0 for platform-owned Meridian command permissions.
- session-miner and kb-lead rely on Meridian's platform grants instead of repeating read-only and declared-subagent commands in their tool rules.
- `meridian-privilege-escalation` routes access failures back to a caller or a profile that declares the required access; it no longer tells sandboxed agents to retry with `--sandbox danger-full-access`.

## [0.11.16] - 2026-10-24

### Removed
- `deny-generic-agent` hook. Claude's built-in `Agent` tool (generic, `Explore`, `Plan`) is no longer blocked or redirected to `meridian spawn`. Projects that want that block add their own hook.

## [0.11.15] - 2026-10-23

### Added
- `argon` model alias for Gemini 4 Argon: creative writing and structural editing of long-form fiction. Mars picks the harness (OpenCode today). Its tool calling is unreliable, so give it text in and take text back.
- `argon-contributor` alias: the same model on OpenCode Go's free endpoint, which may train on prompts and completions. `argon` never resolves to it.

### Changed
- knowledge-layers: before writing to the KB about some work, read the docs it updated, link to what they describe, and write only what they don't say. A KB section that restates them gets cut down to the link and what they don't say.
- kb-lead: callers pass the docs the work already updated and the human's decisions and corrections quoted with their hedges. It mines sessions only for what the brief and logs lack, searches the KB for the names the work touched, and treats "nothing to add" as a result.

### Fixed
- `muse-contributor` resolves again: it pointed at `muse-spark-1.3-contributor-free`, which OpenCode no longer lists. It now pins `opencode-go/muse-spark-1.3-contributor`.

## [0.11.14] - 2026-10-23

### Changed
- session-miner: allow the history commands it needs. Since Meridian reads scoped-only allows as a bash allowlist, miners were refused `meridian spawn list`, `meridian spawn -h`, `meridian task-dir`, `pwd`, `ls` and `git log`. It now has explorer's read-only command set plus those `meridian` reads.

## [0.11.13] - 2026-10-23

### Changed
- knowledge-layers: new section, Invariants and Current Choices. Something is an invariant only if an agent with a better way should stop and ask the human before breaking it; everything else, including what the human suggested, agreed to or wanted to try, is a current choice and lives beside the work it describes. Status lines say only done, partly done, not done or superseded.
- kb-lead: record the human's words as said, an invariant as a decision and anything else as a current choice.

## [0.11.12] - 2026-10-23

### Changed
- explorer: allow the read-only commands exploration needs — `ls`, `pwd`, `cd`, `grep`, `head`, `tail`, `sed -n`, `wc`, `stat`, and `git diff`/`status`/`branch`/`ls-files`/`grep`/`blame`/`rev-parse`. A dead-code explorer asked to diff a branch had every bash call denied.

## [0.11.11] - 2026-10-22

### Changed
- subagent: drop the scoped `bash(meridian …)` allows. Meridian now reads scoped-only allows as a bash allowlist, which would limit the generic worker to `meridian` commands; with `approval: auto` and `danger-full-access` the allows added nothing.

## [0.11.10] - 2026-10-21

### Changed
- explorer: new "Start in the Right Place" section (`ls` the task directory first, read by absolute path); description says findings come back in the report and no files are written.

## [0.11.9] - 2026-10-21

## [0.11.8] - 2026-10-18

### Changed
- Model descriptions say what each model judges best: Opus for code quality and long-term direction (structure, taste, refactoring, thermo-nuclear review, what to delete), Astra for correctness (bugs, security, regressions), Luna for quick low-risk checks; Fable is escalation only, never a default or fallback. Muse Contributor suits inexpensive visual probing.

## [0.11.7] - 2026-10-18

### Changed
- `/notify`: `meridian notify "<title>" "<body>"`. The title is the one line the human reads first; detail goes in the optional body; files on disk go with `--attach` instead of `"$(cat file)"`. `--title` is gone from the examples (Meridian dropped it).
- `/notify` delivery: sent output names the route and transports (`notify (ntfy)`), and JSON includes each route's `transports`. Exit 0 can mean sent or intentionally inactive; ntfy text with rejected attachments is sent with a warning naming every failed file and must not be resent. A top-level dropped-hook-rows warning is a configuration problem, not partial delivery.
- README notification usage now shows positional title/body and repeatable `--attach`.

## [0.11.6] - 2026-10-18

### Changed
- `/qi-layer` and project-knowledge bootstrap: Claude Code reads `AGENTS.md` itself. No more `CLAUDE.md` mirrors or `meridian qi claude-md-fix`; a `CLAUDE.md` holds only Claude-specific lines and starts with `@AGENTS.md` (Claude reads it instead of `AGENTS.md`).

## [0.11.5] - 2026-10-18

### Changed
- Model catalog: value / intelligence / taste scores on every entry, also tabled in the README, generated by `scripts/models_table.py` (`--check` fails when stale) (intelligence and value from Artificial Analysis, taste relative to Opus). Descriptions checked against current user discourse and benchmarks: version numbers dropped (aliases resolve to the newest model), strengths and caveats people consistently report added; `deepseekpro` marked legacy (routes to V4.1 Flash).

### Removed
- `gptmini` catalog entry (deprecated) and the `gpt` catch-all alias. Harness-setup bootstrap drops its hand-written model → harness table; `meridian mars models list` shows the real one.

## [0.11.4] - 2026-10-17

### Added
- `/notify`: for decisions the human must make, uncertain calls that will be costly to reverse, blockers, and finished tasks; the body is a few lines (`meridian notify`, first line says what to decide or see, details after it or from a file, once per thing). `resources/examples.md` has strong and weak lines, `--no-email`, batching uncertain calls, `--title` and `--priority`; `resources/delivery.md` has what to do when every backend fails (the harness's own notification tool, then the record and the top of the next message).

### Changed
- Leaner `work-artifacts`: what every agent needs (find the work directory with `meridian work current`, what goes there, raw files out, the owner holds work state). Starting and finishing work items, `DIVERGENCE/` and the work directory's AGENTS.md move to `resources/lifecycle.md`; notify guidance moves to `/notify`. `explore-and-engage` drops the subagent-mode paragraph and states the two tracks in three lines.

## [0.11.3] - 2026-10-17

### Added
- `@cold-reader`: reads text meant to outlive the work (KB, AGENTS.md, docs, PR bodies, prompts) as a reader who wasn't there; reports stalls, edits nothing. Read-only by permission; defaults to luna, with deepseek, haiku and grok as backups in that order, so the reader stalls where a cold reader would. kb-lead's cold read uses it.

### Changed
- `mars.toml`: `haiku` alias for the current Haiku.
- `kb-lead` capture loop in six steps: investigate (with the wave limit), write, structure, then one check step (`/llm-writing` pass, cold read, `/md-validation` on every touched tree, so deletion-only runs still check links).
- `cold-reader` reads what it was given and nothing else from the work, so a PR-body draft in a work directory is readable.
- Subagent profiles deny `ask_user` again; the deny works on Codex, and on Claude once mars lowers it to `AskUserQuestion`.
- Bodies no longer repeat "your final message is your report": Meridian injects it.
- `llm-writing`: Draft step drafts wherever the piece can be revised before it reaches its reader (the file itself, a scratch file, or working notes), not always to disk. `correct`: a class the human names counts without a second occurrence. `zoom-out`: spawn the angles the area has material for. `work-artifacts`: work state belongs to the agent that started the item, not "the orchestrator". `explorer` description says what comes back.
- Cut text agents already have: kb-lead's Hold the Line and layer list (in `/knowledge-layers`), its restated `/llm-writing` method; kb-maintainer's basic operations; explorer's and session-miner's explanations.
- `explorer`: answers the question it was given and reports facts outside it that bear on the answer, marked as such; no "stay focused on that scope".
- `kb-lead`: spawned when a change settles, not "once per change". Wave limit stays at three but reads as a limit, not a budget. `@kb-maintainer` only for trees with queued structure; cold reader only for trees with new or rewritten prose.
- `kb-lead`: after writing and structure work, a `/llm-writing` pass for each page's reader, then a cold read by `@cold-reader` that sees only the pages. Labels minted during the work, links into work directories, and reasons only the conversation explains get rewritten; other findings are judged, and rejections reported. Link validation runs last.
- Decision records can span files or a directory; "the decision log" now reads "decision records" (`kb-lead`, `work-artifacts`).
- Agent profiles drop `ask_user: deny`; `explorer` states the reading it took instead of asking.

## [0.11.2] - 2026-10-16

### Changed
- `work-artifacts`: name the raw file kinds kept out of the work directory instead of calling them large.

## [0.11.1] - 2026-10-15

### Changed
- `work-artifacts`: keep large raw files (traces, HARs, profiles, dumps, build output) out of the work directory; record the excerpt that carries the finding.

## [0.11.0] - 2026-10-15

### Changed
- meridian-base no longer assumes a code project: `@explorer`, `@kb-lead`, `knowledge-layers`, `qi-layer`, `qi-maintenance`, `work-artifacts`, `zoom-out`, and `handoff` speak of the project's files, the same change, and review or acceptance. Branch, merge, shipped-code, and code-is-ground-truth rules move to `knowledge-layers/resources/code.md`, which `@kb-lead` loads in a code project. Git steps apply where a tree is version-controlled; `zoom-out` resolves conflicts by what each source governs (current state vs settled intent).
- `intent-modeling`: fix other instances of a corrected mistake inside your task and role; report the rest with a proposed follow-up.
- Review fixes: the corrections register dedupes occurrences by session and message, counts every recurrence (not only the second), and flags recurrence despite a check; `/correct` sharpens the rule and reports the residual risk when no stronger level holds. `handoff`, `qi-layer`, `work-artifacts` wording tightened (subagents must not mutate work state; capture mines `DIVERGENCE/` once the change settles). `meridian-privilege-escalation` examples use `@subagent`, not dev-workflow's `@coder`.
- `explore-and-engage`: say what each fact, cause, or fix you tell the human rests on; call the rest a guess. `intent-modeling`: a correction names one instance of a class; find and fix the others before replying. (From the corrections register: the two most repeated classes.)
- New `/correct` (human-invoked, moved from dev-workflow and made domain-neutral): fixes each repeated mistake class at the strongest level that holds (remove the wrong way, an automated check, a tool permission, a written rule last), proves it on a real past mistake, and updates the KB corrections register. `resources/code.md` adds architecture, types, and tests. Adapted from pstack's `/correct`.
- KB corrections register: `knowledge-layers/resources/corrections/register.md` defines it (class, correct behavior, enforced by, occurrences; singletons as candidates), domain-neutral; `corrections/code.md` gives code projects their enforcement kinds (architecture, type, lint/CI, test, permission, doc). `@kb-lead` records the human's corrections from mined conversations and reports repeated classes.
- Instructions state what to do instead of what to avoid (`@kb-lead`, `goal-writing`, `qi-layer`, `qi-maintenance`, `work-artifacts`, `handoff`, `zoom-out`, `explore-and-engage`, `session-mining`). Bright-line prohibitions stay.
- `grill` asks in rounds: every question that's ready, numbered, each with a recommended answer that "yes" accepts. Fewer turns than one cluster at a time.
- `session-miner` keeps Grok as an explicit option but never falls back to it.
- `llm-writing`: Scope starts by naming the reader; text that outlives the conversation is written for someone without it, including the person who asked, later.
- `llm-writing`: names conversational bleed (terms coined in the conversation, the incident behind a rule, "the old version", answers to unasked questions) as something to delete; it replaces the write-for-the-reader item.
- Skill descriptions for `explore-and-engage`, `handoff`, `qi-maintenance`, `reflect`, `work-artifacts` say when and why to load.
- Agent descriptions for `kb-lead`, `session-miner`, `subagent` say when to spawn (kb-lead: once per change, after review fixes land); summaries move to the README.
- `llm-writing`: state instructions flat; keep a condition only when the instruction is wrong on the other side.

## [0.10.18] - 2026-10-15

### Changed
- `work-artifacts`: notify for low-confidence calls the agent made and kept building on, so the human can overturn them before they harden. Logged in the decision log first, batched at natural pauses, `--no-email`.
- `qi-maintenance`: read the nearest `AGENTS.md`/`.context/` before changing the code they cover; KB synthesis once per change, not per phase.
- Removed `opus46` and `opus46[1m]` aliases. `opus` resolves to Opus 5.5; description now says what it is for.

## [0.10.17] - 2026-10-09

### Added
- `work-artifacts` now tells agents when a deliberate `meridian notify` is warranted and how to keep the notice actionable.

## [0.10.16] - 2026-10-08

### Changed
- `structured-artifact` focuses on explaining and presenting information, with resources for delivery, diagrams, images/mockups, and React Flow. Component tutorials, scenario examples, and fixed theme defaults are removed. It is now model-invocable, and verification checks fidelity to the source material.
- `information-hierarchy` no longer defaults HTML to light mode, and limits the handful-of-nodes rule to inline diagrams.

## [0.10.15] - 2026-09-25

## [0.10.14] - 2026-09-23

### Changed
- `sol`, `terra`, `luna`, and `astra` match the current GPT generation instead of treating a wildcard as a pinned model ID.
- Removed the `deepseekflash`, `opus48`, and `sonnet5` model aliases.

## [0.10.13] - 2026-09-22

## [0.10.12] - 2026-09-22

## [0.10.11] - 2026-09-22

### Added
- `muse` for Muse Spark 1.3 Standard and `muse-contributor` for its Contributor variant, currently pinned to OpenCode Zen's limited-time free endpoint. Contributor permits training on submitted prompts/completions and does not support max reasoning.

### Changed
- `kb-maintainer` defaults to Luna, with DeepSeek, Astra, and Sonnet as ordered alternatives.
- General-purpose `subagent` defaults to Luna, with DeepSeek, Sol, and Sonnet as ordered alternatives.
- Explorer keeps Luna at low effort; alternatives normalized to DeepSeek, Sonnet.
- Session miner defaults to Luna; alternatives ordered DeepSeek, Sonnet, Grok at medium effort.
- KB lead defaults to Sol; alternatives ordered Astra, Sonnet, Opus, DeepSeek Pro at high effort. Removed Astra's low-effort override.
- Model descriptions now distinguish capable cheap implementation, technical depth, consequential decisions, communication, and writing quality. DeepSeek includes detailed-brief guidance.
- README agent roster now reflects the five current base workers.

## [0.10.10] - 2026-09-21

### Changed
- `grok` now matches `grok-*` so it auto-resolves to the newest Grok in the cache, not a pinned generation. Excludes the non-LLM `grok-imagine-*` / `grok-*-image*` / `grok-*-video*` and `grok-build-*` families.
- Dropped the `grok46` alias; `grok` covers the Grok 4.x line.

## [0.10.9] - 2026-09-16

### Changed
- **Breaking:** `deepseek` now resolves to V4 Flash. Pro is `deepseekpro`. `deepseekflash` stays a Flash synonym.
- Agent model-policies: `deepseek` → `deepseekpro`, `deepseekflash` → `deepseek`.
- `deepseek` / `deepseekflash` auto-resolve `deepseek*flash*`; `deepseekpro` auto-resolves `deepseek*pro*`.

## [0.10.8] - 2026-09-14

### Changed
- `gpt` now matches `gpt-*` so it auto-resolves to the newest GPT in the cache, not a pinned generation.

## [0.10.7] - 2026-09-11

### Added
- `grok46` model alias for Grok 4.6 via OpenCode/xAI.

### Changed
- `grok` now pins Grok 4.6 via OpenCode/xAI instead of Grok 4.5. Prefer `grok46`.

## [0.10.6] - 2026-09-07

### Added
- `astra` model alias for GPT-6 Astra.

### Changed
- The `gpt` alias now tracks the default GPT-6 model family and currently
  resolves to GPT-6 Astra.

## [0.10.5] - 2026-08-17

## [0.10.4] - 2026-08-13

### Changed
- Clarified Kimi K3's long-horizon execution strengths and its latency/token-cost
  tradeoff in the model description.

## [0.10.3] - 2026-08-13

### Added
- `kimi` and `grok` model aliases for Kimi K3 and Grok 4.5, using bare model
  IDs so Mars resolves their providers through harness discovery.

### Changed
- Documented the package convention that model aliases omit providers unless an
  unresolved model-ID collision requires one.

## [0.10.2] - 2026-07-29

## [0.10.1] - 2026-07-29

## [0.10.0] - 2026-07-25

### Changed
- **Breaking:** Migrated hook manifests to the mars-agents fragment schema
  (per-target native JSON fragments), requiring mars-agents >= 0.12.0.
  `hook.toml` now declares
  only identity, visibility, order, and target routing; each target ships a
  harness-native event-keyed JSON fragment (`claude.json` / `codex.json`),
  authored verbatim as the harness documents, with `${MARS_HOOK_DIR}`
  substituted at sync time. Removes the v0.11.0 `events` / `matcher` /
  `[action]` table.
- `context-autosync`: the `SessionEnd` hook now declares `"timeout": 30`. The
  previous schema could not express a timeout, and Claude's 1.5s default
  `SessionEnd` budget was plausibly killing this hook mid-run. Fragments
  unlock per-event capabilities the flat `events` array flattened.

## [0.9.0] - 2026-07-24

### Changed
- **Breaking:** Migrated hook manifests to mars-agents' native-passthrough
  schema, requiring mars-agents >= 0.11.0.
  `context-autosync` now runs on Claude `SubagentStop` as well as `SessionEnd`.

## [0.8.9] - 2026-07-24

### Added
- `context-autosync` hook (`.claude`, session end): pushes stranded context-repo
  commits (work docs, KB) when a Claude session ends. Closes the gap where
  commits made after the last meridian lifecycle event — e.g. kb-lead knowledge
  capture as a session's final act — sat unpushed until the next spawn. No-op
  unless the project configures `git-autosync` in meridian.toml; `meridian hooks
  list` is the runtime authority. Requires mars-agents ≥ the session.end→
  SessionEnd fix (mars-agents#129) to compile to a live event.

## [0.8.8] - 2026-07-17

## [0.8.7] - 2026-07-14

### Added
- `/qi-maintenance`: compact guardrail for durable source editors — keep colocated current-truth docs synchronized in the same branch, update only when a cold agent would otherwise be misled, and defer substantial writing craft to `/qi-layer`.

### Changed
- `kb-lead`: every settled-phase capture now reconciles changed source areas against their nearest `AGENTS.md` and current-truth `.context/` docs, repairing omissions left by implementation before cross-cutting KB capture.
- `/knowledge-layers`: directory-scoped must-do and nice-to-have deferrals route to colocated `.context/TODO` and `.context/FUTURE`; cross-cutting or externally visible work routes to the project issue tracker.
- `/qi-layer`: ambient synchronization responsibility moved to `/qi-maintenance`; this skill remains the detailed writing and structure reference.

## [0.8.6] - 2026-07-11

## [0.8.5] - 2026-07-11

## [0.8.4] - 2026-07-10

## [0.8.3] - 2026-07-10

## [0.8.2] - 2026-07-10

### Changed
- `/qi-layer`: AGENTS.md framed as a prompt — minimal, every line load-bearing; think-vs-lookup test gains a delete branch; pair scope widened to any tree agents work in (code, KB, docs, work dirs); description retargeted to writing/maintaining intent docs; line floor dropped; nested AGENTS.md composes with ancestors. New CLAUDE.md Mirrors section owns `meridian qi claude-md-fix`: mirrors are `@AGENTS.md`, divergence is a deliberate visible conflict, root vs nested loading spelled out.
- `/knowledge-layers`: placement sharpened — intent test precedes the `.context/` scope test, subsystem-dependent knowledge stays colocated even when conceptual, KB takes big-picture code-agnostic knowledge. Truth anchored per layer: colocated docs describe their checkout and ride its branch; KB records settled intent (what the system should be) merged or not; `docs/` describes shipped behavior. Current Truth scoped to durable layers; deletion is the content-truth owner's call. KB tree itself follows `/qi-layer`; bootstrap template split into intent AGENTS.md + `.context/CONTEXT.md`.
- `/work-artifacts`: work directories carry an AGENTS.md per `/qi-layer` to orient arriving spawns (goal, artifact layout, settled vs moving); `.context/` only if depth accumulates.
- `kb-lead`: human decisions are authoritative intent, not implementation — anchor per `/knowledge-layers`, flag unconverged code; caller-facing description (when to spawn, what to pass, what comes back); `composer` fallback replaced with `terra` at high.
- `kb-maintainer`: caller-facing description (target, operations, result shape); duplicated `claude-md-fix` instruction removed — `/qi-layer`, loaded by both KB agents, owns the mirror workflow; no-target default (project KB) must be named in the report; `composer` fallback removed.

## [0.8.1] - 2026-07-09

### Added
- Pinned `sol`, `terra`, and `luna` aliases for GPT-5.6.

### Changed
- Removed the obsolete `sonnet46` alias.
- The pinned GPT-5.6 aliases and temporary `gpt55` redirect share the same outcome-first prompting guidance.
- `gpt55` temporarily redirects to `gpt-5.6-sol` while remaining references migrate to `sol`.
- `explorer` now defaults to `luna`; its existing fallback set remains available while Luna quality is evaluated.
- `subagent` now defaults to `sol` at `xhigh`, adds `terra` and `luna` at `xhigh` as its first fallbacks, and removes GPT Mini.
- KB Lead replaces its GPT-5.5 fallback with `sol` at `xhigh`; Explorer drops its GPT-5.3 Codex Spark fallback while retaining GPT-5.4 Mini.
- KB Maintainer and Session Miner now default to `terra` at `medium` and remove their GPT-5.4 Mini fallbacks.

## [0.8.0] - 2026-07-09

### Added
- `mars.toml`: pinned `sonnet46` and `sonnet5` model aliases alongside the catch-all.
- `/work-artifacts`: `DIVERGENCE/` convention (orchestrator logs plan shifts; reviewers and knowledge capture consume) and task_dir check/rebind mechanics.

### Changed
- `kb-lead`: source-generic orient step (caller-passed sources, work directory logs, conversations behind them), mid-work invocation (capture what settled, leave what is moving), verification deferred to `/md-validation`, and Current Truth Over History named as its core discipline.
- `/knowledge-layers`: Current Truth Over History promoted to a layer-wide section — deletion needs no replacement, git history is the archive (commit untracked files before deleting).
- `kb-maintainer`: prunes structural dead weight (empty stubs, orphaned pages, empty indexes); content staleness stays flagged for the caller.
- `/grill-with-docs` is model-invocable so agents instructed to use it can self-load it.
- `/information-hierarchy`: diagram-first guidance defers validation mechanics to `/md-validation`.
- Subagent profile retunes (explorer, session-miner, subagent).

## [0.7.41] - 2026-07-06

### Added
- Codex hook that denies interactive-prone auth commands unless they include a noninteractive fail-fast guard.

## [0.7.40] - 2026-07-05

### Changed
- Deleted `gpt54`.

## [0.7.39] - 2026-07-04

### Changed
- Remove em dashes across all skills and agents.

## [0.7.38] - 2026-07-04

### Changed
- `@kb-lead`: merge redundant canonical/write-inline blocks, add information-hierarchy, add composer/gpt-5.4-mini/deepseekflash to model-policies, trim capture loop. Enforce delete-or-archive; live content never references archived content.
- `@kb-maintainer`: add information-hierarchy, trim body from ~100 to ~40 lines. Remove gpt-5.3-codex-spark and glm from model-policies.
- `knowledge-layers`: Wiki Page Conventions collapsed to follow `/information-hierarchy`. Deduplicate Operations (removed from bootstrap). Drop Log content type. Replace `trash/` with `archive/` (.kgignore'd); live content never references archived content.

## [0.7.37] - 2026-07-04

### Added
- `@subagent` agent: general-purpose subagent for any task. Supports all catalog models, ranked by subagent usefulness (gpt55 default, opus46, gpt54, glm, deepseek, composer, deepseekflash, gptmini).

## [0.7.36] - 2026-07-03

### Added
- `information-hierarchy` skill (principle, model-invocable): pick modality and disclosure tier (answer / depth / sources) per beat for large human-facing output.

### Changed
- `interactive-artifact` renamed to `structured-artifact` and reframed as the static-HTML build mechanism (single or multi-page); loads `/information-hierarchy` first. New `resources/multi-page-site.md` and `resources/mockups.md`; `explorable-diagram.md` renamed to `diagrams.md`; `layout-and-theme.md` rewritten mobile-first with Tailwind v4 browser build, highlight.js, and vendoring guidance for offline use.
- `structured-artifact` enrichment resources lead with plain-DOM thresholds before libraries; CDN snippets pinned to major versions only — skill body owns freshness checks and browser verification at build time.
- `llm-writing` loads `/information-hierarchy` and checks disclosure tiers during revision.

## [0.7.35] - 2026-07-03

### Changed
- `@kb-lead` can run `meridian qi` and now runs `meridian qi claude-md-fix <code-tree>` after adding or moving `AGENTS.md` files so Claude mirrors stay current.
- `@kb-maintainer` now loads `qi-layer` and runs the same mirror repair after structural changes involving code-local `AGENTS.md`.

## [0.7.34] - 2026-06-29

- Add `goal-writing` skill for writing executable agent goals with evidence, anti-goals, stop conditions, and reviewer gates.

## [0.7.33] - 2026-06-29

## [0.7.32] - 2026-06-28

### Changed
- Backfilled the missing `0.7.31` changelog entry after an empty release cut.

## [0.7.31] - 2026-06-28

### Changed
- `grill-with-evidence`: when external grounding is needed, search the web directly instead of assuming a separate `@web-researcher` agent exists.

## [0.7.30] - 2026-06-28

### Changed
- `grill-with-evidence`: when external grounding is needed, search the web directly instead of assuming a separate `@web-researcher` agent exists.

## [0.7.29] - 2026-06-28

### Added
- `grill`: compact interactive grilling skill for stress-testing a plan or direction branch by branch with the human.
- `grill-with-evidence`: grounding overlay for `/grill` that routes evidence gathering across project artifacts, code in the wild, official docs, research, articles, first-hand accounts, and bounded `@explorer` / `@web-researcher` / `@session-miner` spawns.

### Changed
- `grill-with-docs`: reduced to a docs-first overlay for `/grill`; loads `/knowledge-layers`, checks project artifacts and vocabulary first, and uses bounded explorer/session-miner spawns instead of duplicating the full grilling method.

## [0.7.28] - 2026-06-28

### Changed
- `llm-writing`: tightened as a generic writing guardrail for human-facing text, focused on reader context, deliberate wording, and removing default LLM phrasing.

## [0.7.27] - 2026-06-27

### Changed
- `knowledge-layers`: align KB guidance with project-local KB `AGENTS.md`, current-truth exceptions for decision records, established vocabulary filenames, and log-only-for-major-changes convention.
- Model prompting metadata trimmed to actionable guidance; `gpt55` now emphasizes outcome-first handoffs with success criteria, high-level context, and concrete verification evidence.

### Removed
- `sonnet` model alias and low-value prompting notes that repeated model descriptions or capability tiers.

## [0.7.26] - 2026-06-19

### Changed
- `intent-modeling`: positively reframed — direct guidance ("Read for the outcome", "Match depth and shape") replaces contrastive negatives.
- `@kb-lead`: description reworded to natural sentence (drops `/post-impl-capture` reference). Body trimmed: shorter intro, tighter capture loop, Orient step gains "after shipped work" diff-intent-against-outcome guidance. Dropped `reflection` from load.
- `@kb-maintainer`: body trimmed — structural refactoring and content health sections rewritten shorter. Dropped `reflection` from load.
- `@explorer`: body trimmed — shorter Flag Contradictions, shorter Scope and Report. Description reworded to natural sentence.
- `@session-miner`: trimmed report convention line.
- `handoff` skill: removed over-explanation in launch command section.

### Added
- `reflect` skill: user-invoked pause before reporting (`model-invocable: false`). Loads `/intent-modeling`, points to `/knowledge-layers` and `/qi-layer` for carry-forward. Replaces always-loaded `reflection`.

### Removed
- `clear-mind` skill deleted. Handoff doctrine (agent selection, handoff craft) moves to `meridian spawn -h` in meridian-cli.
- `reflection` skill deleted. Zero invocations observed globally; always-loaded generic checklist added tokens without changing outcomes. Optional user pause via new `/reflect`.

## [0.7.25] - 2026-06-19

### Changed
- `deny-generic-agent` hook: captures blocked Agent() prompt to `/tmp/meridian-<pid>/`, returns ready-to-run `meridian spawn -a <agent> --prompt-file <path> --bg` command with available agent list.

## [0.7.24] - 2026-06-19

### Changed
- `qi-layer`: deduplicated with `knowledge-layers` — qi-layer now owns the craft of writing AGENTS.md/.context/ (four principles, contents, structural rules, what doesn't belong). Adds every-session test, think-vs-lookup test, and session bleed detection. Loads `/llm-writing`. Removed LLM writing tells (negation lists, restated explanations).
- `knowledge-layers`: owns routing across all 5 layers and KB conventions only. Drops redundant AGENTS.md/.context/ definitions (qi-layer owns those).

## [0.7.23] - 2026-06-17

### Changed
- `@explorer`: AGENTS.md is now the non-negotiable first read (was `.context/`). `.context/` is optional. New "Flag Contradictions" section: explorer must call out when raw source files contradict AGENTS.md or `.context/` claims.

## [0.7.22] - 2026-06-17

### Added
- `interactive-artifact` skill: mechanism for building self-contained interactive HTML artifacts. Mermaid by default, click-to-detail panel, responsive/mobile (pinch-zoom, bottom-sheet detail), theme-agnostic. Resources: `html-patterns.md` (CDN stack, Mermaid config, click callbacks, pan/zoom, mobile, Tailscale serve), `experimental-react-flow.md` (React Flow CDN alternative for custom node rendering).

### Removed
- `meridian-spawn` skill deleted. Spawn doctrine now lives in meridian itself — system prompt injects a spawn contract + discovery pointers, and `meridian spawn -h` is the on-demand reference. Removed `meridian-spawn` from `@kb-lead` and `@kb-maintainer` `available:` lists, from the `/clear-mind` cross-reference (now points at `meridian spawn -h`), and from the README skills table.
- `@kb-lead`: dropped "Run `meridian -h` for CLI reference" prose line.

## [0.7.21] - 2026-06-14

### Changed
- Renamed `kb-conventions` skill to `knowledge-layers`. Scope expanded to cover all documentation layers (`AGENTS.md`, `.context/`, KB, `docs/`, work directories); KB page conventions and operations remain. `knowledge-layers` loads `/qi-layer`.
- `qi-layer`: description and tone sharpened — AGENTS.md must be read first, must not duplicate `.context/`, must stay 50–200 lines; points to `/knowledge-layers` for the full layer map.
- `explorer`: description and body made more directive; `.context/` first is non-negotiable; callers must spawn it for any multi-file exploration.
- `grill-with-docs`, `shared-dao`, `zoom-out` now load `/qi-layer`.
- `kb-lead` and `kb-maintainer` agents load `knowledge-layers` and reference `/knowledge-layers`.

## [0.7.20] - 2026-06-14

### Removed
- `meridian-default-orchestrator` and `meridian-subagent`: the generic "default" orchestrator and subagent profiles are removed. Real work routes through specialized agents (tech-lead, product-lead, design-lead, etc.); the minimal generic defaults were unused and the orchestrator carried no `subagents` roster, so under capability-gated spawn injection it would ship without an agent inventory anyway.

## [0.7.19] - 2026-06-13

### Fixed
- All agents: remove invalid `tools:` deny rules (`cron`, `notifications`, `plan_mode`, `worktree`) — no matching tools in harness.

## [0.7.18] - 2026-06-12

## [0.7.17] - 2026-06-12

### Fixed
- intent-modeling: quote description to fix YAML colon parsing error

## [0.7.16] - 2026-06-12

### Changed
- explorer, kb-maintainer, session-miner: add composer model alias for cursor-based harnesses
- session-miner: add approval: never (read-only operations need explicit approval mode)
- intent-modeling: refine body for clarity, replace dash in description with colon
- llm-writing: positive reframing of Behavioral Pulls introduction

## [0.7.15] - 2026-06-10

## [0.7.14] - 2026-06-07

### Changed
- Handoff skill: add `--task-dir` to primary launch command template for worktree/sibling-repo handoffs.

## [0.7.13] - 2026-06-07

### Changed
- Handoff skill: lead with `/intent-modeling` before writing the transition brief — capture what the human actually wants, not just implementation details.
- Handoff skill: human intent is now the first item in the brief, not buried in the middle.
- Handoff skill: replaced ALL CAPS negative closing with positive framing.

## [0.7.12] - 2026-06-07

## [0.7.11] - 2026-06-07

## [0.7.10] - 2026-06-07

## [0.7.9] - 2026-06-07

### Added
- `deny-generic-agent` PreToolUse hook: blocks generic `Agent(subagent_type: "claude")` spawns, forcing use of named agents or meridian spawn.

## [0.7.8] - 2026-06-07

### Changed
- `kb-conventions`: add lifecycle operations (Ingest, Maintain, Lint) to SKILL.md and bootstrap. Reframe five layers as four content types (wiki pages, decision records, sources, log). Add starter AGENTS.md template. Cut LLM writing patterns (labeled conclusions, escape hatches).

## [0.7.7] - 2026-06-07

### Changed
- `kb-conventions` skill: replace five-layer taxonomy with clear "what the KB is" framing and `.context/` vs KB vs `docs/` placement table. Layer structure now project-defined via KB AGENTS.md. Add `resources/bootstrap.md` starter template.

## [0.7.6] - 2026-06-07

### Changed
- `kb-conventions` skill: clarify what the KB is and where it sits (missing changelog from rushed release).

## [0.7.5] - 2026-06-07

### Changed
- `meridian-spawn` skill: replace incorrect `-C "$MERIDIAN_TASK_DIR"` / `mars sync` guidance with `--task-dir` flag usage — spawned agents don't run mars sync, and `-C` changes project root, not task dir.

## [0.7.4] - 2026-06-05

## [0.7.3] - 2026-05-31
### Added
- `@kb-lead` — generic documentation-capture agent (moved from meridian-dev-workflow). Mines the work via `@explorer`/`@session-miner` read-only investigators, reconciles against the human's canonical decisions, writes `.context/` + KB + `docs/` inline, and hands structure to `@kb-maintainer`. Dev-specific behavior layers on via `--skills` (e.g. `post-impl-capture`).

### Changed
- `@kb-maintainer`: scope broadened to any documentation tree (KB, `.context/`, `docs/`, work-item `design/`), not just the KB — generic structural health (split/merge/rename/folders/cross-refs). qi-layer semantic placement (AGENTS.md ↔ `.context/`) stays the writer's job; kb-maintainer flags layer-misplaced content for the caller. Added `/llm-writing` reminder for the prose it rewrites. Content authority fully removed — detects and flags contradictions/staleness/superseded knowledge but never resolves which claim is true or moves history out of the live tree (that needs the canonical context `@kb-lead` holds). git merge handling reconciles non-semantic structure only; contradictory claims get flagged, not won on recency. Description states: pass exactly one writable tree. git perms narrowed from `bash(git *)` to read-only + structural (`status`/`diff`/`log`/`show`/`mv`/`rm`) — no commit/push/merge/rebase, since it doesn't own commits.
- `@kb-lead`: investigator widening hard-capped at three waves (widen only when an area can change a doc target, then report uncovered). Commits each repo it touched — KB is a separate repo from the code tree's `.context/`/`docs/` — never destructive git, pushing left to the caller. Spawns one `@kb-maintainer` per writable tree (it takes one target per spawn) and resolves the content contradictions it flags. Description teaches the launch contract: pass the originating conversation or source artifacts, `/post-impl-capture` for shipped work. Concrete validation commands (`meridian kg check kb`, `meridian kg graph kb`, `meridian mermaid check <path>`). Keeps the house-default destructive-git denylist (branch-switch + uncommitted-work destruction); commits via `bash`/`git` under the broad posture it owns.

### Removed
- `@kb-writer` agent — KB writing folded into `@kb-lead`, which now writes the KB inline.

## [0.7.1] - 2026-05-30

### Changed
- `meridian-spawn`: warn that `MERIDIAN_PROJECT_DIR` anchors Meridian commands inside managed sessions; use `meridian -C "$MERIDIAN_TASK_DIR" ...` for task checkouts.

## [0.7.0] - 2026-05-30

### Added
- `/handoff` skill — conversation compaction into handoff doc, spawn command for the next agent. `user-invocable: true`, `model-invocable: true`.
- `/explore-and-engage` skill — orientation pattern for cold-start agents.
- `/zoom-out` skill — 4-angle orientation (code, KB, decisions, vocabulary).
- `/work-artifacts` skill — anchors work in work items, artifact placement, decision recording. Combined from `work-tracking` + `meridian-work-coordination`. Progressive: `resources/lifecycle.md` for detailed status management.

### Changed
- All skill descriptions trimmed to one-line "when + what" format. Removed `detail` field from all skills.
- `clear-mind`: added "Own the outcome" from merged `delegation`. `model-invocable: false` (loaded on 6 agents, never available).
- `shared-dao`: trimmed from 123 → 43 lines. Cut vocab file hierarchy, lifecycle stages, operations.
- `llm-writing`: description now explains what it catches. Trimmed 40 → 28 lines; renamed "Conversational Mode Leaking" → "Conversational Bleed".
- `intent-modeling`: trimmed 27 → 17 lines. Cut illustrative examples, kept core instruction.
- `kb-conventions`: replaced inline validation commands with `/md-validation` reference.
- `handoff`: `user-invocable: true` (body shows `/handoff` syntax). Softened `pre-*` checkpoint reference to "if installed."
- `@kb-writer`: added `read` and `rg` tools (was missing read access). Moved `kb-conventions` from available → load.
- `@kb-maintainer`: moved `kb-conventions` from available → load.
- `@session-miner`: moved `session-mining` from available → load.
- Fixed corrupted body content in `meridian-privilege-escalation`, `qi-layer`, `md-validation` (stale `detail:` lines leaked into body text).
- mars.toml model descriptions: fixed conversational bleed, typos, and missing personality differentiation across opus46/47/48, deepseek/deepseekflash. Descriptions now capture model strengths positively.

### Removed
- `agent-management` — unreferenced by any agent. Covered by `clear-mind` guardrail.
- `delegation` — merged into `clear-mind`. Same content, `clear-mind` had more depth.
- `decision-logging` — merged into `decision-log`.
- `decision-log` — folded into `work-artifacts`.
- `knowledge-capture` — 21-line shim pointing at other skills.
- `work-tracking` — renamed and expanded into `work-artifacts`.
- `meridian-work-coordination` — folded into `work-artifacts`.

## [0.6.0] - 2026-05-29

### Added
- 4 principle shims: `delegation`, `decision-logging`, `work-tracking`, `knowledge-capture` — thin WHY principles pointing to reference skills for HOW.

### Changed
- All agent descriptions papered to one-liners — portable, no spawn syntax.
- `clear-mind`: reclassified `type: reference` → `type: guardrail`.
- 10 reference skills flipped to `model-invocable: true`.

## [0.5.0] - 2026-05-29

### Changed
- All agents: add `mode: subagent` for progressive loading
- 16 skills: add `detail` field for inventory summaries

## [0.4.24] - 2026-05-29

## [0.4.23] - 2026-05-28

### Fixed
- Composer alias now declares `harness = "cursor"` and `provider = "cursor"`, fixing routing to cursor instead of falling through to Pi.

## [0.4.22] - 2026-05-28

## [0.4.21] - 2026-05-28

## [0.4.20] - 2026-05-27

### Added
- `@meridian-subagent`: base-profile preamble for `MERIDIAN_TASK_DIR` vs `MERIDIAN_PROJECT_ROOT` — source-code ops target task dir, project context (skills, KB, harness config) stays at project root, `-f` relative paths already resolve against task dir. Convention inherited by subagents built on this profile.

## [0.4.19] - 2026-05-26

### Added
- `meridian-spawn`: "While a Spawn Runs" section — launch with a clear goal, use `spawn wait`, stop polling `session log` in a loop.

### Changed
- `meridian-spawn`: inject guidance scoped to relaying user direction only; self-generated nudges called out as attention waste.

## [0.4.18] - 2026-05-26

### Changed
- `mars.toml`: removed hardcoded `harness =` from most models — harness selection is now dynamic/probe-based.
- `mars.toml`: updated deepseek descriptions, simplified model names, commented out kimi and qwen.
- `explorer`: default model switched to `deepseek`.
- `meridian-default-orchestrator`, `meridian-spawn`, `meridian-privilege-escalation`: `models list` references now document `--live` flag for runtime availability.
- `bootstrap/harness-setup`: harness routing explanation updated for probe-based selection.
- `meridian-spawn`: `-f` guidance now prefers folder orientation scopes plus at most one source-of-truth file; explains AGENTS.md/QI autoloading and why multiple file refs should be exceptional.

## [0.4.17] - 2026-05-25

### Changed
- `meridian-spawn`, `session-mining`: session log guidance updated for finalized CLI — segment-local default, entry-0 setup slot, `--segment current|previous|N`, `--full`/`--no-truncate` for deliberate expansion, and `--global` as explicit opt-in for one flat stream across segments (conflicts with `--segment`, requires `--from/--before/--around`).
- `meridian-spawn`, `session-mining`: `session search` guidance now teaches scoped variants (`--work`, `--workspace`) and instructs agents to run the deterministic `Open:` command printed per hit instead of recomputing windows.

## [0.4.16] - 2026-05-25

### Added
- `composer` model alias — Cursor's native coding model (composer-2.5). Moved from consumer config to base package.

### Changed
- `meridian-spawn`, `session-mining`: session transcript examples now teach safe bare `session log` defaults, entry-based `--tail`, explicit `--full`, `--no-truncate`, and absolute windows instead of removed `--last`/`-n`/`-c` flags.
- `meridian-spawn`, `session-mining`: session transcript guidance now names entry `0` as the segment prologue/handoff slot and shows `--from 0 --limit 1`.

## [0.4.15] - 2026-05-24

### Changed
- `meridian-work-coordination`, `shared-workspace`: removed dev-workflow worktree policy from base coordination guidance.
- `meridian-work-coordination`: Starting Work now scoped to "when work coordination is warranted" instead of teaching session-attachment as a default precondition for every spawn. Small direct tasks can run without a work item.

## [0.4.14] - 2026-05-22

### Changed
- `/shared-dao`, `/intent-modeling`: model-invocable — core principle skills auto-attach in Cursor and other harnesses.

## [0.4.13] - 2026-05-22

### Changed
- `/shared-dao`: sharper and more general. Shared language is now framed as a structural boundary across workflows, records, docs, prompts, and implementation — not just code. Guidance now pushes faster convergence on one name per concept with more positive framing.
- `/kb-conventions`: added "current truth over history" — live KB should read as the best current understanding, with superseded material moved out of the live tree.
- `@kb-writer`, `@kb-maintainer`: KB updates now favor replacing superseded claims and moving historical leftovers to `kb/trash/` instead of layering corrections inline.
- `/session-mining`: model-invocable.

## [0.4.12] - 2026-05-19

### Changed
- `meridian-spawn`: tightened inject guidance — explains mechanism and scope boundary (course-correct current task, not new scope).

## [0.4.11] - 2026-05-17

### Changed
- `clear-mind`: choose subagents by installed agent descriptions and most-specific ownership before writing scoped handoffs.

## [0.4.10] - 2026-05-16

### Changed
- `meridian-spawn`: always `--prompt-file`, even for trivial inline strings. No inline prompt path.
- `clear-mind`: added `--prompt-file` mechanics — write handoffs to prompt files, not inline.

## [0.4.9] - 2026-05-16

## [0.4.8] - 2026-05-16

### Added
- `shared-dao` principle: shared vocabulary as contract between human intent and agent action. Covers vocab hierarchy, discovery, disambiguation, lifecycle, and conflict resolution.

### Changed
- `kb-conventions`: glossary section replaced with pointer to `shared-dao`
- `kb-writer`, `kb-maintainer`: carry `shared-dao`

## [0.4.7] - 2026-05-16

## [0.4.6] - 2026-05-16

## [0.4.5] - 2026-05-16

## [0.4.4] - 2026-05-15

### Changed
- `llm-writing`: explicitly model-invocable. Safety-net writing guardrail can be discovered during artifact work.

## [0.4.3] - 2026-05-15

### Changed
- `shared-workspace`: workspace ownership guardrail. Model-invocable again; git/staging discipline removed.

## [0.4.2] - 2026-05-14

### Added
- `grill-with-docs` skill: interactive grilling sessions against plans/proposals. Challenges terminology against KB vocabulary, spawns explorers for evidence, updates work requirements inline as decisions crystallize. Domain-agnostic — works for product plans, prompt systems, operations, architecture, or code.
- Model aliases: `deepseek` → `opencode-go/deepseek-v4-pro`, `deepseekflash` → `opencode-go/deepseek-v4-flash`, `kimi` → `opencode-go/kimi-k2.6`, `qwen` → `opencode-go/qwen3.6-plus`.

### Changed
- `kb-conventions`: glossary/vocabulary convention — hierarchical glossary pages (`glossary.md` at root and domain levels), term entry format (canonical name, definition, aliases, links), terminology conflict flagging via `[!FLAG]`.

## [0.4.1] - 2026-05-12

## [0.4.0] - 2026-05-11

## [0.3.12] - 2026-05-11

### Changed
- `@kb-maintainer`: gpt-5.5 → gpt-5.4-mini high. Structural doc health checks don't need frontier reasoning. Added reflection + llm-writing skills.

## [0.3.11] - 2026-05-11

### Fixed
- `meridian-privilege-escalation`: replaced stale `full-access` sandbox tier with `danger-full-access`. The old tier doesn't exist — agents using it got spawn failures.

## [0.3.10] - 2026-05-10

### Changed
- `qi-layer`: reframed AGENTS.md as Intent Nodes — compressed understanding (mental model, rules, anti-patterns), not routing tables. Four principles: fractal compression, hierarchical summarization, LCA deduplication, progressive disclosure. .context/ rationale sharpened around co-location.
- `@explorer`: read .context/ first before raw files.

## [0.3.9] - 2026-05-10

## [0.3.8] - 2026-05-10

### Changed
- `@kb-writer`: loads `qi-layer` — knows placement rules for .context/ vs KB vs docs/.

## [0.3.7] - 2026-05-10

### Changed
- `qi-layer`: tighter opening — removed contrastive framing that corrects a misconception nobody has.

## [0.3.6] - 2026-05-10

### Added
- `qi-layer` skill: inline knowledge placement rules — what goes in AGENTS.md vs .context/CONTEXT.md vs KB vs docs/. Domain-agnostic.

### Changed
- `@explorer`: description tells callers to scope spawns tightly (one module/question per spawn) — cheap models run out of context on broad exploration.

## [0.3.5] - 2026-05-10

## [0.3.4] - 2026-05-10

### Changed
- `@explorer`: `meridian qi <path>` → `meridian qi graph <path>` (bare qi is now summary view).
- `@kb-maintainer`: uses `meridian kg check kb` / `meridian kg graph kb` context aliases directly.
- `md-validation`: documents context aliases (`kb`, `strategy`, `work`) as valid path arguments for all kg subcommands.

## [0.3.3] - 2026-05-10

## [0.3.2] - 2026-05-10

### Added
- `@explorer`: knowledge-first exploration — `meridian qi <path>` checks AGENTS.md and .context/CONTEXT.md before reading raw source files. `Bash(meridian qi *)` added to tools.

### Changed
- `agent-management`: removed cross-package design-lead behavioral assumption. Deliverable shape guidance now package-neutral.
- `meridian-spawn`: `-p` escape hatch tightened to trivial smoke tests only. Everything else requires `--prompt-file`.
- `session-mining`: example switched from inline `-p` to `--prompt-file`, consistent with meridian-spawn discipline.
- `meridian-privilege-escalation`: fixed Claude sandbox self-contradiction (approval escalation only, no sandbox tiers). Removed invented model placeholders — use `meridian mars models list`.
- `meridian-work-coordination`: "run work start before spawning" softened to "ensure session is attached to correct work item."
- `kb-writer`: replaced vague "highest-value content" with concrete reasoning about why decisions need explicit capture.
- `kb-conventions`: removed harness-specific `CLAUDE.md`/`@AGENTS.md` reference. Schema layer described generically.
- `md-validation`: replaced contrastive "not just KB content" with positive framing.

## [0.3.1] - 2026-05-10

### Changed
- `meridian-spawn`: removed `--yield-after-secs` and polling guidance. Agents trust `spawn wait` timing — re-enter wait on yield, act on terminal state. Stops the nervous-babysitter pattern (show → log → short-yield wait → repeat).

## [0.3.0] - 2026-05-09

### Added
- `/reflection` skill — generic self-review guardrail, moved from `meridian-dev-workflow`. Step back, verify, fix before reporting.
- `meridian-work-coordination`: worktree section — `--worktree` / `--no-worktree` flags for `meridian work start`.

### Changed
- All skills tagged with `type:` field (principle, guardrail, or reference).
- `shared-workspace`: orientation step 1 now teaches `$(meridian work current)` inline pattern for resolving work directory.
- `meridian-work-coordination`: added inline command substitution examples for `meridian work current`.

## [0.2.12] - 2026-05-09

### Changed
- `agent-management`: "Decide from reports" principle — trust agents for work, own decisions, verify at LLM failure seams.
- `explorer`: description reframed as decision trigger, body emphasizes comprehensive self-contained reports with snippets.

## [0.2.11] - 2026-05-09

## [0.2.10] - 2026-05-09

## [0.2.9] - 2026-05-09

### Changed
- `meridian-spawn`: `--goal` taught as completion contract — injected into spawned agent context as verifiable exit condition. `--desc` removed from all examples and skill text; `--goal` replaces it throughout (examples, parallel spawns section, advanced-commands).
- `meridian-work-coordination`: work context is session-scoped. `work start` before spawning (spawns inherit via session attachment). `meridian work current` for parent agent's own work dir path (env vars don't update mid-session). Completion split into `work done` (archive + detach) and `work clear` (detach only).

## [0.2.8] - 2026-05-09

## [0.2.7] - 2026-05-06

### Changed
- `meridian-work-coordination`: completion guidance now keys work-done authority to lifecycle scope, not agent identity.
- `meridian-spawn`: added Prompt Passing section — `--prompt-file` as default for delegation, shell quoting rationale. All delegation examples now use `--prompt-file` + `--bg`. `-p` kept for short inline cases.
- `meridian-spawn/resources/advanced-commands.md`: delegation examples updated to `--prompt-file` + `--bg` (continue/fork, dry-run, permission tiers, background flag).
- `meridian-privilege-escalation`: spawn examples updated to `--prompt-file` + `--bg`.
- `README.md`: showcase examples updated to `--prompt-file` + `--bg`.

## [0.2.6] - 2026-05-04

### Changed
- agent-management: handoff prompts must carry user's full intent — agents own their deliverable shape, callers state the problem

## [0.2.5] - 2026-05-04

### Added
- Model alias: `opus46` pinned to `claude-opus-4-6`.

## [0.2.4] - 2026-05-03

### Changed
- Skill schema: migrated from `invocation: explicit` to `model-invocable: false` / `user-invocable: false`. Some skills previously marked explicit are now model-discoverable.

## [0.2.3] - 2026-05-03

## [0.2.2] - 2026-05-03

### Added
- Model catalog: `opus`, `gpt`, `sonnet`, `codex`, `gptmini`, `gpt55`, `opus47` aliases defined here as single source of truth. Downstream packages (meridian-dev-workflow, meridian-prompter) no longer duplicate these — eliminates "model alias defined by both" warnings during sync.

## [0.2.1] - 2026-05-02

### Changed
- Skill frontmatter: migrated all skills from legacy `disable-model-invocation`/`allow_implicit_invocation` to canonical `invocation: explicit`.
- `agent-management`: restructured as directory-based skill with `resources/` (convergence, escalation docs).

## [0.2.0] - 2026-05-02

### Added
- `@session-miner` agent: interpretive conversation mining — decisions, rejected alternatives, intent, constraints. Sonnet model for pragmatic interpretation. Splits from `@explorer`, which stays cheap/codebase-only.

### Changed
- `@explorer`: narrowed to codebase-only. Dropped `meridian session *`, `meridian work show *`, `meridian spawn show *` tools. Description routes to `@session-miner` for conversation history.
- `@kb-writer`: added `llm-writing` and `intent-modeling` — writes prose for humans, mines conversation for decisions.
- `@kb-writer`: trimmed body. Structural conventions (SRP, hierarchy, linking, readability) moved to `kb-conventions` skill.
- `@kb-maintainer`: trimmed body. Same structural conventions consolidated into `kb-conventions`.
- `kb-conventions`: expanded with wiki page conventions — SRP, hierarchical organization, linking discipline, readability, style. Single source of truth for structural standards; both kb-writer and kb-maintainer reference it.
- `session-mining`: delegation target `@explorer` → `@session-miner` for transcript mining.

## [0.1.3] - 2026-05-02

### Added
- `intent-modeling` skill: universal discipline for understanding human intent before acting. Covers overcorrection pattern (directional corrections encoded as absolute prohibitions), helpfulness instinct (pulling toward what feels helpful vs what was asked), and systematic misalignment detection.
- `llm-writing` skill: universal writing awareness for any artifact produced for humans. Covers behavioral pulls (fluent text without purpose, label-summaries, smoothed uncertainty) and conversational mode leaking into documents.

### Changed
- `decision-log`: loads `intent-modeling`. Reframed as transparency layer — LLM writes down its interpretation of human intent so misreadings are checkable before they get baked into artifacts.
- `kb-conventions`: restructured around five-layer KB model (sources, decisions, wiki, log, schema). Loads `llm-writing`. Writing guidance removed — belongs in per-writer agent prompts.
- Skill descriptions across 6 skills rewritten as triggers (when to load) instead of content summaries: `decision-log`, `meridian-privilege-escalation`, `meridian-spawn`, `meridian-work-coordination`, `shared-workspace`, `kb-conventions`.

## [0.1.2] - 2026-05-01

### Added
- `meridian-spawn`: Reading Transcripts section — `meridian session log` and `meridian session search` for inspecting spawn and session transcripts.

### Changed
- `meridian-spawn`: strengthened `spawn wait` enforcement — must-drain language in Parallel Spawns, closing reminder at skill end. Agents were skipping wait despite inline CLI reminders.

## [0.1.1] - 2026-05-01

### Removed
- `meridian-cli` skill (entire directory with SKILL.md and resources/). CLI operational knowledge now lives in `meridian --help` agent-mode supplements — run `meridian --agent -h` to see. Cross-references in `meridian-spawn` and `session-mining` updated to point at CLI commands instead of skill resources.

## [0.1.0] - 2026-04-30

### Changed
- `meridian-cli`, `meridian-spawn`, `meridian-work-coordination`: context dirs now available as `MERIDIAN_CONTEXT_*_DIR` env vars, injected into agent system prompts at launch. Removed "not in environment variables" guidance. `$MERIDIAN_WORK_DIR` documented as active work item (separate from `$MERIDIAN_CONTEXT_WORK_DIR` work root).
- `meridian-spawn`: trimmed 1589→756w. Absorbed meridian-cli §3 (output discipline, spawn lifecycle, crash-only design). Fixed abbreviated commands. Removed redundant examples.
- `decision-log`: trimmed 412→186w. Core ideas only — record while fresh, what/why/what-else, skip obvious. Decisions belong where they naturally belong, not a mandatory file path.
- `md-validation`: trimmed body, moved mermaid authoring and command reference to resources/.
- `meridian-privilege-escalation`: removed stale `unrestricted` sandbox tier and `--add-dir` flag.
- `kb-writer`: removed mandatory `decisions.md` file references. Decision mining captures to relevant domain docs.
- `kb-maintainer`: removed `decisions.md` verification requirements.
- `kb-conventions`: removed `decisions.md` from KB layout.
- All skills get explicit invocation-control flags. Safety nets (`meridian-privilege-escalation`) explicitly flipped to allow implicit loading.
- `AGENTS.md`: fixed title (was copy of dev-workflow), added `mars version` release guidance.
- `README.md`: removed stale `meridian-cli` skill from table, fixed parallel spawn example, removed stale `meridian report search`.

### Removed
- `agent-creator` skill (entire directory with resources/).
- `skill-creator` skill (entire directory with resources/).
- `meridian-cli` from `explorer`, `kb-writer`, `kb-maintainer`, `meridian-default-orchestrator` skill lists.

## [0.0.36] - 2026-04-30

### Changed

- update kb-maintainer and md-validation

## [0.0.34] - 2026-04-30

### Changed
- `@kb-maintainer`: target-aware path resolution — operates on an explicitly passed tree (e.g., work-item `design/` via `-f`) or defaults to the durable KB via `meridian context kb`. KB-specific commands (`meridian kg check/graph`) gated to KB target only; non-KB targets use `rg` and directory listing for cross-reference analysis. Description, body, and workflow all generalized. Navigability and diagram validation sections apply to any target with the relevant files present.
- `md-validation` skill: documents shipped `mermaid check` style warnings — `--strict`, `--no-style`, `--disable` flags; default categories (`ox-edge`, `bare-end`, `fill-no-color`); inline suppression syntax (`%% mermaid-check-ignore[-next-line] [category]`); warning output format and exit code semantics. Authoring rules and dark/light mode color guidance preserved.

## [0.0.33] - 2026-04-28

### Added
- `@explorer` agent: moved from meridian-dev-workflow. Generic cheap reader — codebase, sessions, work items. Nothing dev-workflow-specific about it.

### Changed
- All base agents now use direct model names instead of project-specific aliases. Aliases like `gpt`, `sonnet`, `codex`, `gptmini` only exist in the consuming project's config — base agents must resolve anywhere.
- `@kb-maintainer`: add `meridian-spawn` skill so it can delegate bulk reading.
- `shared-workspace` skill: orientation now starts with `meridian context` to discover available context locations (work, kb, project-specific). Route artifacts to the right context instead of hardcoding paths.
- `shared-workspace` skill: revert/stash/reset rule tightened — no escape hatch. Use `git worktree` if you need a clean tree.

## [0.0.32] - 2026-04-28

### Added
- `@kb-writer` agent: writes and updates KB — decisions, domain knowledge, architecture, synthesized research. Replaces content-writing half of old `@code-documenter`. Sonnet model, workspace-write.
- `@kb-maintainer` agent: structural health of KB — splits oversized docs, merges fragments, fixes cross-references, flags contradictions with `> [!FLAG]` markers for human review. GPT model, workspace-write.
- `kb-conventions` skill: shared KB structure, navigation, writing standards, flag protocol, what-belongs-where table. Loaded by both kb-writer and kb-maintainer.
- `decision-log` skill: moved from meridian-dev-workflow. Decision capture methodology — reasoning, alternatives, constraints.
- `session-mining` skill: moved from meridian-dev-workflow. Transcript mining patterns — top-level session recovery, bulk delegation to explorer, per-work-item session discovery.

### Changed
- Model catalog guidance: use `meridian mars models list`, not old `meridian models list`.

## [0.0.30] - 2026-04-25

### Changed
- `meridian-spawn` skill: background waits now taught as pending-set barriers, not per-spawn immediate waits. Explicitly says do not poll constantly, prefer sparse 10-minute shell polling, and keep one live wait session instead of reissuing waits.

## [0.0.29] - 2026-04-24

### Added
- `meridian-spawn` skill: "Steering a Running Spawn" section — teaches inject-before-cancel pattern so agents send course corrections instead of killing spawns.

### Changed
- `meridian-default-orchestrator`, `meridian-subagent`: broaden disallowed git commands — block `checkout`, `switch`, `stash` (not just `checkout --`).

## [0.0.28] - 2026-04-24

### Added
- `md-validation` skill — teaches agents `meridian kg` (link topology, broken link checking) and `meridian mermaid check` (diagram validation). Loaded by doc-facing agents.

## [0.0.26] - 2026-04-21

### Added
- `AGENTS.md` and `CLAUDE.md` — project instructions from dev-workflow.

### Changed
- `meridian-cli` skill: `$MERIDIAN_CHAT_ID` semantics corrected — top-level primary session id at root of chat tree, not parent. Fixed in prose, env-var table, sessions section. `session log <ref>` expanded: covers chat id / spawn id / harness session id; `--file path/to/session.jsonl` documented as separate invocation form; fallback resolution noted.
- `meridian-spawn` skill: new `--from` section. Covers `<spawn-id>` for predecessor reasoning and `$MERIDIAN_CHAT_ID` for top-level primary conversation. Examples show env-var paired with `-f` files (framing vs scope discipline).
- Context backend migration: `work_dir`/`fs_dir` → `work`/`kb`. All skills now use `meridian work current` and `meridian context kb` instead of old field names or env vars.
- `meridian-cli/SKILL.md`: context query section rewritten — documents `meridian context work`, `meridian context kb`, `meridian context work.archive`. Removed stale `work_dir`/`fs_dir`/`repo_root`/`state_root`/`depth`/`context_roots` field list.
- `meridian-spawn/SKILL.md`: shared filesystem section uses new query commands. `-f` now documented as accepting folders (tree listing) plus files (full content) — folder-for-map, file-for-content pattern.
- `meridian-work-coordination/SKILL.md`: artifact placement uses `work`/`kb` vocabulary with query commands.
- `meridian-cli/resources/debugging.md`: removed `$MERIDIAN_FS_DIR` env var refs — replaced with `meridian context kb` query.
- `agent-creator`: removed `$MERIDIAN_WORK_DIR` env var refs from SKILL.md, example-profiles.md, anti-patterns.md.
- `meridian-prompter` dep switched to `local-dependencies` — expects sibling checkout.
- `meridian-spawn/SKILL.md`: teach `--bg` + single `wait` pattern for parallel spawns. Old pattern (harness-level `run_in_background` per spawn) caused N notifications and N partial summaries — token waste. New pattern: launch with `--bg`, single `wait` for all, one summary. Documents 30-minute wait checkpoint.

## [0.0.21] - 2026-04-18

### Changed
- Skills trimmed for conciseness — context query model uses `meridian context` / `meridian work current` instead of env vars.
- `meridian-cli`: diagnostics tables moved to `resources/debugging.md`, Mars section removed (use `--help`), Resources section added, Context Query section trimmed.
- `meridian-spawn`: inject docs trimmed (1 line), prompt examples simplified.
- `meridian-work-coordination`: artifact placement updated for context query pattern.


## [0.0.19] - 2026-04-17

### Added
- `shared-workspace` skill: moved from `meridian-dev-workflow`. Multi-agent safety for shared repos — orientation on active work, rules for not destroying other actors' uncommitted changes, staging discipline. Base agents and dev-workflow agents both need it.

## [0.0.18] - 2026-04-17

### Changed
- `@meridian-default-orchestrator` and `@meridian-subagent`: comprehensive `disallowed-tools` hardening. Block `ScheduleWakeup`, `Cron*`, `PushNotification`, `RemoteTrigger`, `EnterPlanMode`, `ExitPlanMode`, `EnterWorktree`, `ExitWorktree`, `NotebookEdit`. Keep `LSP` and `Monitor` available. Orchestrator keeps `Task*` and `AskUserQuestion`.

## [0.0.17] - 2026-04-16

### Changed
- `meridian-cli/SKILL.md`: add `finalizing` to spawn lifecycle ("queued → running → finalizing → terminal"). Teach `finalizing` as transient/non-terminal so agents stop treating it as stuck. Failure-mode table: drop `orphan_stale_harness` (deleted upstream), add `orphan_finalization` row, rename `missing_wrapper_pid`/`missing_worker_pid` → `missing_runner_pid`.
- `meridian-cli/resources/configuration.md`: drop `defaults.agent` and `defaults.primary_agent` rows (both removed upstream). Teach profile-less spawn default when no `-a`. Add `primary.*` namespace section for primary-session knobs. Add `defaults.harness` row. Bump `timeouts.wait_minutes` default 30 → 120. Tighten resolution-order list to match live precedence; add per-field-override note.
- `meridian-cli/resources/debugging.md`: teach that `finalizing` is not stuck, give the reconciliation path to `orphan_finalization`, note `report.md` may still hold useful content after abandonment.
- `meridian-spawn/resources/advanced-commands.md`: remove `meridian spawn report create` examples (subcommand deleted upstream). Fix `report show` example to positional form. Add explanatory note that reports are written by the spawned agent itself at end-of-run.
- `meridian-spawn/SKILL.md`: Parallel Spawns section names the concrete Claude Code mechanism — `run_in_background: true` Bash tool parameter. Prior text said "use your harness's native background execution" abstractly; example-less direction didn't map cleanly to the specific tool agents actually have. Concrete syntax for Claude Code; pointer to "equivalent mechanisms" for other harnesses.
- `agent-creator` and `skill-creator`: "dial back aggressive language" guidance now more precise. Prefer ordinary framing by default, but keep load-bearing negatives when they carry a real boundary with reasoning. Warn against blind rewrite sweeps that strip every `must`/`never`.

## [0.0.14] - 2026-04-10

### Fixed
- `meridian-cli/resources/mars-toml-reference.md`: "Item Filtering" section claimed `agents`/`skills` and `exclude` could combine ("Both: `agents`/`skills` defines the set, `exclude` removes from it"). Wrong — per mars source, `FilterConfig::to_mode()` makes filter modes mutually exclusive. When both are set, `exclude` is silently dropped. Rewrote the section to document the actual precedence order and the mutual-exclusion rule. Sent an agent down a rabbit hole this session (see `meridian-dev-workflow/CHANGELOG.md` `0.0.16` entry).

## [0.0.13] - 2026-04-10

### Added
- `CHANGELOG.md`. Keep a Changelog format, caveman style.

### Changed
- Git URLs moved `haowjy/` → `meridian-flow/` org.
