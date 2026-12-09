# tinefold-web

The web app for tinefold. It renders the engine's state and forwards your clicks to it. All graph logic lives in the engine, installed from npm as [`@ravingupta/tinefold-engine`](https://www.npmjs.com/package/@ravingupta/tinefold-engine) (source in `../tinefold-engine`).

## Run it

```sh
npm install && npm run dev
```

Open the printed URL (default http://localhost:5173). It starts in **demo mode** with placeholder answers. Open **Settings**, pick Anthropic or an OpenAI-compatible provider, and paste a key to get real ones.

## Using it

Each brainstorm opens as a **tree**: the problem at the top, options beneath it, sub-problems beneath the chosen option. The chosen path is a solid blue line, alternatives are dashed, and unchosen branches you explored earlier fold into a "+n explored" badge. Act right on a card (choose an option, Suggest options, Break down), or click it to open the full details and every action on the right. Pan by dragging or scrolling, zoom with pinch or the controls; the view follows new branches as they appear. **Outline** (toggle beside Write a document) shows the same brainstorm as a readable list, plus earlier versions of the problem.

1. Describe the problem. The app suggests 2–4 approaches, or asks 1–3 questions first if a missing fact would change them.
2. Choose an approach and break it into sub-problems. Every sub-problem must be solved; keep choosing until nothing is open.
3. Add comments any time (team size, budget, constraints). Nodes they might affect turn amber; **Check** asks a cheap model whether they still hold.
4. **Fold into the problem** rewrites the problem statement with your comments. The old tree turns red, then moves to "Earlier versions", where **Reuse in the current plan** copies decisions across.
5. **Write a document**: solution design, PRD, TRD, decision records, a one-page brief, or a custom document you describe. Each is saved with the brainstorm and returned instantly if nothing changed.

6. **Checks and graph.md.** Open a problem and **Add a check**: one or two lines on how you will know it is solved. You write it; the AI never does. A decided problem without one shows a **No check** badge. **Export graph.md** then downloads the chosen path as a plan a coding agent can run: one node per problem, each waiting for the sub-problems of its chosen option, grouped into waves that can run in parallel, with your checks as the gates. It is made by code, not by a model, so the same brainstorm always gives the same file; a missing check is written as `unresolved` and an undecided problem as `OPEN`. The file is for an agent to read; it cannot be imported back (use **Export (.json)** to move a brainstorm).

7. **Projects** combine brainstorms that belong together (Projects in the top bar, or "Add to a project" on any brainstorm). A project page shows each brainstorm's chosen path and open items side by side, flags choices made in more than one brainstorm, and writes documents across all of them, including a **project overview** of how they fit together. Brainstorms are never changed by a project, and one brainstorm can be in several.

Everything is stored in this browser (IndexedDB). **Export (.json)** downloads the event log; **Import a file** restores it anywhere. `graph.md` is one-way: it is a plan for an agent and cannot be imported. **Sync** keeps every brainstorm and project as JSON files in a folder you choose (put it in Google Drive, iCloud Drive, OneDrive or Dropbox to share it across computers; Chromium desktop browsers only, with a one-file backup for the rest). The folder's [AI-GUIDE.md](src/sync/AI-GUIDE.md) explains the file format to AI tools.

## Develop

```sh
npm test         # Vitest + fake IndexedDB, engine MockProvider, no network
npm run build    # typecheck + static build in dist/
```

To try unreleased engine changes here: `npm run build && npm link` in `../tinefold-engine`, then `npm link @ravingupta/tinefold-engine` in this folder. `npm unlink @ravingupta/tinefold-engine && npm install` goes back to the published version.

Deploy: `npm run build`, then host `dist/` on any static host. On Vercel, set the project's Root Directory to `tinefold-web`; the Vite preset (build `npm run build`, output `dist`) works as is. Paths are relative and routing uses the URL hash, so a subfolder works and no rewrites are needed.

SEO: the build fills the public URL into the canonical link, Open Graph tags and structured data, and writes `robots.txt` and `sitemap.xml`. It defaults to https://tinefold.ravingupta.me/; set `VITE_SITE_URL` when deploying a copy elsewhere. The social preview image is `public/og-image.png` (1200×630).

## Not built yet

- Local models (Ollama / LM Studio) need CORS enabled on that server, then work through the OpenAI-compatible provider with a base URL.
