import type { Graph } from "../schema/graph";
import { currentRoot } from "../select/lookup";
import { memo } from "../select/memo";
import { graphName } from "../select/name";
import { assumptions, renderTree, type TreeNode } from "../select/tree";

/** Version of the graph.md layout. Bump when the rendered text changes shape. */
export const GRAPH_MD_FORMAT = "tinefold-graph v1";

/**
 * work: decided and has nothing below it (a leaf, or a chosen option that was not broken down).
 * join: decided, and its chosen option has sub-problems that must all be done first.
 * open: no option chosen and not a leaf. Nothing can run until a person decides.
 */
export type RunNodeKind = "work" | "join" | "open";

export interface RunNode {
  /** Position in the chosen path: "n1" is the root problem, "n1.2" its second sub-problem. */
  id: string;
  /** The tinefold node id ("root" for the root problem). */
  nodeId: string;
  kind: RunNodeKind;
  title: string;
  /** The problem in a sentence (for the root: the full statement). */
  problem: string;
  /** The chosen option. Absent on leaves and open problems. */
  approach?: { title: string; summary: string };
  leafReason?: string;
  /** Titles of the options that were not chosen. */
  rejected: string[];
  /** Run ids of the sub-problems this node waits for. */
  dependsOn: string[];
  /** The user's check. null = unresolved: never filled in by the export. */
  check: string | null;
  /** 1-based wave it can run in; null when it is open or waits on an open node. */
  wave: number | null;
}

export interface RunGraph {
  graphId: string;
  name: string;
  goal: string;
  rootVersion: number;
  /** seq of the last event the export saw. */
  seq: number;
  /** Depth-first, parents before children. */
  nodes: RunNode[];
  /** Run ids per wave; nodes in one wave do not depend on each other. */
  waves: string[][];
  /** Run ids that cannot run yet: open nodes and everything waiting on them. */
  blocked: string[];
  comments: string[];
  answers: { question: string; answer: string }[];
  openQuestions: string[];
  assumptions: { nodeTitle: string; text: string }[];
  stats: { nodes: number; withCheck: number; unresolvedChecks: number; open: number; waves: number };
}

/**
 * The chosen path as a run graph. Only problems become nodes: a problem is solved by its chosen
 * option, and waits for every sub-problem of that option. Unchosen options appear as `rejected`
 * titles; questions and their answers are context, not nodes. Built from renderTree(), so it is
 * exactly the path the client shows.
 */
export const runGraph = memo((g: Graph): RunGraph => {
  const tree = renderTree(g);
  const nodes: RunNode[] = [];
  const answers: RunGraph["answers"] = [];
  const openQuestions: string[] = [];

  const questions = (n: TreeNode): void => {
    for (const c of n.children) {
      if (c.kind !== "clarification" || c.state !== "active") continue;
      if (c.answer) answers.push({ question: c.title, answer: c.answer.label });
      else openQuestions.push(c.title);
    }
  };

  const visit = (n: TreeNode, id: string): RunNode => {
    questions(n);
    const options = n.children.filter((c) => c.kind === "solution");
    const chosen = options.find((c) => c.selected && c.state === "active");
    const node: RunNode = {
      id,
      nodeId: n.id,
      kind: chosen || n.isLeaf ? "work" : "open",
      title: n.isRoot ? graphName(g) : n.title,
      problem: n.summary,
      approach: chosen && { title: chosen.title, summary: chosen.summary },
      leafReason: n.isLeaf ? n.leafReason : undefined,
      rejected: options.filter((c) => c !== chosen).map((c) => c.title),
      dependsOn: [],
      check: n.check ?? null,
      wave: null,
    };
    nodes.push(node);
    if (chosen) {
      questions(chosen);
      const subs = chosen.children.filter((c) => c.kind === "problem" && c.state === "active");
      const children = subs.map((s, i) => visit(s, `${id}.${i + 1}`));
      node.dependsOn = children.map((c) => c.id);
      if (children.length > 0) node.kind = "join";
      if (children.every((c) => c.wave !== null)) node.wave = 1 + Math.max(0, ...children.map((c) => c.wave!));
    } else if (n.isLeaf) {
      node.wave = 1;
    }
    return node;
  };
  visit(tree, "n1");

  const waves: string[][] = [];
  for (const n of nodes) {
    if (n.wave === null) continue;
    (waves[n.wave - 1] ??= []).push(n.id);
  }
  const withCheck = nodes.filter((n) => n.check !== null).length;
  return {
    graphId: g.id,
    name: graphName(g),
    goal: currentRoot(g).statement,
    rootVersion: currentRoot(g).version,
    seq: g.seq,
    nodes,
    waves,
    blocked: nodes.filter((n) => n.wave === null).map((n) => n.id),
    comments: g.comments.filter((c) => c.mergedIntoRootVersion === undefined).map((c) => c.text),
    answers,
    openQuestions,
    assumptions: assumptions(g).map((a) => ({ nodeTitle: a.nodeTitle, text: a.text })),
    stats: {
      nodes: nodes.length,
      withCheck,
      unresolvedChecks: nodes.length - withCheck,
      open: nodes.filter((n) => n.kind === "open").length,
      waves: waves.length,
    },
  };
});

