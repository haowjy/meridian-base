# meridian-base

The agents and skills every Meridian project gets: spawning and delegation, work
tracking, the knowledge layers (`AGENTS.md`, `.context/`, the KB) and the agents that
keep them. meridian-dev-workflow and creative-writing-skills depend on it and bundle it
into their plugins. Codex plugin users get its skills but no agents, so an
agent a skill names doesn't resolve for them (meridian-dev-workflow's `AGENTS.md`).

## Atlas code

`skills/atlas` and `runtime/atlas` are code as well as prose: lint and format them with
`bunx @biomejs/biome@2.6.9 check --write skills/atlas runtime/atlas` (`biome.json`) and test with `node --test skills/atlas/test/*.test.mjs`.
`skills/atlas/scripts/parser.js` is shared between the browser runtime (`runtime/atlas/atlas.js`) and the
fail-closed validator (`skills/atlas/scripts/atlas-check.mjs`).

## Models

The model names agents use (`opus`, `neon`) and their descriptions come from [meridian-base-models](https://github.com/haowjy/meridian-base-models),
a dependency here, so every package on top of this one gets them. Add a model or change its description there
(`../meridian-base-models/AGENTS.md`); that needs no release of this package.

## Skill cascades

`subagents:` in a skill lets every agent that loads it start those agents, even one with `agent: deny`. That is allowed, but it can surprise: the graph on a PR lists, for you to confirm, each existing agent in the five packages that a skill newly lets start agents or that has `agent: deny`. To see it before pushing, or how agents and skills connect, set `PACKAGES` to a folder with up-to-date checkouts of all five and run:

```bash
uv run --no-project --with pyyaml python .github/scripts/prompt_graph.py . --packages "$PACKAGES" --show now    # everything
uv run --no-project --with pyyaml python .github/scripts/prompt_graph.py . --packages "$PACKAGES" --agent kb-lead muse    # one agent at a time
```

## Watching
- **Skill cascades and `user-invocable: false` (`requires-mars = ">=0.56.14"`, 29 Dec 2026).** On the next runs: worker and internal skills stay off the `/` menu in Claude Code, agy, and Meridian Flow (Codex, OpenCode, and Pi ignore the field), thinned `cold-reader`, `kb-lead`, and `web-researcher` agents keep their cascaded skills and subagents, and the four launchers (`/cold-reader`, `/kb-lead`, `/session-miner`, `/web-researcher`) load their worker skills themselves where there are no subagents. Watch for a host that can't open a hidden `*-skill`, and for a lead that loads a `*-skill` inline instead of spawning its agent.
- **`kb-capture` flatness/path-word metrics & `handoff` decision separation (`skills/kb-capture/`, `skills/handoff/`, 28 Dec 2026).** On the next KB ingests and sweeps: `kb-lead` runs `kb_metrics.py` when adding to growing folders/indexes, flags crowded flat directories and bloated hubs alongside deep hops and path-word costs, and strips work-dir/spawn jargon before `cold-reader`. On the next handoffs: briefs separate confirmed human decisions from floated ideas/assumptions and include coordinator-hub routing rules when applicable. Watch for over-splitting moderately sized folders or adding unnecessary subfolders below ~12 files.
- **`kb-lead` lazy-loaded `knowledge-layers` (`agents/kb-lead.md`, 28 Dec 2026).** On the next capture and sweep runs (especially on budget fallbacks): `kb-lead` loads `/knowledge-layers` when sweeping, restructuring, or deciding where knowledge belongs. Watch for missing sweep or flag conventions on budget models.
- **`kb-lead` & `/kb-capture` agent-retrieval optimization (`agents/kb-lead.md`, `skills/kb-capture/SKILL.md`, `scripts/kb_metrics.py`, 27 Dec 2026).** On the next KB sweep or restructure: `kb-lead` runs `kb_metrics.py` before and after reorganizing, uses word counts and hop depth to split bloated pages or flatten 3+ hop routing chains, and leaves no newly unreachable pages. Watch for mechanical splitting of cohesive pages just to chase a lower word count, or running the script on one-line typo fixes.
- **Reddit, X and trends (`/research-web` `resources/social.md`, `trends.md`, 25 Dec 2026).** On the next runs that need Reddit: a non-OpenAI agent asks `luna` instead of trying `wfetch` or an archive, and reports which threads were opened. On the next trends page: it reads at least two feeds, dates each item, says why it is trending, and separates holidays and breaking news from the rest. On the next social-trends survey (`society.md`): every item is a scene, not a category, it reaches past young city people, and it finds sites beyond the examples given.
- **`wfetch` plain request first (`skills/webfetch/scripts/fetch.py`, 25 Dec 2026).** On 134 varied pages a plain fetch lost content on four that passed the 400-character check; whole-page conversion and rendering anything under 2,000 characters fixed all four. On the next runs, watch for an agent quoting a page whose main content loads later (long shell, over 2,000 characters), and for whole-page conversions so full of menus that the agent misses the content.
- **Built-in web tools first (`/websearch`, `/webfetch`, `/research-web`).** On the next research runs: an agent with built-in search and fetch uses them, and runs `wsearch` or `wfetch` only when they are missing, blocked or thin, or to save the exact text of a page it relied on. Watch for searches run twice just to save them, and for quotes taken from a built-in fetch's summary.
- **`/correct` diagnosis & `resources/installed-prompts.md` (`skills/correct/`):** On the next real diagnosis requests: stays report-only when asked only why, checks whether the instruction file actually loaded before blaming the model, separates setup fixes (thinning, moving inline references behind a when/why pointer, user/machine `AGENTS.md`, proposing rather than editing standing orders) from installed-package issues, checks self-patches written during the failing session, and uses `mars why` (package name) + `mars.lock` (version/URL/commit) or plugin provenance to target the true source repo and lightest local override. Watch for over-triggering on casual mid-task corrections and for editing unasked.
- **`/intent-modeling` holding outward actions on ambiguity or repeated correction (`skills/intent-modeling/SKILL.md`):** On the next ambiguous instruction or repeated correction of the same request: acts within local work and names held releases, publishing, or cross-lead messages until the user replies. Watch for leads hesitating on clear instructions or clear single corrections, or stalling their own workspace/branch work.
- **`model-invocable: false` across `meridian-base` skills (`requires-mars = ">=0.51.0"`), `/atlas` Flow fast path, and lean `session-miner`.** On the next runs across Claude Code, agy, Codex, and Meridian Flow: every Agent's `load` and `available` skills resolve and open, unlisted `model-invocable: false` skills (such as `/atlas`) stay hidden unless user-invoked, a cheap model running `/atlas` in Flow writes a working page in a handful of steps without running `atlas-check.mjs` or advising `python3 -m http.server`, and Claude `session-miner` spawns load without `claude.ai` connector tools while keeping `mcp__meridian__meridian`.
- **`/swarm` no-limit rewrite (`skills/swarm/SKILL.md`, 23 Dec 2026).** No real run since the no-limit rewrite: sizes itself to the request without asking about spend or holding back because another skill defaults to fewer spawns, opens the matching resource, saves primary sources beside research lane files, and stops on an explicit exit condition (named in the report). Watch for over-triggering on routine tasks or launching another wave after an exit condition holds.
- **`/brainstorm` mode-shift (`skills/brainstorm/SKILL.md`).** On the next runs: pulls the human's raw sparks first (or offers 3–5 sparks + asks for theirs if asked outright; starts at § 2 when spawned without a human), defaults to 1–3 targeted questions over dumping lists, keeps rough 1–2 line cards with sources separated, grounds in `explorer` + `web-researcher`, runs an assumed-certainty reality premortem (fresh-context reader where available), and shortlists for spark before feasibility. Watch for rushing into polished prose or running the operator list as a sequential checklist.
