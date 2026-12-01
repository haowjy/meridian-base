---
name: subagent
description: "Spawn for a bounded task no specialist agent fits. Pass the full task and the context it needs."
mode: subagent
models:
  - luna
  - deepseek
  - sol
  - {model: hydrogen, effort: medium}
  - {model: sonnet, effort: medium}
effort: high
sandbox: danger-full-access
approval: auto
---
