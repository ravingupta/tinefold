import { useEffect, useState } from "react";
import type { TreeNode } from "@ravingupta/tinefold-engine";
import { Button } from "../app/ui";
import { useGraph } from "./GraphContext";

/**
 * A problem's check: your own definition of done. You type it; the AI never writes one.
 * It travels with the graph.md export, where a missing check is listed as unresolved.
 */
export function CheckField({ node }: { node: TreeNode }) {
  const { session, busy, run } = useGraph();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(node.check ?? "");
  const key = `setcheck:${node.id}`;

  // Another card was opened, or the check changed elsewhere (a sync, an import).
  useEffect(() => {
    setEditing(false);
    setText(node.check ?? "");
  }, [node.id, node.check]);

  if (node.kind !== "problem" || node.state !== "active") return null;

  const save = (value: string) => run(key, () => session.setCheck(node.id, value)).then((ok) => ok && setEditing(false));

  if (editing) {
    return (
      <form
        className="rounded-md border border-line bg-ground/60 px-3 py-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void save(text);
        }}
      >
        <label htmlFor={`check-${node.id}`} className="text-[13px] font-semibold">Check: how will you know this is solved?</label>
        <textarea
          id={`check-${node.id}`}
          autoFocus
          value={text}
          rows={3}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setEditing(false);
              setText(node.check ?? "");
            }
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void save(text);
          }}
          placeholder="Something you can observe or run, e.g. “the import test passes on last month's export”"
          className="mt-1.5 w-full rounded-md border border-line-2 bg-paper px-2.5 py-1.5 text-[14px] leading-snug"
        />
        <p className="mt-1 text-[12px] text-ink-3">Written by you, never by the AI. It goes into the graph.md export as this problem's definition of done.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="primary" busy={!!busy[key]} disabled={text.trim() === (node.check ?? "")}>
            Save check
          </Button>
          <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setText(node.check ?? ""); }}>Cancel</Button>
          {node.check && (
            <Button size="sm" variant="ghost" onClick={() => void save("")}>Remove</Button>
          )}
        </div>
      </form>
    );
  }

  if (node.check) {
    return (
      <div className="rounded-md border border-moss-line bg-moss-soft/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-semibold text-moss">Check</span>
          <span className="flex-1" />
          <button type="button" onClick={() => setEditing(true)} className="text-[12px] text-ink-2 hover:text-cobalt" aria-label={`Edit the check for ${node.isRoot ? "the problem" : node.title}`}>
            Edit
          </button>
        </div>
        <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-snug text-ink">{node.check}</p>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      aria-label={`Add a check for ${node.isRoot ? "the problem" : node.title}`}
      title="Your definition of done for this problem. Used by the graph.md export."
      className={`rounded-md border border-dashed px-2.5 py-1 text-left text-[13px] ${node.needsCheck ? "border-amber/60 text-amber hover:bg-amber-soft" : "border-line-2 text-ink-2 hover:border-ink-3 hover:text-ink"}`}
    >
      + Add a check{node.needsCheck ? " (decided, but no definition of done yet)" : ""}
    </button>
  );
}
