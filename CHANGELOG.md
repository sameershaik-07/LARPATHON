# Changelog

All notable changes to this project. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `infra:`, `test:`).
Dates are in IST; the hackathon runs 11:45 AM–6:00 PM IST, Dec 22 2026.

## [Unreleased]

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
