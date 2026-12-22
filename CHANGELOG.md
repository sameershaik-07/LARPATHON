# Changelog

All notable changes to this project. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `infra:`, `test:`).
Dates are in IST; the hackathon runs 11:45 AM–6:00 PM IST, Dec 22 2026.

## [Unreleased]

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

## [0.1.0] — pending first playable build

Planned: scaffold, canvas loop, rules, HUD/audio/screens, `api/ai.ts`, Vercel deploy.
