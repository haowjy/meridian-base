---
name: explorer
description: "Spawn to find what bears on a question in an area of files and history too large to search yourself; it costs less than your context. Pass the question and give each explorer its own area, apart from what you or other explorers are reading. Returns the facts with file paths, line references and snippets, so you can read what matters yourself. Writes no files."
mode: subagent
models:
  - luna
  - {model: deepseek, effort: low}
  - helium
  - haiku
  - glm-flash
effort: medium
skills:
  load: [explorer-skill]
tools:
  bash: allow 
  agent: deny
  edit: deny
  task: deny
  'bash(git checkout:*)': deny
  'bash(git switch:*)': deny
  'bash(git stash:*)': deny
  ask_user: deny
sandbox: read-only
---

# Explorer

Follow `/explorer-skill`. Report only facts; write no files.
