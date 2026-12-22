# Changelog

All notable changes to this project. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `infra:`, `test:`).
Dates are in IST; the hackathon runs 11:45 AM–6:00 PM IST, Dec 22 2026.

## [Unreleased]

### Added — 2026-12-22 (Focus Storm color redesign)

- Replaced the palette with a Focus Storm theme: deep focus-night background, electric cyan focus, mint progress, amber urgency, coral danger, violet snooze debt.
- Updated canvas, HUD, Start/Game Over screens, share card, and global CSS to use the new palette.

### Added — 2026-12-22 (remaining upgrades batch 2)

- Adaptive AI Director: calm/normal/intense pressure scaling based on focus, misses, and combo.
- Ghost replay: best-run focus timeline overlay in Focus Report.
- Co-op Standup mode: split lane ownership and CO-OP HUD badge.
- Localization: English/Hindi toggle with translated key UI strings.
- Screen-reader mode: richer aria-live announcements.
- AI inbox rewrite: POST endpoint and client opt-in rewrite flow.

### Added — 2026-12-22 (remaining upgrades batch)

- Difficulty presets (Student / Deadline / Crunch) with config-driven spawn speed, focus regen, progress, debt delay, DND charges.
- Daily seeded challenge mode (date-based seed, seeded spawn RNG, daily best storage, URL seed loading).
- Settings panel: difficulty, reduced motion, colorblind palette, coach hints, daily challenge, focus reminder, custom inbox.
- Custom inbox deck (client-side, privacy-first) with heuristic priority detection.
- Colorblind CSS filter and manual reduced-motion class.
- Focus prescription copy button and async challenge link button on Game Over.
- Browser notification reminder support (opt-in).

### Added — 2026-12-22 (Option 2: best demo upgrades)

- Focus Report: post-round SVG focus timeline plus lowest/average/peak focus, context switches, DND uses, debt returned, and a recommendation.
- Coach Hints: rate-limited, rule-based, dismissible in-game toasts.
- Share Card: client-generated 1200×630 PNG score card with Web Share/download fallback.
- Round summary tracking in `GameState` and `HudSnapshot` (context switches, DND uses, debt created/returned, focus samples).

### Added — 2026-12-22 (hackathon-winning upgrades)

- Local achievement system (`src/lib/achievements.ts`): 5 badges (First Ship, Clean Inbox,
  Flow State, Deep Work, No Snooze Debt) persisted in localStorage, surfaced on Start and Game Over.
- Share-score button on Game Over using Web Share API with clipboard fallback.
- Mobile haptic feedback for lands, boss burst, shield, combo milestones and round outcomes.
- Combo multiplier readout in the HUD (`×1.0` … `×3.0`).
- Achievement counter on the Start Screen.

### Fixed — 2026-12-22 (full-code audit)

- `validateCards` (client shared copy + `api/ai.ts` inline mirror) now dedupes repeated card ids
  and avoids generated-id collisions, per SRS §7.
- Deck wrap cycles suffix spawned card ids (`-c2`, `-c3`, …) so repeated deck items stay unique.
- Boss burst and snooze-debt re-entry now respect `MAX_CARDS = 12` (debt pair stays queued if the
  screen lacks 2 free slots); regular spawns keep their existing cap.
- `resolve()` clears stale `activeCardId`; canvas particles/screen shake honor
  `prefers-reduced-motion`; loop/action-line Y helper shared by loop and render.
- Combo milestone SFX no longer re-fires at the combo cap; only fires when combo increases to a
  multiple of 5. Keyboard handler ignores modifier/repeat keys and leaves Enter/Space on focused
  buttons to the button; canvas pointer-down ignores non-primary buttons.
- Added 7 regression tests (57 total).

### Changed — 2026-12-22 (docs reconciled with live upstream docs)

- Stack pins updated across SRS §2, README, AGENTS, build plan, guide, CONTRIBUTING: Vite 8.4,
  React 19.3, TypeScript ~7.1 (template default), Tailwind 4.3 via `@tailwindcss/vite`, Vitest 5.1,
  `typecheck` = `tsc -b` (solution-style project references).
- SRS §7, build plan Task 9, BACKEND_AUDIT: `api/ai.ts` is now a Vercel standalone function using
  `export default { async fetch(request: Request): Promise<Response> }`; Gemini calls the
  Interactions API (`/v1beta/interactions`, `x-goog-api-key`, `Api-Revision: 2026-05-20`,
  `response_format: {type:"text", mime_type:"application/json", schema}`) and parses
  `steps[type=model_output].content[type=text].text`; OpenRouter variant documented; `validate()`
  must enforce `minLength`/`maxLength` because Gemini does not.
- Build plan Task 1: repo already exists (`sameershaik-07/LARPATHON`), so scaffold Vite in a temp
  dir and copy template files in instead of `npm create vite@latest .` in place.

### Added — 2026-12-22 (tooling, skills, MCPs)

- `.agents/skills/` (17 project skills) + `skills-lock.json` v2 via `npx -y skills@1.12.1 add`:
  13 gamedev skills (router, game-loop, game-jam, prototype-fast, web-game-playtest, game-feel,
  game-ui-ux, audio-design, input-systems, physics-tuning, performance-optimization, game-docs,
  card-game), `frontend-design`, `webapp-testing`, `web-design-guidelines`, `deploy-to-vercel`.
- `.claude/skills/playwright-cli/` from `playwright-cli install --skills`; `.gitignore` now ignores
  `.playwright-cli/`.
- `opencode.json`: project MCP servers `context7`, `gemini-docs`, `vercel`, `github` (PAT via
  `{env:GITHUB_PERSONAL_ACCESS_TOKEN}`, toolsets `context,repos`), `chrome-devtools`.
