# Personal Task Board

A private, offline-first Kanban board for personal tasks. The built distribution is one self-contained HTML file; no server or network connection is needed at runtime.

## Development

- `npm install` — install development dependencies
- `npm run dev` — start Vite's local development server
- `npm run typecheck` — run strict TypeScript checks
- `npm test` — run unit tests
- `npm run build` — create `dist/personal-task-board.html`
- `npm run test:e2e` — run the Chromium smoke test against the built HTML (run `npm run build` first)

## Offline use and data

Open `dist/personal-task-board.html` directly in a current browser. Tasks are stored in that browser's local storage when it permits storage for local files. Browser behavior for `file://` storage varies by browser and file location. The app warns when it cannot read or save data; use **Export** regularly for a reliable JSON backup and transfer mechanism.

Import validates a versioned backup before replacing the entire board and asks for confirmation. Invalid or unsupported files are rejected without changing the existing board. Task content is rendered as text and is never sent over the network.

## GitHub Actions

The Build workflow checks types, runs unit tests, builds and checks the standalone HTML, runs a `file://` Chromium smoke test, then uploads `personal-task-board.html` as the `personal-task-board` artifact. Download it from the workflow run's **Artifacts** section. Successful pushes to `main` and manually dispatched runs on `main` also publish a release containing the HTML file, tagged with the run ID and attempt. Pull request runs do not publish releases.