/** Field values sit on one line of a markdown list. */
function oneLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

const RULES = [
  "Run the nodes wave by wave, in the order under Run order. Nodes in one wave do not depend on each other: give each its own subagent, with only its node, the Goal and the Context.",
  "A node is done only when its check passes. Take evidence in this order: a check run by code, then the node's own report, then model confidence. Keep `checks.md` with one row per node: pass, fail or unresolved, and the path to the evidence.",
  "A check marked unresolved stays unresolved. Do the node's work, report what was done, and ask a person for the check. Never write the check yourself.",
  "If a check fails, send the reason back to that node and fix that node only. After 3 failed attempts mark it blocked and move on.",
  "Whatever code can compute (sort, count, merge, diff) is computed by code, not guessed.",
  "Keep `progress.md` current (what ran, what passed, what is blocked), so a fresh session can resume.",
  "Stop when every check passes, when only blocked or unresolved nodes are left, or when a person has to decide. Report measured results only.",
];

function nodeLines(n: RunNode): string[] {
  const out = [`### ${n.id} · ${oneLine(n.title)}`, `- kind: ${n.kind}`, `- problem: ${oneLine(n.problem)}`];
  if (n.approach) out.push(`- approach: ${oneLine(n.approach.title)}. ${oneLine(n.approach.summary)}`);
  else if (n.kind === "open") out.push("- approach: OPEN (no option chosen; a person decides, never the agent)");
  else out.push(`- approach: do it directly (${oneLine(n.leafReason ?? "small enough to act on as it is")})`);
  if (n.rejected.length) out.push(`- rejected: ${n.rejected.map(oneLine).join("; ")}`);
  out.push(`- depends_on: ${n.dependsOn.length ? n.dependsOn.join(", ") : "none"}`);
  if (n.kind === "open") {
    out.push("- input: a decision from a person", "- output: none until an option is chosen");
  } else if (n.kind === "join") {
    out.push(`- input: the outputs of ${n.dependsOn.join(", ")}`, "- output: the problem solved by combining those outputs as the approach describes, with evidence for the check");
  } else {
    out.push("- input: this node's problem and approach, with the Goal and Context above", "- output: the problem solved as the approach describes, with evidence for the check");
  }
  out.push(`- check: ${n.check === null ? "unresolved (no check written; do not invent one)" : oneLine(n.check)}`);
  return out;
}

/** runGraph() as graph.md. Deterministic: no clock, no randomness, no model. */
export function renderGraphMd(r: RunGraph): string {
  const list = (items: string[]) => (items.length ? items.map((t) => `- ${oneLine(t)}`) : ["- none"]);
  const lines: string[] = [
    `# graph.md: ${oneLine(r.name)}`,
    "",
    `Exported from Tinefold by code, with no model in the loop. Format: ${GRAPH_MD_FORMAT}.`,
    `Source: brainstorm \`${r.graphId}\`, event ${r.seq}, problem version ${r.rootVersion}.`,
    "",
    "## Goal",
    oneLine(r.goal),
    "",
    "## Context",
    "Comments (later ones win):",
    ...list(r.comments),
    "",
    "Answers:",
    ...list(r.answers.map((a) => `${a.question} → ${a.answer}`)),
    "",
    "Assumptions (made by the model while planning; correct them if wrong):",
    ...list(r.assumptions.map((a) => `${a.nodeTitle}: ${a.text}`)),
    "",
    "Questions nobody answered (ask a person, do not guess):",
    ...list(r.openQuestions),
    "",
    "## Summary",
    "| Nodes | With a check | Check unresolved | Open decisions | Waves |",
    "|---|---|---|---|---|",
    `| ${r.stats.nodes} | ${r.stats.withCheck} | ${r.stats.unresolvedChecks} | ${r.stats.open} | ${r.stats.waves} |`,
    "",
    "## How to run",
    ...RULES.map((t, i) => `${i + 1}. ${t}`),
    "",
    "## Run order",
    ...(r.waves.length ? r.waves.map((w, i) => `- Wave ${i + 1}${w.length > 1 ? " (parallel)" : ""}: ${w.join(", ")}`) : ["- Nothing can run yet."]),
  ];
  if (r.blocked.length) {
    const kindOf = new Map(r.nodes.map((n) => [n.id, n.kind]));
    lines.push(`- Waiting for a person: ${r.blocked.map((id) => `${id} (${kindOf.get(id) === "open" ? "open decision" : "depends on an open node"})`).join(", ")}`);
  }
  lines.push("", "## Nodes");
  for (const n of r.nodes) lines.push("", ...nodeLines(n));
  return lines.join("\n") + "\n";
}

/** The chosen path of a brainstorm as graph.md. */
export function graphMd(g: Graph): string {
  return renderGraphMd(runGraph(g));
}
