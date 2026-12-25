# meridian-base

The agents and skills every Meridian project gets: spawning and delegation, work
tracking, the knowledge layers (`AGENTS.md`, `.context/`, the KB) and the agents that
keep them. meridian-dev-workflow and creative-writing-skills depend on it and bundle it
into their plugins. Codex and OpenCode plugin users get its skills but no agents, so an
agent a skill names doesn't resolve for them (meridian-dev-workflow's `AGENTS.md`).

## Atlas code

`skills/atlas` and `runtime/atlas` are code as well as prose: lint and format them with
`bunx @biomejs/biome@2.6.9 check --write skills/atlas runtime/atlas` (`biome.json`; `assets/atlas/vendor/` is
third-party and excluded) and test with `node --test skills/atlas/test/*.test.mjs`.
`skills/atlas/scripts/parser.js` is shared between the browser runtime (`runtime/atlas/atlas.js`) and the
fail-closed validator (`skills/atlas/scripts/atlas-check.mjs`).

## Models

The model names agents use (`opus`, `neon`) and their descriptions come from [meridian-base-models](https://github.com/haowjy/meridian-base-models),
a dependency here, so every package on top of this one gets them. Add a model or change its description there
(`../meridian-base-models/AGENTS.md`); that needs no release of this package.

## Watching
- **`/correct` diagnosis & `resources/installed-prompts.md` (`skills/correct/`):** On the next real diagnosis requests: stays report-only when asked only why, checks whether the instruction file actually loaded before blaming the model, separates setup fixes (thinning, moving inline references behind a when/why pointer, user/machine `AGENTS.md`, proposing rather than editing standing orders) from installed-package issues, checks self-patches written during the failing session, and uses `mars why` (package name) + `mars.lock` (version/URL/commit) or plugin provenance to target the true source repo and lightest local override. Watch for over-triggering on casual mid-task corrections and for editing unasked.
- **`/intent-modeling` holding outward actions on ambiguity or repeated correction (`skills/intent-modeling/SKILL.md`):** On the next ambiguous instruction or repeated correction of the same request: acts within local work and names held releases, publishing, or cross-lead messages until the user replies. Watch for leads hesitating on clear instructions or clear single corrections, or stalling their own workspace/branch work.
- **`model-invocable: false` across `meridian-base` skills (`requires-mars = ">=0.51.0"`), `/atlas` Flow fast path, and lean `session-miner`.** On the next runs across Claude Code, agy, Codex, and Meridian Flow: every Agent's `load` and `available` skills resolve and open, unlisted `model-invocable: false` skills (such as `/atlas`) stay hidden unless user-invoked, a cheap model running `/atlas` in Flow writes a working page in a handful of steps without running `atlas-check.mjs` or advising `python3 -m http.server`, and Claude `session-miner` spawns load without `claude.ai` connector tools while keeping `mcp__meridian__meridian`.
- **Opus 5.6 and Sonnet 5.6 live under `opus` and `sonnet` (`mars.toml`, keeping `default_effort = "high"` on both).** On the next runs on `opus` (5.6): watch for over-testing, overcaution or treating other agents' warnings as hard rules, silent task substitution, CB-2/cryptanalysis/`frontier_llm` classifier hits, and whether `high` effort stays worth the cost over `medium`. On the next runs on `sonnet` (5.6): watch for unasked edits/questions on docs or office work and whether `high` adds unnecessary tool cost over `medium`.
- **Recording where people are now (`/knowledge-layers` § Write Where People Are Now).** On the next KB, `.context/` and
  work-directory updates: a "maybe" stays a maybe, a changed mind rewrites or deletes the line, one reaction doesn't become
  a general rule, and a `cold-reader` reads added or rewritten pages but isn't spawned for a one-line change.
- **Conversational bleed that reads smoothly (`/llm-writing` § Conversational Bleed, `cold-reader`).** On the next
  cold reads of real pages: the second pass reports sentences that defend a setup or argue with nobody, and the lead
  rejects the flags on reasons that do change what the reader does. On three old files with known bad lines, the
  stall-only read caught none and the two-pass read at least two of three on each run (`hy4-flash`). Watch for long
  reports that bury the real findings, and for leads cutting useful reasons.
- **`/swarm` mode-shift (`skills/swarm/SKILL.md` and `resources/{research,megaswarm,competing,code}.md`).** On the next runs where `/swarm` activates (user-invoked or on parallel coverage, races, gauntlets, or exploration): it proposes staying single-agent (or splitting out only independent pieces) when work is sequential, writes a coverage ledger with explicit output paths before spawning, dispatches each wave in one turn without redoing delegated lanes, opens the matching resource (`research.md`, `megaswarm.md`, `competing.md`, `code.md`), saves primary sources beside research lane files, sends unsupported lane claims back to the same worker once before marking a gap, writes the consolidated report to a file with links back to lanes and primary sources, sizes itself to the request without asking about spend or holding back because another skill defaults to fewer spawns (falling back to successive compressed waves where no sub-lead can spawn), and runs one independent verification pass before finishing. Watch for over-triggering on routine tasks, skipping resources on research or megaswarm runs, or another wave launched after an exit condition holds (done, decided, dry, blocked, stuck); the report names the condition that ended it.
- **`/first-principles` mode-shift (`skills/first-principles/SKILL.md`).** On the next runs where the user invokes `/first-principles` or a lead loads it on a stuck or inherited problem: it sweeps primary sources, history (`session-miner`), and references without going silent, separates verified facts from deliberate human choices and inherited assumptions/copied analogies, contrasts against a ground-up minimum, and converges in dialogue on the reframed problem(s) and cheapest falsifying test. Watch for performative worksheet bloat (listing trivial facts/assumptions) and for over-triggering on routine decisions.
- **`/brainstorm` mode-shift (`skills/brainstorm/SKILL.md`).** On the next runs where the user invokes `/brainstorm` or a lead loads it to open a creative or problem space: it pulls the human's raw sparks before pitching (or offers 3–5 sparks + asks for theirs in the same turn if asked outright, and starts at § 2 when spawned without a human), defaults to 1–3 targeted questions over dumping lists, keeps rough 1–2 line cards with sources separated rather than polished treatments, grounds in both existing durable docs (`explorer`) and real-world texture (`web-researcher`), uses concrete divergence operators when asked to diverge, runs an assumed-certainty reality premortem (fresh-context `cold-reader` or domain blind reader on the bare pitch where available) and proposes dropping broken assumptions instead of patching them, and shortlists for spark before screening for feasibility. Watch for rushing into polished prose, skipping human-first elicitation, or treating the operator list as a checklist to run sequentially.
- **Gemini Helium replacing Hydrogen (meridian-base-models, agents across packages; released 2026-12-18).** On the next `routine-coder` runs on `helium`: scoped edits hold without regressions. When a research agent (`web-researcher`, `source-researcher`, `creative-researcher`) falls back to `helium`: sources aren't mixed up and searches aren't skipped.
- **Speed/cost warnings removed from `opus`, `grok`, and `kimi` (meridian-base-models).** On the next lead runs: leads keep `opus`, `grok`, or `kimi` when configured as an agent's default instead of swapping them for speed.
- **Project conventions and deferred work (`/knowledge-layers`, `/qi-maintenance`, `/qi-layer`).** On the next runs in repos with their own layout (such as GitHub issues for deferred work, `CLAUDE.md`, or a KB decision register): agents put deferred work where the project keeps it instead of creating `.context/TODO` or `FUTURE`, edit existing `CLAUDE.md` / colocated docs, and follow the tree's own conventions.
- **Recurring-mistakes KB log (`kb-lead`, `/correct`, `/knowledge-layers` `resources/recurring-mistakes.md`).** On the next `kb-lead` captures where work or sessions show recurring rework or corrections (in any area): it writes each mistake generally with session IDs and models, offers a fix once it keeps recurring rather than applying one unasked, and deletes the entry once the fix lands. On the next `/correct` sweep, it checks the log if present.
- **kb-lead captures (`/kb-capture`, `agents/kb-lead.md`, `/work-artifacts`).** On the next `kb-lead` captures: it records what holds now rather than waiting for work to be final, deletes or rewrites pages the project now contradicts, reorganizes what it touches and writes in plain words, fixes the work and the docs beside it when sure and reports when not (in code, only in the checkout its brief names), tidies the work item for a cold reader and lists those changes, and a `cold-reader` reads every page it added to or rewrote.
- **Running spawns (`/work-artifacts`).** On the next lead runs that delegate: scope added while a spawn runs reaches it as a message, not only in the work directory.
- **Briefs written through the shell (meridian-cli spawn guidance, "Delegate with" bullet).** On the next lead runs that write briefs from a shell: they use a file tool or `<<'EOF'`, and no backticked command runs while a brief is written. The rule lives in meridian-cli's `spawn_guidance.py`, not this package.
- **Model corrections mid-run (machine `~/AGENTS.md`, "Running spawns").** On the next run where Jimmy names a model while spawns run: the lead applies it from the next spawn and lets running ones finish, and reruns only when he says to. Watch for a lead asking every time instead of rerunning on an explicit "run it on X".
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
- **The KB records why (`/knowledge-layers` The KB Records Why).** The
  agent asked against a recorded choice showed; on the next kb-lead
  captures: pages state the behavior with its reason, carry no decision IDs
  or bare rejected-option lists, and options the human floated stay in the
  work directory; kb-lead opens the passages session-miner points to rather
  than working from its notes.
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
- **`/handoff` ends with a launch command, muse's too.** Leads showed it;
  on the next muse handoff: muse reads Meridian's handoff launch guidance
  and prints the full command, not only the brief's path.
- **session-miner off the usual path (`session-miner`).** Verbatim quotes,
  cursors and listing unsearched sessions showed; on a run without
  Meridian: it finds the harness's transcript files and gives file and
  line. On the next run on Pi: it loads `sessions__meridian` through
  `meridian skills` and its cursors carry no stray `--tools`.
- **Atlas unified CDN runtime (`skills/atlas/SKILL.md`, `runtime/atlas/atlas.js`, `skills/atlas/scripts/atlas-check.mjs`).** On the next `/atlas` runs: agents write a single Markdown-in-HTML file using the CDN boilerplate and compact directives (`::: graph`, `::: chart`, `::: mindmap`, `::: compare`, `::: shot`), validate it with `atlas-check.mjs`, and never copy JS/CSS boilerplate into output folders.
- **Shared research method (`/research-web`, moved here from meridian-dev-workflow on 16 Dec 2026).** `web-researcher`, `browser` and `creative-researcher` all load it, and `creative-research` builds on it. On the next literature reviews and forum searches: the researcher opens the matching resource before its first search, labels each source `snippet`/`abstract`/`full`/`blocked`, walks citations when a key allows, and reports a missing key or a wall instead of silently dropping that part. On the next question about a model or a prompting technique: it opens `resources/model-behavior.md`, searches past the vendor's own guide, and says which claims rest on one vendor or one person. It saves raw page and search text to `sources/` with `wfetch` and `wsearch` instead of retyping it, and its quotes match that text. `luna` is off `web-researcher`'s list because it answered from search snippets without opening a page: 5 of 6 `web-prompt-researcher` runs at medium effort, and 8 of 33 `web-researcher` runs at high on one machine. Add it back only when a newer one opens its sources. Watch for `deepseek`, now first, doing the same, for weaker models skipping the resources, and for the resources being opened on simple factual lookups.
- **Searching before answering (`/explore-and-engage`).** Leads recommended designs and
  stated outside facts from memory, then searched only once Jimmy asked whether they had
  looked (other tools, current model strengths, papers, the project's own rules). On the
  next design or recommendation from a lead: it looks at how others solve the problem and
  checks outside facts before recommending, and doesn't web-search for questions the
  project's own code or docs answer.
