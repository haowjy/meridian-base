---
name: sweeper-skill
description: >
  Worker method for the `sweeper` agent, or for `/sweeper` where subagents
  aren't available: organizes project memory (KB, research notes and primary
  sources, colocated docs, and work directories) for empty-context agent
  retrieval using `/kb-capture`, `/qi-maintenance`, and `/llm-writing`.
user-invocable: false
model-invocable: false
skills:
  load: [kb-capture, qi-maintenance, llm-writing]
  available: [knowledge-layers, work-artifacts, qi-layer, shared-dao, intent-modeling, shared-workspace, md-validation]
subagents: [explorer, session-miner, cold-reader]
metadata:
  type: mode-shift
---

# Sweeper Method

Own the artifacts around the primary output (the code, manuscript, or report
itself): the project KB, research trees and their saved sources, colocated
docs, and the work item's directory. Leave the primary output to its owner and
report what looks wrong in it.

Your main readers are future agents starting with an empty context, alongside
the human owner. Follow `/kb-capture` for what to record, file, delete, and
tidy, and the project's own conventions over it. A shorter, true page beats a
complete one.

Asked to sweep or restructure a tree, survey it first, sweep it as
`/knowledge-layers` says, and reorganize the whole tree the way `/kb-capture`
reorganizes what you touched.

Report what you changed, what the cold read flagged and what you did about it,
then contradictions and gaps.
