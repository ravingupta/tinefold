import { describe, expect, it } from "vitest";
import raw from "./fixtures/design-session.events.json";
import {
  EngineError,
  GraphEvent,
  MemoryStorage,
  MockProvider,
  ROOT_NODE_ID,
  graphMd,
  importGraph,
  openSession,
  reduce,
  renderTree,
  replay,
  runGraph,
  type Graph,
  type TreeNode,
} from "../src";

const events: GraphEvent[] = (raw as unknown[]).map((e) => GraphEvent.parse(e));
const final = replay(events);

function setCheck(g: Graph, nodeId: string, text: string): Graph {
  return reduce(g, GraphEvent.parse({ id: `c${g.seq + 1}`, graphId: g.id, seq: g.seq + 1, at: "2026-12-09T12:00:00.000Z", type: "CheckSet", payload: { nodeId, text } }));
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return e instanceof EngineError ? e.code : "not an EngineError";
  }
  return undefined;
}

function find(t: TreeNode, id: string): TreeNode | undefined {
  if (t.id === id) return t;
  for (const c of t.children) {
    const f = find(c, id);
    if (f) return f;
  }
  return undefined;
}

const sessionOptions = () => ({
  storage: new MemoryStorage(),
  providers: [new MockProvider()],
  registry: { default: { providerId: "mock", model: "mock-1" }, overrides: {} },
});

describe("CheckSet", () => {
  it("sets, replaces and removes the check on a problem", () => {
    const node = runGraph(final).nodes[1]!.nodeId;
    let g = setCheck(final, node, "  the test suite passes  ");
    expect(g.checks[node]).toEqual({ text: "the test suite passes", setAt: "2026-12-09T12:00:00.000Z" });
    g = setCheck(g, node, "CI is green on main");
    expect(g.checks[node]!.text).toBe("CI is green on main");
    g = setCheck(g, node, "   ");
    expect(g.checks[node]).toBeUndefined();
  });

  it("accepts the root and rejects anything that is not a problem", () => {
    expect(setCheck(final, ROOT_NODE_ID, "a user can finish a brainstorm").checks[ROOT_NODE_ID]!.text).toBe("a user can finish a brainstorm");
    const solution = Object.values(final.nodes).find((n) => n.kind === "solution")!.id;
    expect(codeOf(() => setCheck(final, solution, "x"))).toBe("ValidationFailed");
    expect(codeOf(() => setCheck(final, "no-such-node", "x"))).toBe("ValidationFailed");
  });

  it("does not touch the tree, staleness or the document hash inputs", () => {
    const g = setCheck(final, ROOT_NODE_ID, "done when shipped");
    const strip = (t: TreeNode): unknown => ({ ...t, check: undefined, needsCheck: undefined, children: t.children.map(strip), archive: undefined });
    expect(strip(renderTree(g))).toEqual(strip(renderTree(final)));
  });

  it("shows on the render tree, and flags decided problems that have none", () => {
    const run = runGraph(final);
    const decided = run.nodes.find((n) => n.kind !== "open")!;
    const open = run.nodes.find((n) => n.kind === "open");
    expect(find(renderTree(final), decided.nodeId)!.needsCheck).toBe(true);
    if (open) expect(find(renderTree(final), open.nodeId)!.needsCheck).toBe(false);
    const g = setCheck(final, decided.nodeId, "it works");
    const n = find(renderTree(g), decided.nodeId)!;
    expect(n.check).toBe("it works");
    expect(n.needsCheck).toBe(false);
  });
});

describe("runGraph", () => {
  const run = runGraph(final);

  it("lists only problems on the chosen path, parents before children", () => {
    expect(run.nodes[0]).toMatchObject({ id: "n1", nodeId: ROOT_NODE_ID });
    for (const n of run.nodes) expect(["problem", undefined]).toContain(n.nodeId === ROOT_NODE_ID ? "problem" : final.nodes[n.nodeId]?.kind);
    const ids = run.nodes.map((n) => n.id);
    for (const n of run.nodes) for (const d of n.dependsOn) expect(ids.indexOf(d)).toBeGreaterThan(ids.indexOf(n.id));
  });

  it("puts every node after its dependencies, and holds back what waits on an open decision", () => {
    const byId = new Map(run.nodes.map((n) => [n.id, n]));
    for (const n of run.nodes) {
      if (n.wave === null) {
        expect(n.kind === "open" || n.dependsOn.some((d) => byId.get(d)!.wave === null)).toBe(true);
        expect(run.blocked).toContain(n.id);
      } else {
        for (const d of n.dependsOn) expect(byId.get(d)!.wave!).toBeLessThan(n.wave);
        expect(run.waves[n.wave - 1]).toContain(n.id);
      }
    }
    expect(run.stats).toEqual({
      nodes: run.nodes.length,
      withCheck: 0,
      unresolvedChecks: run.nodes.length,
      open: run.nodes.filter((n) => n.kind === "open").length,
      waves: run.waves.length,
    });
  });
});

