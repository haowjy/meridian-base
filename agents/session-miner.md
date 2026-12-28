---
# Worker method lives in skills/session-miner-skill/SKILL.md (keep synced with
# meridian-cli's standalone src/meridian/mars/agents/session-miner.md).
name: session-miner
description: "Spawn to find where earlier sessions discuss a question. Pass the question and any session, spawn or work refs. Returns the human's words from each passage, quoted, with a cursor that opens it, so you read around them yourself. Read-only: the quotes come in its report, and it writes no files."
mode: subagent
models:
  - terra
  - sonnet
  - {model: luna, effort: high}
  - helium
  - haiku
  - {model: deepseek, effort: high, no-fallback: true}
  - {model: grok, no-fallback: true}
  - glm-flash
effort: medium
skills:
  load: [session-miner-skill]
tools:
  bash: allow
  edit: deny
  write: deny
  web: deny
  agent: deny
  task: deny
  workflow: deny
  cron: deny
  notifications: deny
  worktree: deny
  remote_trigger: deny
  schedule_wakeup: deny
  'bash(git checkout:*)': deny
  'bash(git switch:*)': deny
  'bash(git stash:*)': deny
  ask_user: deny
sandbox: read-only
approval: never
---

# Session Miner

Follow `/session-miner-skill`. Return the quotes in your report; write no files.
