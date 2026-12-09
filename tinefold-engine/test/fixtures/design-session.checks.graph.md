# graph.md: AI-Driven Brainstorming Tool

Exported from Tinefold by code, with no model in the loop. Format: tinefold-graph v1.
Source: brainstorm `design-session`, event 24, problem version 2.

## Goal
AI-driven brainstorming tool for IT/software problems, AND-OR graph, user controls selection. No backend: runs in the browser, stores each graph as a document plus an event log, and calls LLM providers directly with per-stage overrides.

## Context
Comments (later ones win):
- Later open source; others attach own models for classify, describe, plan

Answers:
- none

Assumptions (made by the model while planning; correct them if wrong):
- none

Questions nobody answered (ask a person, do not guess):
- none

## Summary
| Nodes | With a check | Check unresolved | Open decisions | Waves |
|---|---|---|---|---|
| 8 | 2 | 6 | 4 | 1 |

## How to run
1. Run the nodes wave by wave, in the order under Run order. Nodes in one wave do not depend on each other: give each its own subagent, with only its node, the Goal and the Context.
2. A node is done only when its check passes. Take evidence in this order: a check run by code, then the node's own report, then model confidence. Keep `checks.md` with one row per node: pass, fail or unresolved, and the path to the evidence.
3. A check marked unresolved stays unresolved. Do the node's work, report what was done, and ask a person for the check. Never write the check yourself.
4. If a check fails, send the reason back to that node and fix that node only. After 3 failed attempts mark it blocked and move on.
5. Whatever code can compute (sort, count, merge, diff) is computed by code, not guessed.
6. Keep `progress.md` current (what ran, what passed, what is blocked), so a fresh session can resume.
7. Stop when every check passes, when only blocked or unresolved nodes are left, or when a person has to decide. Report measured results only.

## Run order
- Wave 1 (parallel): n1.1, n1.2, n1.3
- Waiting for a person: n1 (depends on an open node), n1.4 (open decision), n1.5 (open decision), n1.6 (open decision), n1.7 (open decision)

## Nodes

### n1 · AI-Driven Brainstorming Tool
- kind: join
- problem: AI-driven brainstorming tool for IT/software problems, AND-OR graph, user controls selection. No backend: runs in the browser, stores each graph as a document plus an event log, and calls LLM providers directly with per-stage overrides.
- approach: Browser-only SPA. Static site, IndexedDB, direct provider calls.
- rejected: Browser + optional thin server; Desktop shell
- depends_on: n1.1, n1.2, n1.3, n1.4, n1.5, n1.6, n1.7
- input: the outputs of n1.1, n1.2, n1.3, n1.4, n1.5, n1.6, n1.7
- output: the problem solved by combining those outputs as the approach describes, with evidence for the check
- check: A person can describe a problem, choose down to leaves, and download a document, with no server running.

### n1.1 · storage
- kind: work
- problem: How graphs and history persist.
- approach: doc + event log. One document per graph plus an append-only log.
- depends_on: none
- input: this node's problem and approach, with the Goal and Context above
- output: the problem solved as the approach describes, with evidence for the check
- check: Vitest passes for the engine with no network access.

### n1.2 · context
- kind: work
- problem: What each call is told.
- approach: full + summarize. Send everything; condense past a ceiling.
- depends_on: none
- input: this node's problem and approach, with the Goal and Context above
- output: the problem solved as the approach describes, with evidence for the check
- check: unresolved (no check written; do not invent one)

### n1.3 · contract
- kind: work
- problem: How expansions return structured output, per provider.
- approach: adapter per provider. Native structured output where available, prompted JSON as fallback.
- rejected: prompted JSON only; two-phase reason-then-extract
- depends_on: none
- input: this node's problem and approach, with the Goal and Context above
- output: the problem solved as the approach describes, with evidence for the check
- check: unresolved (no check written; do not invent one)

### n1.4 · staleness
- kind: open
- problem: Detect and mark outdated nodes.
- approach: OPEN (no option chosen; a person decides, never the agent)
- depends_on: none
- input: a decision from a person
- output: none until an option is chosen
- check: unresolved (no check written; do not invent one)

### n1.5 · canvas UI
- kind: open
- problem: Render and interact with the graph.
- approach: OPEN (no option chosen; a person decides, never the agent)
- depends_on: none
- input: a decision from a person
- output: none until an option is chosen
- check: unresolved (no check written; do not invent one)

### n1.6 · PRD generation
- kind: open
- problem: Turn decisions into a document.
- approach: OPEN (no option chosen; a person decides, never the agent)
- depends_on: none
- input: a decision from a person
- output: none until an option is chosen
- check: unresolved (no check written; do not invent one)

### n1.7 · provider registry
- kind: open
- problem: Adapters, per-stage mapping, key storage.
- approach: OPEN (no option chosen; a person decides, never the agent)
- depends_on: none
- input: a decision from a person
- output: none until an option is chosen
- check: unresolved (no check written; do not invent one)
