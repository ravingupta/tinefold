import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { exampleEvents } from "../src/examples";
import { importEvents } from "../src/app/sessions";
import { GraphPage } from "../src/outline/GraphPage";
import { App } from "../src/app/App";

describe("checks, outline view", () => {
  beforeEach(() => localStorage.setItem("tinefold.view", "outline"));

  it("shows the example's checks, flags decided problems without one, and saves a new check", async () => {
    const id = await importEvents(exampleEvents);
    render(<GraphPage graphId={id} />);
    await waitFor(() => expect(screen.getByText("5 of 25 problems have a check.")).toBeTruthy());
    // A check that came with the log is shown on its problem.
    const demo = screen.getByRole("region", { name: "Problem: Demo mode" });
    expect(within(demo).getByText(/With no API key set, the whole flow works on placeholder answers/)).toBeTruthy();
    // Decided problems without a check carry the badge; an undecided one does not.
    const storage = screen.getByRole("region", { name: "Problem: Storage model" });
    expect(within(storage).getAllByText("No check").length).toBeGreaterThan(0);
    const open = screen.getByRole("region", { name: "Problem: Per-node notes" });
    expect(within(open).queryByText("No check")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Add a check for Storage model" }));
    const field = screen.getByLabelText("Check: how will you know this is solved?");
    fireEvent.change(field, { target: { value: "A reload shows the same tree with no network." } });
    fireEvent.click(screen.getByRole("button", { name: "Save check" }));
    await waitFor(() => expect(screen.getByText("6 of 25 problems have a check.")).toBeTruthy());
    expect(screen.getByText("A reload shows the same tree with no network.")).toBeTruthy();

    // Removing it brings the badge back. (The editor closes a tick after the save lands.)
    fireEvent.click(await screen.findByRole("button", { name: "Edit the check for Storage model" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(screen.getByText("5 of 25 problems have a check.")).toBeTruthy());
  });

  it("exports the chosen path as graph.md, made by the engine", async () => {
    const blobs: Blob[] = [];
    const create = vi.fn((b: Blob) => {
      blobs.push(b);
      return "blob:test";
    });
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    URL.createObjectURL = create as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = (() => undefined) as typeof URL.revokeObjectURL;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    try {
      const id = await importEvents(exampleEvents);
      render(<GraphPage graphId={id} />);
      await waitFor(() => screen.getByRole("button", { name: "Export graph.md" }));
      fireEvent.click(screen.getByRole("button", { name: "Export graph.md" }));
      expect(click).toHaveBeenCalledTimes(1);
      const md = await blobs[0]!.text();
      expect(md.startsWith("# graph.md: Tinefold Design\n")).toBe(true);
      expect(md).toContain("| 25 | 5 | 20 | 6 | 3 |");
      expect(md).toContain("- check: unresolved (no check written; do not invent one)");
      expect(md).toContain("- check: At 375 px wide the page shows progress and comments, and never the tree.");
    } finally {
      click.mockRestore();
      URL.createObjectURL = original.create;
      URL.revokeObjectURL = original.revoke;
    }
  });
});

describe("checks, tree view", () => {
  it("marks cards and offers the check field in the inspector", async () => {
    const id = await importEvents(exampleEvents);
    render(<GraphPage graphId={id} />);
    await waitFor(() => expect(screen.getAllByText("Demo mode").length).toBeGreaterThan(0));
    const canvas = screen.getByLabelText("Brainstorm tree");
    expect(within(canvas).getAllByLabelText("Has a check").length).toBe(5);
    expect(within(canvas).getAllByText("No check").length).toBeGreaterThan(0);

    fireEvent.click(within(canvas).getAllByText("Storage model")[0]!);
    await waitFor(() => screen.getByRole("button", { name: "Add a check for Storage model" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a check for Storage model" }));
    fireEvent.change(screen.getByLabelText("Check: how will you know this is solved?"), { target: { value: "Reload keeps the tree." } });
    fireEvent.click(screen.getByRole("button", { name: "Save check" }));
    await waitFor(() => expect(within(canvas).getAllByLabelText("Has a check").length).toBe(6));
  });
});

describe("app shell", () => {
  it("links to the open-source repository from the top bar", async () => {
    render(<App />);
    const link = await waitFor(() => screen.getByRole("link", { name: /tinefold on GitHub/ }));
    expect(link.getAttribute("href")).toBe("https://github.com/ravingupta/tinefold");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  });
});
