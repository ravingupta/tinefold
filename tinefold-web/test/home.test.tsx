import { describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HomePage } from "../src/home/HomePage";
import { removeGraph, storage } from "../src/app/sessions";

describe("home page, example brainstorm", () => {
  it("opens the example once, names it [Example], and hides the button while it exists", async () => {
    render(<HomePage />);
    await waitFor(() => screen.getByRole("button", { name: "Open the example" }));
    fireEvent.click(screen.getByRole("button", { name: "Open the example" }));
    await waitFor(() => expect(location.hash).toMatch(/^#\/?g\//));
    const id = decodeURIComponent(location.hash.replace(/^#\/?g\//, ""));
    cleanup();

    render(<HomePage />);
    await waitFor(() => expect(screen.getByText("[Example] Tinefold Design")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Open the example" })).toBeNull();
    cleanup();

    // Deleting the example brings the button back.
    await removeGraph(id);
    expect((await storage.listGraphs()).some((g) => g.id === id)).toBe(false);
    render(<HomePage />);
    await waitFor(() => screen.getByRole("button", { name: "Open the example" }));
  });
});

describe("home page, importing a file", () => {
  it("explains that graph.md is a one-way export instead of calling it a bad file", async () => {
    cleanup();
    render(<HomePage />);
    const input = await screen.findByLabelText("Import a brainstorm file");
    const file = new File(["# graph.md: Demo\n\nformat: tinefold-graph v1\n"], "graph.md", { type: "text/markdown" });
    fireEvent.change(input, { target: { files: [file] } });
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("graph.md is a plan for a coding agent");
    expect(alert.textContent).toContain("Export (.json)");
  });

  it("still rejects any other file that is not an event log", async () => {
    cleanup();
    render(<HomePage />);
    const input = await screen.findByLabelText("Import a brainstorm file");
    fireEvent.change(input, { target: { files: [new File(["{}"], "notes.json", { type: "application/json" })] } });
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("isn't a tinefold export");
  });
});
