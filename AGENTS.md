# TABSTORM — Project Instructions

Read this before touching any code. Companion docs: `docs/PRD.md` (what), `docs/SRS.md` (how),
`docs/superpowers/plans/2026-12-22-tabstorm-build.md` (build order).
Mechanics guardrails: `.opencode/skills/tabstorm-rules/SKILL.md`.

For any game-development task, load the `router` skill first and follow the skill it points to.

## 1. What this is

A 90-second browser arcade game for **LARPATHON 2026** ("Turn Your Real Problem Into a Playable
Game"). Real problem: notification overload while trying to finish one focused task before a
deadline. The game must show what the problem feels like **and** how it is actually handled —
triage, honest snoozing, and Do Not Disturb — not just dodge falling cards.

**Hard timebox:** 11:45 AM → 6:00 PM IST, Dec 22 2026 (6 h). Submit by 6:00 PM:
playable link, public GitHub repo created after 11:45 AM today, 90-second demo video,
two Devpost sentences. Full rules in `docs/HACKATHON_GUIDE.md`.

**Live tracker: `Status.md`** — update on every code change (new file, fix, decision). If a change
affects behavior, update `docs/PRD.md` / `docs/SRS.md` in the same step.

## 2. Commands

| Task | Command |
|---|---|
| Scaffold | `npm create vite@latest . -- --template react-ts` (Vite 8.4, React 19.3, TS ~7.1) |
| Deps | `npm i && npm i tailwindcss @tailwindcss/vite && npm i -D vitest` |
| Tailwind 4 wiring | `tailwindcss()` in `vite.config.ts`; `@import "tailwindcss";` in `src/index.css` (no config files) |
| Dev server | `npm run dev` (http://localhost:5173) |
| Typecheck | `npm run typecheck` (`tsc -b` — template uses solution-style project references) |
| Unit tests | `npm test` (`vitest run`, pure rules only) |
| Production build | `npm run build` |
| Test serverless locally | `vercel dev` (optional; needs gitignored `.env.local`) |
| Deploy smoke | `curl -s "$URL/api/ai?count=4"` → 200 with `source` field |
| Create + push repo | `git init && git add . && git commit -m "feat: TABSTORM playable game" && git push -u origin main` |

Add `typecheck` and `test` scripts to `package.json`; the Vite template ships `dev`, `build`, `lint`
(`oxlint`), `preview` only.

Installed tooling (see §8): `vercel` CLI, `playwright-cli` (+ skills), project skills in
`.agents/skills/`, Vercel plugin, and MCPs in `opencode.json` (Context7, Gemini Docs, Vercel, GitHub,
Chrome DevTools).

## 3. Architecture invariants (never violate)

1. **Zero login wall.** Judges land directly on a Start Screen with 3-line "How to Play" + big Play
   button. No auth, no onboarding, no loading screen, no external asset/CDN fetch.
2. **The game starts on `src/data/localFallback.ts`.** `fetch('/api/ai')` is background-only,
   never awaited on the Start Screen. Any slow call, 429, 500, or offline device keeps the game
   fully playable on local cards.
3. **Secret keys never reach the browser.** `api/ai.ts` alone reads `GEMINI_API_KEY` /
   `OPENROUTER_API_KEY` from Vercel Environment Variables. No `VITE_` prefix for secrets.
   Never commit `.env` or paste keys in chat/screenshots.
4. **`/api/ai` always returns HTTP 200** with `{cards, source, generatedAt}`, even on failure
   (`source: "fallback"`). Client and server both use bounded timeouts (5 s / 4 s).
5. **Audio is generated, not loaded.** Only Web Audio oscillators in `src/audio/osc.ts`; zero audio
   files. `AudioContext` is created/resumed inside the first user gesture.
6. **One `<canvas>`, one rAF loop.** Fixed 1/60 s timestep with max frame delta 0.25 s. Game state
   in a mutable ref; React HUD updates from a 10 Hz snapshot — no per-frame React re-render.
7. **Rules are pure.** All focus/progress/combo/score math lives in `src/game/rules.ts` and is unit
   tested. Render/audio/input only read state.
8. **`Task Progress` only advances while `focus ≥ 50` and no Do Now is pending.** Ignoring every
   card must not win — this is the mechanic that answers the problem statement.
9. **Vercel `/api/*` is filesystem-resolved before rewrites.** `vercel.json` may contain an SPA
   fallback but must not swallow `/api/*`; verify with curl after first deploy.

## 4. Conventions

- TypeScript `strict`, no `any` (use `unknown` + narrowing). Card/AI shapes defined once in
  `src/game/state.ts` and reused by `api/ai.ts` via a shared type import; never duplicate shapes.
- `src/game/state.ts` holds every tunable constant (`ROUND_SECONDS`, `FOCUS_MAX`, rates, penalties,
  wave table). No magic numbers scattered in components; SRS §4 is the source of truth for values.
- AI output is data, never instructions: whitelist `app`, cap `sender`/`text` length, strip control
  chars, render as text (never `innerHTML`).
- Error handling: try/catch + `AbortSignal.timeout`; console errors only for developer diagnostics,
  never a player-facing error dialog that stops the round.
- Mobile: ≥48 px touch targets, no horizontal scroll at 360 px, canvas DPR-aware and resize-safe.
- Conventional commits: `feat:`, `fix:`, `docs:`, `infra:`, `test:`.

## 5. Verification checklist (run before every push)

- [ ] `npm run typecheck` clean
- [ ] `npm test` green (rules + waves)
- [ ] `npm run build` clean
- [ ] Incognito: Start Screen visible < 2 s, Play works with no network (DevTools offline)
- [ ] `/api/ai` returns 200 with `source` on the live URL
- [ ] No `VITE_` secret, no `.env` in `git status`, no key in `dist/` (`grep -R "sk-" dist/`)
- [ ] 360 px viewport: no horizontal scroll, buttons ≥48 px
- [ ] Audio only after click; `M` mute works; 0 console errors

## 6. GitHub / Vercel workflow

- New **public** repo created after 11:45 AM IST Dec 22 2026; `git push -u origin main`.
- `main` is the deploy branch: every push auto-redeploys the live Vercel URL.
- Add `GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) in Vercel → Project Settings → Environment
  Variables → Deploy. Optional Name.com domain in Settings → Domains.
- Paste the live URL into Devpost as **Playable Game Link**.

## 7. Directory map

```text
api/ai.ts                    ONLY server-side file; secret key + AI prompt + fallback
src/game/state.ts            types + constants + initial state
src/game/rules.ts            PURE scoring / triage / progress / waveAt
src/game/loop.ts             rAF fixed timestep
src/game/render.ts           canvas drawing
src/game/waves.ts            wave table + spawn scheduler + boss burst
src/audio/osc.ts             oscillator helpers
src/lib/deck.ts              LOCAL_DECK + background AI swap
src/lib/storage.ts           muted + best score
src/data/localFallback.ts    ~40 cards (crash-proof)
src/components/              StartScreen Hud GameOver TouchControls DeckBadge
docs/PRD.md docs/SRS.md      product + engineering specs
docs/DEMO.md                 judge runbook + 90-sec video script + Devpost copy
docs/HACKATHON_GUIDE.md      condensed rules + submission checklist
docs/API_KEYS.md             safe key handoff (replaces AWS_ACCESS.md role)
docs/BACKEND_AUDIT.md        AI backend risk register + acceptance tests
DESIGN.md                    look, feel, screens, audio, a11y
Status.md                    living tracker — update on every change
docs/superpowers/specs/      short design spec
docs/superpowers/plans/      task-by-task build plan
```

## 8. OpenCode tooling (installed 2026-12-22)

This doc set mirrors the `NIMBUS_HACKATHON_2.0` repository's documentation conventions
(PRD/SRS/DEMO/AUDIT/ACCESS + DESIGN/Status/CHANGELOG/CONTRIBUTING + superpowers specs & plans).

| Need | Installed | Notes |
|---|---|---|
| Game-dev skills | `.agents/skills/` (17): `router`, `game-loop`, `game-jam`, `prototype-fast`, `web-game-playtest`, `game-feel`, `game-ui-ux`, `audio-design`, `input-systems`, `physics-tuning`, `performance-optimization`, `game-docs`, `card-game` + `frontend-design`, `webapp-testing`, `web-design-guidelines`, `deploy-to-vercel` | installed with `npx -y skills@1.12.1 add … -a opencode -y`; pinned in `skills-lock.json`; restore with `npx -y skills@1.12.1 install` |
| Mechanics guardrails | `.opencode/skills/tabstorm-rules/SKILL.md` | authored here, committed |
| Browser automation | `playwright-cli` 0.1.27 + skill `.claude/skills/playwright-cli/` + Chromium/FFmpeg in `~/.cache/ms-playwright` | `playwright-cli install --skills` wrote to `.claude/skills` (OpenCode discovers it); uses `google-chrome` by default |
| deploy smoke / web playtest | `vercel` CLI 69.7.0 at `~/.local/bin/vercel` (logged in as `sameer004shaik-9996`) | `vercel link`, `vercel dev`, `vercel env add GEMINI_API_KEY`, `vercel --prod`; Vercel plugin `vercel-cli`/`env-vars` skills available |
| Vercel plugin | `github:vercel/vercel-plugin` in `~/.config/opencode/opencode.json` | `opencode plugin list` shows it; telemetry off with `VERCEL_PLUGIN_TELEMETRY=off` |
| MCPs (project `opencode.json`) | `context7`, `gemini-docs`, `vercel`, `github`, `chrome-devtools` (+ global `browse`, `rea`, `sonarqube`, `opencode_console`) | verify with `opencode mcp list` |

MCP auth gotchas (state at install time):
- `github` uses `Authorization: Bearer {env:GITHUB_PERSONAL_ACCESS_TOKEN}` with
  `X-MCP-Toolsets: context,repos`. The var is exported from `~/.bashrc` by reading
  `~/.config/gh/larpathon.pat`. The already-running OpenCode server predates that export, so GitHub
  MCP shows `failed: Authorization header is badly formatted` until OpenCode is restarted from a
  fresh shell. If missing, `export GITHUB_PERSONAL_ACCESS_TOKEN="$(cat ~/.config/gh/larpathon.pat)"`.
- `vercel` MCP needs interactive OAuth: run `opencode mcp auth vercel` (or `/mcps` → vercel → sign in)
  in the OpenCode TUI. Until then it reports `needs authentication`; the `vercel` CLI works regardless.
- `chrome-devtools` runs `npx -y chrome-devtools-mcp@latest --no-usage-statistics`; it needs Chrome
  (`/usr/bin/google-chrome` present).
- Pin the skills CLI: `npx -y skills@latest` currently resolves to a missing `1.12.2` tarball (404);
  use `skills@1.12.1`.

No MCP or skill is required to build or play the game — they only speed up docs lookup, browser
testing, and deploys.
