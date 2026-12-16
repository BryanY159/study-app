# Plan: Drill setup redesign (3.2.0, branch `feature/drill-setup`)

## Context
Practice → Drill offers two overlapping ways to pick questions (four quick-start tiles and the "Which ones" radios), split by a large inline topic tree, with counts that ignore filters. The new screen is one short column: Topics row, Which ones, How many, sticky Start. Every number shown is the real one.

## Screen (same order at all sizes)
1. Drill | Mock exam switch (unchanged).
2. **Topics row** (one button): "Topics" · "All topics" or "N of M topics" · question count · chevron. Opens a bottom sheet (phone) or dialog (wider) with the existing `TopicTree` (tri-state), All / None, and full-width "Done · N questions". Focus is trapped; Esc and Done close it; focus returns to the row. Edits apply as you tick.
3. **Which ones** card:
   - Chips All · Not seen · Missed · Weak · Flagged, each with a count; 0 is disabled; a selected chip that drops to 0 falls back to All.
   - "Skip flagged" switch (same saved setting as today's "Hide flagged questions", so Home and mock exams keep following it); hidden when Flagged is selected.
   - Only for packs with a featured source: a second chip row, All sources · e.g. Study bank. It feeds all the counts.
4. **How many** card: 10 · 20 · 40 · All N, plus "Other" (`inputmode="numeric"`, accessible name) on the same row. Presets over the pool are disabled. Typing deselects presets and highlights the field; picking a preset clears it. Clamp to 1..pool on blur and on Start; empty or invalid returns to the previous preset. Default: saved value if still valid, else 20, else All.
5. Sticky full-width **Start drill · N questions** above the tab bar; disabled at 0.

Removed: the four tiles, inline tree, "Select all", "Collapse all", and the featured-source progress card. Its "N / M worked through" line is not shown anywhere else.

## Rules as I will read them
- **Counts:** the Topics row and Done button show the questions in the selected topics (after source and Skip flagged), which is the All chip.
- **Weak**: questions in the 3 weakest topics *among the selected ones*, each with at least 3 answers (`weakSpots`, `engine/mastery.ts`).
- **Flagged:** this pack's flagged questions within the selected topics and source.
- **Real final count:** linked scenario questions are never split, so choosing 10 can give 11. The screen builds the drill ahead of time (one random seed per visit) and Start uses that same list, so the button's number is exact.

## Code
- New `src/engine/drillSetup.ts` (pure): chip pools and counts (built on `drillPool`, `topicStats`, `weakSpots`), effective chip (fallback), disabled presets, default count, clamp/revert. `engine/select.ts` and the `@study/pack` exports are untouched.
- New `src/ui/useDrillSettings.ts`: saves topics, chip, source and count per pack in `localStorage` (`study-ui:drill:<packId>`, device-only, try/catch like `useExpanded`). Today only the open tree branches are remembered, so this is new. Saved "all topics" stays all when a pack gains topics. Links (`?topics=`, `?source=`, `?filter=`, from mock results and cards) override what is saved.
- New `src/ui/components/TopicsSheet.tsx` (reuses `TopicTree`, `buildTree`, `useExpanded`, `.dialog-backdrop.sheet-like`) with a small focus trap (jsdom has no `showModal`).
- Rewrite `src/ui/screens/DrillSetup.tsx` (keep `drillLabel`). Chips are native radios styled as chips, so arrow keys and radiogroups work.
- Delete `components/QuickStart.tsx`, its CSS, and the unused `filtered` in `useStartDrill.ts`.
- `styles.css`: chips, topics row, switch, Other field, using tokens only (accent, corners, shadows, dark).
- `package.json` 3.2.0; `docs/architecture.md`, `PROGRESS.md`; save the generic spec as `docs/plans/drill-setup.md`.

## Tests
- `engine/drillSetup.test.ts`: topics × chip × source × skip-flagged counts, fallback, disabled presets, clamp/revert, default.
- `ui/drillSetup.test.tsx`: sheet, chips, Other, persistence, links, Start count. It replaces the parts of `drillSetupCombined`, `setupTree`, `practice`, `studyBank` and `origins` tests that assert the removed UI; each change listed in `PROGRESS.md`.
- New `e2e/drill-setup.spec.ts`: open sheet, change topics, counts update, type a number, start, check the drill's count; no sideways scroll, targets ≥ 44 px. Update `e2e/flows.ts` and `topic-tree.spec.ts`.
- `playwright.config.ts`: add `phone-chromium`, `tablet-chromium`, `desktop-webkit` projects that run only the new spec, so all three sizes run on both engines.
- Invented fixtures only (Orrin / `makePack`).

## Verification and delivery
1. `bash scripts/gate.sh` (leak guard, typecheck, unit, e2e, leak guard on `dist/`).
2. Screenshots at 390 and 1280 px, light and dark, checked by me.
3. Branch from current `main` (738547c), commit, `git push -u origin feature/drill-setup`, give the compare link with PR title and description.
4. No merge, tag or deploy. After you merge and say so, tag `v3.2.0`.

Mock exam setup is not changed. Not testable here: a real iPhone (sheet and sticky button).
