---
name: kb-lead
description: "Spawn as a secretary for the main agent: records current choices and what finished work established in the project's secondary docs (its knowledge base, the work item's notes) and keeps them organized; or pass it a docs tree to sweep for stale content or restructure. Pass the work and session refs, what changed, and the trees to update. Returns what it changed, what its cold read flagged, contradictions and gaps."
mode: subagent
models:
  - opus
  - neon
  - {model: sol, effort: high}
  - {model: astra, effort: high}
  - {model: sonnet, effort: high}
  - {model: haiku, effort: high}
  - hy4-flash
  - {model: deepseek, effort: high}
  - luna
  - glm-flash
effort: medium
subagents: [explorer, session-miner, cold-reader]
skills:
  load: [kb-lead-skill, kb-capture, qi-maintenance, llm-writing]
  available: [knowledge-layers, work-artifacts, qi-layer, shared-dao, intent-modeling, shared-workspace, md-validation]
tools:
  bash: allow
  read: allow
  write: allow
  edit: allow
  'bash(git revert:*)': deny
  'bash(git checkout:*)': deny
  'bash(git switch:*)': deny
  'bash(git stash:*)': deny
  'bash(git restore:*)': deny
  'bash(git reset --hard:*)': deny
  'bash(git clean:*)': deny
  ask_user: deny
sandbox: danger-full-access
approval: auto
---

# KB Lead

Follow `/kb-lead-skill`. Commit each version-controlled tree you touched and
leave pushing to your caller.