describe("graph.md", () => {
  it("an old tree without checks still exports, every check unresolved", async () => {
    const md = graphMd(final);
    await expect(md).toMatchFileSnapshot("./fixtures/design-session.graph.md");
    expect(md.match(/^- check: unresolved/gm)!.length).toBe(runGraph(final).nodes.length);
  });

  it("matches the snapshot once checks are written", async () => {
    const run = runGraph(final);
    let g = setCheck(final, ROOT_NODE_ID, "A person can describe a problem, choose down to leaves,\nand download a document, with no server running.");
    g = setCheck(g, run.nodes[1]!.nodeId, "Vitest passes for the engine with no network access.");
    const md = graphMd(g);
    await expect(md).toMatchFileSnapshot("./fixtures/design-session.checks.graph.md");
    expect(md).toContain("- check: A person can describe a problem, choose down to leaves, and download a document, with no server running.");
    expect(runGraph(g).stats.withCheck).toBe(2);
    // Same log, same text.
    expect(graphMd(replay([...events]))).toBe(graphMd(final));
  });
});

describe("session.setCheck", () => {
  it("records a CheckSet event that survives export and import", async () => {
    const s = await importGraph(events, sessionOptions());
    const before = (await s.exportEvents()).length;
    await s.setCheck(ROOT_NODE_ID, "  shipped and used once  ");
    await s.setCheck(ROOT_NODE_ID, "shipped and used once"); // unchanged: no event
    const exported = await s.exportEvents();
    expect(exported.length).toBe(before + 1);
    expect(exported.at(-1)).toMatchObject({ type: "CheckSet", payload: { nodeId: ROOT_NODE_ID, text: "shipped and used once" } });
    expect(s.select.tree().check).toBe("shipped and used once");
    expect(s.select.graphMd()).toContain("- check: shipped and used once");

    const copy = await importGraph(exported, sessionOptions());
    expect(copy.getSnapshot().checks[ROOT_NODE_ID]!.text).toBe("shipped and used once");
    await copy.setCheck(ROOT_NODE_ID, "");
    expect(copy.getSnapshot().checks[ROOT_NODE_ID]).toBeUndefined();
  });

  it("refuses a check on an option", async () => {
    const s = await importGraph(events, sessionOptions());
    const solution = Object.values(s.getSnapshot().nodes).find((n) => n.kind === "solution")!.id;
    await expect(s.setCheck(solution, "x")).rejects.toMatchObject({ code: "ValidationFailed" });
  });

  it("opens a snapshot written before checks existed", async () => {
    const opts = sessionOptions();
    const s = await importGraph(events, opts);
    const { checks: _dropped, ...old } = s.getSnapshot();
    await opts.storage.writeSnapshot(s.graphId, old as Graph, old.seq);
    const reopened = await openSession(s.graphId, opts);
    expect(reopened.getSnapshot().checks).toEqual({});
    expect(reopened.select.graphMd()).toContain("## Nodes");
    await reopened.setCheck(ROOT_NODE_ID, "still works");
    expect(reopened.select.tree().check).toBe("still works");
  });
});

describe("NodePorted", () => {
  it("a reused problem keeps its check", () => {
    const port = events.find((e) => e.type === "NodePorted")!;
    if (port.type !== "NodePorted") throw new Error("fixture has no port");
    const before = replay(events.filter((e) => e.seq < port.seq));
    if (before.nodes[port.payload.sourceNodeId]!.kind !== "problem") return;
    const withCheck = setCheck(before, port.payload.sourceNodeId, "keeps working offline");
    const ported = reduce(withCheck, { ...port, seq: withCheck.seq + 1 });
    expect(ported.checks[port.payload.newNodeId]!.text).toBe("keeps working offline");
  });
});
