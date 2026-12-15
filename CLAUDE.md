# Study app (public): project context for Claude Code

## Hard rule: no course content in this repo, ever
This repository is **public** and deployed to GitHub Pages. It must never contain
course or study content. That includes:
- content packs, except the synthetic fixtures in `test/fixtures/`;
- source files (slides, transcripts, worksheets), quotes from them, or slide images;
- real question, module or topic IDs and names, and real pack IDs;
- reports or drafts from a content pipeline.

If a task needs real content, it belongs in the private content repo, not here.
The CI leak guard (`npm run leak-guard`) catches mistakes, but **passing it does
not make content allowed.**

## Specs, mockups and plans
- **App build plans live here, in `docs/plans/`** (for example
  `docs/plans/step-2-storage-sync.md`, `docs/plans/steps-3-6.md`). A long
  unattended run logs progress in `PROGRESS.md` and questions (with the default
  it chose) in `OPEN_QUESTIONS.md`, both in the repo root. They describe app code only and must stay
  generic: no course names, terms or content.
- **Approved app briefs** live in `docs/briefs/` (generic only). `docs/briefs/v3.1.0-redesign.md` is the v3.1.0 redesign brief.
  Design mockups live outside this repo, are private, and are never copied (text, markup or images).
- **Content plans stay in the content repo**, along with the intent, spec,
  mockups and v1 history, at **`../study-app-content/docs/`**.

`.claude/settings.json` adds `../study-app-content` as a working directory and
denies Edit/Write under it, so sessions can read it but not change it. (For
older setups: `/add-dir ../study-app-content/docs`.) Read it there. **Nothing from it may ever be copied into this repo:** no spec text, mockup
markup, images or sample data. Implement the behavior and write fresh, generic
code, tests and docs.

**Approved exceptions** (each approved by the maintainer; nothing else qualifies):
- `public/icons/app-icon.svg`, copied from the content repo's
  `docs/mockup-phase2/app-icon.svg` (approved 2026-11-17, decision D1 of
  `docs/plans/steps-3-6.md`). It is a generic quiz-card graphic with no course
  content. All PWA icon sizes are generated from it.

## What this repo is
- A generic study engine: drill, mock exam, feedback, progress, flags, backups.
  Subjects arrive only as packs imported in the app (History & data → Import pack…).
- The root package is also **`@study/pack`** (schema + validator, plus
  `@study/pack/engine`). The content repo installs it as
  `github:BryanY159/study-app#vX.Y.Z`.
- See `README.md` and `docs/architecture.md`.

## Stack
TypeScript, React, Vite (single-file build), Zod, Vitest, Playwright, Node 24.
Scripts: `dev`, `build`, `preview`, `typecheck`, `test`, `e2e`, `leak-guard`.

## Tests and fixtures
- Tests only use `test/fixtures/sample-pack.json` (an invented subject, "Imaginary
  Botany of Planet Orrin", `packId: sample-orrin`) or packs from `test/makePack.ts`.
- When a feature needs fixture data, extend the Orrin fixture with more invented
  content. Never adapt real material.
- Only the fixture pack IDs (`sample-orrin`, `test-pack`, `perf-pack`) may appear
  anywhere. New ones go in `ALLOWED_PACK_IDS` in `scripts/leak-guard.ts`.

## `@study/pack` contract
Everything exported from `src/pack/index.ts` and `src/engine/public.ts` is a
contract with the content repo. Any change to it needs a new version tag and a
note saying what the content repo must change. Keep `zod` as the only runtime
dependency, and don't add a `prepare` script.

- Never hardcode a level or origin id outside the pre-v3.0 fallback in `src/pack/schema.ts`; use
  `levelsOf` / `originsOf`.
- A new validation rule must not apply when loading already imported packs (`packStore.ts`), or
  those packs disappear from the device.

## UI rules (v3.1.0 on)
- No helper or explanation text in the UI: labels, data and actions only. The one exception is the single
  backup-and-re-add line and steps for a new app icon (re-adding can delete data).
- Every color, radius and shadow goes through tokens in `src/ui/tokens.css`. Accents are `[data-accent]` blocks,
  and `tokens.test.ts` proves AA contrast for all 8 in both themes.
- Appearance settings are device-local (`meta`, never synced); study settings live in `progress.settings`.
- Full-screen flows (drill, cards, mock exam) hide the tabs and sidebar.
- Keyboard shortcuts go through `useShortcuts` and never fire from a text field.

## Releases
- 3.1.0 is built on `release/3.1.0`. Icon PNGs are regenerated with `npx tsx scripts/make-icons.ts` and committed.
- Push to `main` / PR: CI runs leak guard → typecheck → unit → e2e → build → leak guard on `dist/`.
- Tag `vX.Y.Z`: the same checks, then deploy to GitHub Pages.
- **Local gate:** `bash scripts/gate.sh` runs the same checks (leak guard, typecheck, unit, e2e, leak guard on `dist/`) and stops at the first failure.
  `scripts/hooks/pre-push` runs it before every push, branch or tag. Enable it once per clone with
  `git config core.hooksPath scripts/hooks` (a hook cannot be switched on by the repo itself). Do not bypass it with `--no-verify`.

## Working style
- Follow the SDLC: plan first (plans live in the content repo's `docs/`), then
  build in small, tested steps.
- The maintainer is learning AI-assisted development and TypeScript, so briefly
  explain notable choices.
- Never push to this repo without the maintainer's explicit go-ahead.
