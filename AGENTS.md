# Repository Guidelines

## Project Structure & Module Organization

- `exporter-*.js` / `gemini-exporter-markdown.js`: standalone exporters intended to be pasted into the browser DevTools console.
- `chatgpt-*-exporter.user.js`: userscripts for Tampermonkey/Violentmonkey installs.
- `core/`: shared DOM + message detection modules (`dom-analyzer.js`, `selector-cascade.js`, `message-detector.js`).
- `public/` and `site/`: static website pages/assets (Vercel serves these; see `vercel.json`).
- `demo/`: screenshots/GIFs used in the README.
- `archived/` and `temporal/`: historical scripts/notes (generally not part of the active runtime).

## Build, Test, and Development Commands

- `npm test`: currently a placeholder and exits non-zero (no automated test suite is configured).
- Manual run (primary workflow): open a ChatGPT/Gemini conversation → DevTools Console → paste an exporter file (e.g., `exporter-markdown.js`) → press Enter.
- Local preview of static pages (optional): `python3 -m http.server 8000` then open `http://localhost:8000/public/`.

## Coding Style & Naming Conventions

- Language: plain JavaScript (no bundler/build step). Keep browser/CSP constraints in mind—avoid adding dependencies or `eval`/inline script injection.
- Formatting: match existing style (4-space indentation, `const`/`let`, semicolons as used in surrounding code).
- Compatibility: core modules use conditional CommonJS exports; keep changes runnable in both browser and Node-like environments.

## Testing Guidelines

- Prefer small, incremental changes and verify by exporting a real conversation in both platforms when applicable.
- When updating selectors, follow the cascade priority described in `CLAUDE.md` (data attributes → ARIA → semantic → class-based fallback).

## Commit & Pull Request Guidelines

- Commits: use short, imperative subjects like “Add …”, “Fix …”, “Update …”; prefixes like `refactor:` are acceptable. Avoid emojis unless it’s a release note commit.
- PRs: include a clear description, reproduction steps, and before/after screenshots or a short GIF when changing the site UI or export output. Update `README.md`/`EXPORTER_GUIDE.md` when behavior changes.

## Security & Safety Notes

- Treat page content as untrusted: sanitize links (block `javascript:`/`data:`), avoid copying hidden UI controls, and keep exports deterministic and auditable.