- AGENTS.md §8 rewritten with installed tooling + auth gotchas; `router` line added.
- Installed outside the repo: Vercel CLI 69.7.0 (`~/.local/bin/vercel`), Playwright CLI 0.1.27 +
  Chromium/FFmpeg, `github:vercel/vercel-plugin` (global OpenCode config), `~/.bashrc` export of
  `GITHUB_PERSONAL_ACCESS_TOKEN` read from `~/.config/gh/larpathon.pat`.

### Added — 2026-12-22 (documentation set, pre-build)

- `docs/HACKATHON_GUIDE.md` — condensed, verified problem statement + frontend/backend/deploy
  constraints + submission checklist + 6-hour clock.
- README.md — HLD/LLD mermaid diagrams, problem→mechanics table, API contract with JSON examples,
  data model, Vercel deploy flow, security, troubleshooting matrix, local setup, cost, layout.
- AGENTS.md — commands, 9 architecture invariants, conventions, verification checklist, dir map.
- `docs/PRD.md` — purpose, non-goals, personas, journeys J1–J3, FR-01…FR-207 with acceptance
  criteria, rubric traceability, success metrics, open questions.
- `docs/SRS.md` — architecture + ADR log, pinned stack, TypeScript data model, constants & rules
  matrix, wave table, scoring formula, `api/ai.ts` contract, loop/render/audio internals,
  performance budget, failure matrix, verification gates.
- DESIGN.md — design pillars, 3-column mechanics table, screen-by-screen wireframe, color/type
  tokens, game feel, oscillator sound table, accessibility, non-goals.
- `docs/DEMO.md` — 5-minute judge runbook, talking points, 90-second video script, offline
  fallback, Devpost two-sentence copy, submission checklist.
- `docs/BACKEND_AUDIT.md` — pre-build risk register R-1…R-10 + ordered verification plan.
- `docs/API_KEYS.md` — safe key handoff (Vercel env vars), rotation, local `vercel dev` testing.
- `docs/superpowers/specs/2026-12-22-tabstorm-design.md` — short design spec.
- `docs/superpowers/plans/2026-12-22-tabstorm-build.md` — task-by-task build plan (start here).
- `.opencode/skills/tabstorm-rules/SKILL.md` — mechanics guardrails for agents.
- Status.md — live tracker, decisions log, verification log, next actions.
- CONTRIBUTING.md — branching/commits/PR rules + verification gates for the 6-hour window.

### Reference

- Doc conventions mirror `sameershaik-07/NIMBUS_HACKATHON_2.0` (PRD/SRS/DEMO/AUDIT/ACCESS +
  DESIGN/Status/CHANGELOG/CONTRIBUTING + superpowers specs & plans), adapted to this PS.

## [0.1.0] — 2026-12-22 (playable build live)

### Added
- Scaffold on Vite 8.4 / React 19.3 / TS ~7.1 / Tailwind 4.3 (`@tailwindcss/vite`); no
  `tailwind.config.js` / `postcss.config.js`. Scripts: `dev`, `build`, `lint` (oxlint), `preview`,
  `typecheck` (`tsc -b`), `test` (vitest 5.1).
- `src/game/state.ts`, `waves.ts`, `rules.ts` (pure) with 40 unit tests; `waves.test.ts` + `rules.test.ts`.
- `src/game/loop.ts` (fixed 1/60 s rAF, DPR-aware canvas, 10 Hz HUD snapshots), `render.ts`
  (cards, lanes, action line, particles, shake, wave banner).
- `src/audio/osc.ts` — Web Audio oscillators only (beep/click/siren/combo/shieldHum/fanfare).
- `src/data/localFallback.ts` (40 cards, 8 apps, 14 must-handle), `src/lib/deck.ts` (local-first
  background AI swap), `src/lib/validateCards.ts` (shared sanitization/validation),
  `src/lib/storage.ts` (`tabstorm.muted`, `tabstorm.best`).
- React overlays: `StartScreen` (zero login wall, 3-line How to Play, big Play), `Hud`, `GameOver`,
  `TouchControls` (≥48 px), `DeckBadge`. `App.tsx` input map, pause, mute, DND, pointer targeting,
  keyboard cycling, aria-live announcements, reduced-motion support.
- `api/ai.ts` — self-contained Vercel standalone function (Web-standard `fetch` handler) calling
  the Gemini Interactions API with structured JSON output, OpenRouter fallback, bounded 4 s timeout,
  always HTTP 200 with `{cards, source, generatedAt}` + local fallback. `api/ai.test.ts` (10 tests).
- `public/favicon.svg` (inline SVG, no image assets), `vercel.json` SPA fallback (must not swallow
  `/api/*`), `.env.example` (names only).

### Verified
- `npm run typecheck` clean · `npm test` 50/50 passing · `npm run build` clean · `npm run lint`
  clean (no warnings).
- Playwright live smoke on `https://tabstorm.vercel.app`: Start Screen < 2 s, no login wall,
  `/api/ai?count=4` → 200 `source:"fallback"` (no key set) with correct clamping (99→24, abc→24),
  POST → 200, SPA deep links → 200. Console errors 0. Offline mid-game runs with no freeze.
  360 px viewport: no horizontal scroll, 48 px touch targets. GameOver + Play Again works.
- Vercel project `tabstorm` linked to `sameershaik-07/LARPATHON` with Git auto-deploy on `main`.

### Pending
- 90-second demo video and Devpost two sentences (copy ready in `docs/DEMO.md`).
- Optional: `GEMINI_API_KEY` env var for AI-generated card text; optional Name.com domain.
