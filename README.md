# TODO

A task manager built with plain HTML, CSS, and JavaScript. It runs in a browser and can be packaged as a desktop app with Tauri. Tasks and settings are stored locally; optional account sync uses Supabase.

The JavaScript is split by responsibility: `data.js` owns the snapshot schema and normalization, `appearance.js` handles themes and backgrounds, `roadmap.js` parses and renders Markdown roadmaps, `sync.js` manages local snapshots and Supabase, and `app.js` wires task and list interactions.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file server. The Supabase JavaScript client is loaded from jsDelivr, so account registration and cloud sync require an internet connection.

## Desktop app (Tauri)

Install the Rust toolchain and the platform prerequisites from the [Tauri setup guide](https://v2.tauri.app/start/prerequisites/). Then run:

```sh
npm install
npm run desktop:dev
```

Create a distributable for the current operating system with:

```sh
npm run desktop:build
```

Build artifacts are written under `src-tauri/target/release/bundle/`. To build for Windows, macOS, and Linux, build on each target platform following the Tauri documentation. The desktop app reuses the same HTML, CSS, and JavaScript as the browser version. Its local storage is separate from browser profiles, while Supabase sync can share data between both versions after sign-in. Cloud authentication and synchronization require an internet connection; local tasks remain available offline.

## Configure cloud sync

`sync.js` contains the Supabase project URL and publishable key. The key is intended for browser use; access control must be enforced by Supabase Row Level Security. Run `supabase_schema.sql` in the project's SQL editor to create the snapshot table and its per-user policies. Keep any service-role key out of this repository and browser code.

Cloud sync stores one JSON snapshot per user. If another device changes that snapshot after this browser last loaded it, the app asks whether to keep local data or load the cloud snapshot. This is a conflict warning, not an automatic merge.

## Backups

Use **导出备份** in the sidebar to download a JSON snapshot containing tasks, roadmaps, and settings. **导入备份** replaces the current browser data after confirmation. Custom background images are embedded in the backup and can make the file large.

## Limitations

- Local data belongs to the current browser profile and origin. Clearing browser storage removes it unless you exported a backup or synced it.
- Cloud sync is whole-snapshot based; it does not merge independent task edits across devices.
- The browser version needs no build step. Run `npm run check` for JavaScript syntax checks and `npm test` for the automated tests. Building the desktop app requires the Tauri CLI and Rust toolchain described above.
