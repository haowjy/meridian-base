# meridian-base

Core coordination primitives for [Meridian](https://github.com/haowjy/meridian-cli).
Shared execution, exploration, and knowledge-maintenance agents, plus
runtime-independent skills for planning, documenting, reviewing, and preserving
work.

## What You Get

Shared workers and generic coordination guidance for workflows such as:

- breaking work into bounded tasks and delegating them in parallel,
- keeping findings and decisions in a work directory, and
- reading past sessions for missing context.

Each runtime supplies the operations behind those capabilities. The agents and
skills below teach the judgment that carries across runtimes.

## Agents

Each agent's `description` says when to spawn it, what to pass, and what comes back. What it does lives in its body and in this table.

| Agent | Model | Purpose |
|---|---|---|
| `subagent` | luna | General-purpose worker for a bounded task no specialist fits |
| `explorer` | luna | Read-only facts from a project's files and git history |
| `session-miner` | luna | Where past conversations discuss a question, for the caller to read |
| `web-researcher` | deepseek | External facts: library docs, upstream issues, changelogs, papers, forums, model behavior |
| `kb-lead` | opus | Writes durable knowledge to `.context/`, the KB, and `docs/` from the work; sweeps and restructures docs trees; deletes stale and misplaced docs; commits each repo it touches without pushing |
| `cold-reader` | hy4-flash | Reads text meant to outlive the work as a reader who wasn't there; reports where that reader stalls, edits nothing |

These are profile defaults. Ordered alternatives and effort settings live in
`agents/*.md`; the model aliases they name are below.

## Models

The model aliases in `mars.toml`. Each alias resolves to the newest model in
its family, or to the model it pins. Agents pick models from these
descriptions, which `meridian mars models aliases` prints; this table is
generated from them with `uv run scripts/models_table.py`.

<!-- models-table:start -->
| Alias | Description |
|---|---|
| `astra` | Persistent and fast toward a result it can check, with a strong visual and spatial sense. |
| `deepseek` | Cheap; good at bounded repo changes and bulk drafting. |
| `fable` | The deepest judgment on whether a design is right at all. Slowest, and heavy on tokens. |
| `glm` | Open-weight; strong at fiction and roleplay over long sessions and at backend, repo-scale coding, middling at frontend UI and design taste. |
| `glm-flash` | Cheapest open-weight worker: bounded searches, summaries and tool loops. |
| `grok` | Long-horizon coding and knowledge work. |
| `haiku` | Summaries, classification, notes and light parallel subagents. |
| `helium` | Fast, cheap worker for agentic coding, UI builds and tool loops. |
| `hy4-flash` | Fast and cheap at short-context prose: cold reads and drafting. |
| `kimi` | Long coding and research over large inputs; good at frontend. |
| `luna` | Cheap general worker for bounded implementation, exploration and summaries. |
| `muse` | Coding and computer use on simpler and UI tasks. |
| `neon` | Fast and literal, with structural judgment on par with opus. |
| `opus` | Careful, with strong taste, design judgment, and visual/spatial reading; fits new work into what is already there. |
| `sol` | Brute strength on long, hard technical work and math. |
| `sonnet` | Daily implementation, frontend polish, documents and bounded review. |
| `terra` | Fast computer use and clear technical writing. |
<!-- models-table:end -->

## Skills

**Coordination and work state**

| Skill | What it covers |
|---|---|
| `work-artifacts` | The work directory as current state that survives compaction and reaches other agents |
| `shared-workspace` | Working safely in a checkout that holds other agents' changes |
| `handoff` | Starting a new interactive lead on a piece of work, or moving your own work to a fresh session: its opening brief and pre-phase checks |
| `zoom-out` | Orienting in an unfamiliar area with parallel explorers and one synthesized map |
| `swarm` | Fanning independent work out to parallel workers in capped waves with explicit outputs, evidence gates, and independent verification (with resources for research, megaswarms, competing hypotheses/races, and code) |

**Thinking with the human**

| Skill | What it covers |
|---|---|
| `intent-modeling` | Separating what the human said from what they meant |
| `explore-and-engage` | Sharing your read while investigating instead of going silent |
| `brainstorm` | Opening an unclear creative or problem space with the human: raw sparks first, divergence past defaults, reality premortem (scrap over patch), and two-stage selection |
| `grill` | Stress-testing a chosen plan or direction by walking down its decision tree |
| `first-principles` | Sweeping all sources and references to separate verified facts from inherited assumptions and copied analogies, finding the real goal and ground-up minimum, and working through the foundational issues with the user |
| `shared-dao` | One name per concept, settled early, recorded in vocab files |
| `correct` | A user-invoked fix for a mistake agents keep making: finds what led the agent there and fixes the project's docs or code; a cause in an installed prompt becomes a note for its owner. Adapted from [pstack](https://github.com/backnotprop/pstack)'s `/correct` (MIT) |

**Writing and knowledge**

| Skill | What it covers |
|---|---|
| `llm-writing` | Writing for the reader and cutting default LLM phrasing |
| `atlas` | Browsable HTML reports, visual walkthroughs, explanations, and relationship maps of anything: single-file Markdown-in-HTML pages rendered by a CDN runtime (interactive graphs, charts, mind maps, annotated screenshots, comparisons), a fail-closed page checker, durable Markdown atlases, and a screenshot-region capture script |
| `knowledge-layers` | Where knowledge lives: AGENTS.md, `.context/`, KB, `docs/`, work directories |
| `qi-layer` | Keeping AGENTS.md and `.context/` minimal and load-bearing |
| `qi-maintenance` | Keeping colocated docs true after source changes |
| `md-validation` | Checking markdown links and Mermaid diagrams |

**Research**

| Skill | What it covers |
|---|---|
| `research-web` | Gathering external facts that may postdate training data, with advice for papers and for forums and social platforms |
| `websearch` | Shell web search (`wsearch`) through a SearXNG server, with optional keyed engines and hosted search APIs |
| `webfetch` | Shell page fetch (`wfetch`) that renders JavaScript and escalates past blocks, with optional browser, FlareSolverr, Jina and hosted backups |

## Install Into a Project

```bash
meridian mars init
meridian mars add @meridian-flow/meridian-base
meridian mars sync
```

If `mars.toml` already exists, you can skip `meridian mars init`.

## Layout

```
agents/*.md              # Agent profiles (YAML frontmatter + markdown)
skills/*/SKILL.md        # Skills (with optional resources/ subdirectory)
```

Mars discovers these by layout; `mars.toml` does not list them.

## See Also

- [meridian-cli](https://github.com/haowjy/meridian-cli) — the Meridian coordination engine
- [meridian-dev-workflow](https://github.com/meridian-flow/meridian-dev-workflow) — opinionated dev team built on top of this base
