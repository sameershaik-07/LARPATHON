# ⚡ TABSTORM — Survive the Notification Flood

[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.1-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?logo=vercel&logoColor=white)](https://vercel.com/)

> **LARPATHON 2026 — "Turn Your Real Problem Into a Playable Game"**
> A 90-second arcade game about trying to finish one focused task while twenty notifications hit your screen.

The real problem: I'm a student/dev trying to ship one task before a deadline, and WhatsApp, Discord,
GitHub, Instagram, Gmail and calendar pings keep pulling me out of flow. TABSTORM turns the *actual
coping strategies* — triage, honest snoozing, and Do Not Disturb — into falling-card mechanics.
Your **Focus Bar** is your health; the **Task Progress** bar is your win condition. Ignoring everything
doesn't win either, because the task only moves while you're in flow.

**Status:** docs complete (`docs/PRD.md` = what, `docs/SRS.md` = how, `docs/superpowers/plans/` = build order).
Implementation starts from Task 1 of the build plan. Live tracker: [`Status.md`](Status.md).

---

## 📋 Table of Contents

- [Problem → mechanics mapping](#-problem--mechanics-mapping)
- [High-Level Design (HLD)](#-high-level-design-hld)
- [Low-Level Design (LLD)](#-low-level-design-lld)
- [System Architecture & Workflow](#-system-architecture--workflow)
- [Key Features & Highlights](#-key-features--highlights)
- [Git Branching & Workflow Strategy](#-git-branching--workflow-strategy)
- [API Contract & JSON Examples](#-api-contract--json-examples)
- [Data Model](#-data-model)
- [Vercel Deployment & Secrets](#-vercel-deployment--secrets)
- [Security & Production Hardening](#-security--production-hardening)
- [Troubleshooting & Diagnostic Matrix](#-troubleshooting--diagnostic-matrix)
- [Local Setup Guide](#-local-setup-guide)
- [Cost](#cost)
- [Repository layout](#repository-layout)
- [Documentation](#documentation)
- [Submission checklist](#submission-checklist)
- [License](#license)

---

## 🎯 Problem → mechanics mapping

The problem statement's own example (Sricharan's commute) is a three-column table. This is ours —
**lead the Devpost description and the 90-second video with this table**, it is the judging artifact.

| Game Element | The Problem | How You Solve It |
|---|---|---|
| **Focus Bar** | Every ping that lands drains focus; zero ends the run | Protect attention instead of clearing every card |
| **Falling notification cards** (3 lanes) | Pings arrive faster than you can read them | Triage, don't react: **Dismiss / Defer / Do Now** |
| **Snooze Debt** | "I'll reply later" piles up and comes back | Defer is cheap now, expensive later — batch honestly |
| **Do Now** | Actually answering someone costs a big focus chunk | Spend focus only on genuinely must-handle pings |
| **DND Shield** (3 charges, cooldown) | Constant interruption | The real fix: Do Not Disturb — stops spawns, regenerates focus |
| **Task Progress bar** | The work only moves while focus ≥ 50 and no Do Now is pending | Ignoring everything also fails — teaches balance, not dodging |
| **Throttle Alarm + 5 waves** | Storms escalate near the deadline | Bank shield charges, ride the spike, keep a combo streak |
| **Boss: `@everyone` burst** | Group-project moment where everyone pings at once | Clear debt first, then shield |
| **End screen** | — | Deep Work Score, time in flow, task %, one line back to the real day |

---

## 🏗 High-Level Design (HLD)

```mermaid
flowchart TD
    subgraph Browser["Browser (no login, no assets to load)"]
        UI["React 19 + Tailwind 4: Start / HUD / Game Over"]
        Canvas["HTML5 canvas + requestAnimationFrame<br/>falling cards, particles, bars"]
        Audio["Web Audio API oscillators<br/>beep / click / siren / combo"]
        Deck["src/lib/deck.ts<br/>LOCAL_DECK + background AI swap"]
    end

    subgraph Vercel["Vercel project"]
        Static["Static Vite build"]
        Fn["api/ai.ts → GET /api/ai<br/>serverless, secret key server-side"]
    end

    AI["Gemini / OpenRouter API"]

    UI -->|"Start / Retry / mute"| Canvas
    Canvas -->|"10 Hz state snapshot"| UI
    Canvas --> Audio
    Deck -->|"cards"| Canvas
    Deck -->|"fetch('/api/ai'), 5 s timeout, non-blocking"| Fn
    Fn -->|"4 s timeout, key from env"| AI
    Fn -.->|"any failure: 200 fallback deck"| Deck
    Static --> UI
```

**One-directional dependency:** the game never waits on the network. `LOCAL_DECK` is enough to play a
complete round; the AI function only refreshes card text for later waves.

---

## 🔍 Low-Level Design (LLD)

### LLD-1 — First 200 ms: zero login wall

```mermaid
sequenceDiagram
    autonumber
    actor Judge as Judge
    participant UI as Start Screen (React)
    participant G as Game loop (rAF)
    participant A as AudioContext
    participant F as api/ai.ts

    Judge->>UI: Open live URL
    UI->>UI: Render 3-line How to Play + big Play button
    Judge->>UI: Click Play (first user gesture)
    UI->>A: new AudioContext() + resume()
    UI->>G: start(LOCAL_DECK) — synchronously, no await
    UI->>F: fetch('/api/ai?count=24') (background, AbortSignal.timeout 5000)
    G->>UI: first frame < 16 ms
    F-->>UI: {cards, source:"ai"|"fallback"} → swap deck for next wave
```

### LLD-2 — One card resolution (pure function, unit-tested)

```mermaid
sequenceDiagram
    autonumber
    actor P as Player
    participant I as Input handler
    participant R as rules.ts (pure)
    participant S as GameState (mutable ref)
    participant C as Canvas + Audio

    P->>I: 1/Dismiss · 2/Defer · 3/Do Now · Space/DND
    I->>R: resolve(state, action, targetCard)
    R-->>S: focusΔ, scoreΔ, comboΔ, debtΔ, missedΔ
    S->>C: spawn particles, flash card, beep/combo chord
    C->>C: next fixed 1/60 s step continues (no React re-render)
    S->>UI: HUD snapshot at 10 Hz
```

---

## ⚙ System Architecture & Workflow

1. **Single-page Vite + React + TypeScript + Tailwind app.** React owns Start / HUD / Game Over
   overlays; one `<canvas>` owns the 60 fps simulation and rendering.
2. **Fixed-timestep loop** (`src/game/loop.ts`): `requestAnimationFrame` + accumulator at 1/60 s,
   max frame delta 0.25 s (tab-away protection), interpolated draw. Game state lives in a mutable
   ref; the React HUD re-renders from a 10 Hz snapshot, never per frame.
3. **Pure rules** (`src/game/rules.ts`): triage resolution, focus/progress math, combo and scoring.
   These are the only functions with unit tests — everything else is wiring.
4. **Zero audio files**: `src/audio/osc.ts` builds short oscillator envelopes; `AudioContext` is
   created on the first Play click (autoplay policy), master gain 0.15, `M` toggles mute.
5. **Crash-proof AI deck**: `src/data/localFallback.ts` ships ~40 cards. `src/lib/deck.ts` starts
   on it, then attempts one background `fetch('/api/ai')`; success swaps in fresh AI text for the
   next wave, any failure silently keeps local data with a small "offline deck" badge.
6. **One serverless function** `api/ai.ts` (Vercel auto-exposes `/api/*`). Secret Gemini/OpenRouter
   key lives **only** in Vercel Environment Variables. No `VITE_` secret, no committed `.env`.
7. **Waves**: 5 × 18 s, spawn interval 1.6 → 0.65 s, card speed 110 → 230 px/s, `@everyone` boss
   burst at t=72 s. A Web Audio siren announces each wave ("throttle alarm").
8. **Win/lose**: Task Progress 100% → "Shipped it!"; Focus ≤ 0 → "Burnout"; 90 s with progress
   < 100% → "Almost shipped". Round ends with Deep Work Score + real-day takeaway.

---

## ✨ Key Features & Highlights

- **Zero login wall** — judges land on a crisp Start Screen with 3-line How to Play and a big Play button.
- **Arcade-snappy** — canvas falling cards, screen shake, particles, neon HUD bars, 60 fps fixed step.
- **Zero assets** — no images, fonts, or audio files; Web Audio oscillators + system fonts only.
- **Real coping strategies as mechanics** — Dismiss / Defer / Do Now / DND, with Snooze Debt so
  procrastination has a cost.
- **AI-generated notification text** with a **local fallback array** — never freezes on rate limits.
- **Keyboard + touch** — `1/2/3`/`J/K/L`, `Space`, `M`, `Enter`, plus ≥48 px on-screen buttons;
  no horizontal scroll at 360 px.
- **90-second rounds** — a judge can play a full run inside a judging slot.

---

## 🌿 Git Branching & Workflow Strategy

New **public** GitHub repo created **after 11:45 AM IST, Dec 22 2026** (submission rule).
`main` is the deploy branch: every `git push` triggers a Vercel redeploy of the live game URL.

```mermaid
flowchart LR
    main["main - public, auto-deploys"]
    feat["feat/* - mechanics"]
    fix["fix/* - judge-day fixes"]
    docs["docs/* - docs only"]

    feat -->|"push / PR"| main
    fix -->|"push / PR"| main
    docs -->|"push / PR"| main
```

Conventional commits: `feat:`, `fix:`, `docs:`, `infra:`, `test:`. Keep commits small and frequent —
the repo's history is part of the submission. See [`CONTRIBUTING.md`](CONTRIBUTING.md).

---

## 🔌 API Contract & JSON Examples

One endpoint: **`GET /api/ai?count=24`** (Vercel serverless function `api/ai.ts`).
Same-origin, so no CORS configuration. Always returns HTTP 200, even on AI failure — the client
must never see a 5xx or a hang.

```json
{
  "cards": [
    {
      "id": "ai-3f9c",
      "app": "WhatsApp",
      "sender": "Project group",
      "text": "bro final deck send pani? 10 min lo",
      "priority": "must-handle",
      "tone": "urgent"
    },
    {
      "id": "ai-71ab",
      "app": "Instagram",
      "sender": "Reels",
      "text": "3 people you may know posted",
      "priority": "can-ignore",
      "tone": "noise"
    }
  ],
  "source": "ai",
  "generatedAt": 1766390000000
}
```

Failure / rate-limit / no key / cold-start timeout response (identical shape):

```json
{ "cards": [ "…40 local cards…" ], "source": "fallback", "generatedAt": 1766390000000 }
```

| Field | Contract |
|---|---|
| `app` | Whitelist only: `WhatsApp`, `Discord`, `Instagram`, `Gmail`, `GitHub`, `Calendar`, `Slack`, `LinkedIn` — drives card color/icon |
| `sender` | ≤ 32 chars, sanitized (no HTML/control chars) |
| `text` | ≤ 90 chars, sanitized, no real personal data |
| `priority` | `"must-handle"` \| `"can-ignore"` |
| `tone` | `"urgent"` \| `"work"` \| `"social"` \| `"noise"` |
| `count` | 1–24, default 24; invalid values fall back to 24 |
| `source` | `"ai"` \| `"fallback"` — shown as the small deck badge |

Full contract, prompt, timeouts and validation: [`docs/SRS.md`](docs/SRS.md) §7 and
[`docs/BACKEND_AUDIT.md`](docs/BACKEND_AUDIT.md).

---

## 🗄 Data Model

The game has **no database, no accounts, no persistence** except two `localStorage` keys
(`tabstorm.muted`, `tabstorm.best`). All state is in memory inside one `GameState` ref.

```ts
type Priority = "must-handle" | "can-ignore";
type AppName = "WhatsApp" | "Discord" | "Instagram" | "Gmail"
             | "GitHub" | "Calendar" | "Slack" | "LinkedIn";

interface Card {
  id: string; app: AppName; sender: string; text: string;
  priority: Priority; tone: "urgent" | "work" | "social" | "noise";
  lane: 0 | 1 | 2; y: number; speed: number;
  isDebt: boolean; reenterAt?: number;
}

interface GameState {
  phase: "start" | "playing" | "paused" | "over";
  elapsed: number; focus: number; progress: number;
  cards: Card[]; debt: Card[]; activeCardId: string | null;
  combo: number; bestStreak: number; score: number; triagePoints: number;
  missed: number; flowSeconds: number; handled: number;
  shieldCharges: number; shieldUntil: number; shieldCooldownUntil: number;
  pendingDoNowUntil: number;
  wave: number; deckSource: "ai" | "fallback"; outcome?: "shipped" | "burnout" | "almost";
}
```

Exact interfaces, constants and formulas: `docs/SRS.md` §3–§6.

---

## 🔄 Vercel Deployment & Secrets

| Step | Action |
|---|---|
| 1 | Create a **new public GitHub repo** after 11:45 AM IST Dec 22 2026 |
| 2 | `git init && git add . && git commit -m "feat: TABSTORM playable game" && git push -u origin main` |
| 3 | Vercel → **Add New → Project → Import Git Repository** |
| 4 | Project Settings → Environment Variables → add `GEMINI_API_KEY` (or `OPENROUTER_API_KEY`) |
| 5 | **Deploy** — Vercel detects Vite; `api/ai.ts` becomes `/api/ai` |
| 6 | Every subsequent `git push` redeploys the live URL automatically |
| 7 | Optional: Name.com promo code → register domain → Vercel Settings → Domains |
| 8 | Paste the live URL into Devpost as **Playable Game Link** |

Secrets rule: **never** put the key in `src/`, never prefix it with `VITE_` (Vite inlines those
into the browser bundle), never commit `.env`, never paste it in chat or screenshots. See
[`docs/API_KEYS.md`](docs/API_KEYS.md).

`vercel.json` (SPA fallback only — do **not** add a rewrite matching `/api/*`):

```json
{ "rewrites": [ { "source": "/(.*)", "destination": "/index.html" } ] }
```

After the first deploy: `curl -s "$URL/api/ai?count=4"` must return HTTP 200 with `source: "ai"` or
`"fallback"`. Vercel resolves `/api/*` functions before rewrites; verify this on the live URL.

---

## 🛡 Security & Production Hardening

1. **Key containment**: `process.env.GEMINI_API_KEY` read only inside `api/ai.ts`; the browser bundle
   contains no key, no endpoint URL, no `.env`.
2. **Server-side validation**: AI output is parsed, app-whitelisted, length-capped and sanitized
   before it reaches the client. AI text is rendered as canvas `fillText` / React text, never HTML.
3. **Bounded work**: server `AbortSignal.timeout(4000)`, client `AbortSignal.timeout(5000)`, one
   in-flight fetch, `count` capped at 24, `Cache-Control: no-store`.
4. **Fail-open, not fail-closed**: every error path returns `200` with `source: "fallback"`.
5. **No PII**: cards are fictional; nothing is logged or persisted server-side.
6. **Autoplay policy**: audio starts only after the Play click; mute persists and is respected.

---

## 💡 Troubleshooting & Diagnostic Matrix

| Symptom | Cause | Fix |
|---|---|---|
| Silent game (no beeps) | `AudioContext` created before a user gesture | Create/resume it inside the Play click handler |
| Start button does nothing | Code awaits `fetch('/api/ai')` before starting | Start synchronously on `LOCAL_DECK`; fetch in background |
| `/api/ai` 404 on Vercel | Function not at repo-root `api/ai.ts`, or rewrite swallowed `/api/*` | Move file, remove matching rewrite, redeploy |
| `/api/ai` returns 500 | Unhandled AI error / bad JSON | Wrap the whole handler; always `200` + fallback deck |
| Cards blurry on retina | Canvas sized in CSS px only | Scale by `devicePixelRatio`, `ctx.setTransform(dpr,…)`, handle resize |
| Game jumps after tab switch | Unclamped rAF delta | Clamp frame delta to 0.25 s, fixed 1/60 accumulator |
| HUD stutters | React re-render at 60 fps | Mutable ref state + 10 Hz HUD snapshot |
| 360 px screen scrolls sideways | Fixed-width canvas / HUD | Canvas sized to container, HUD flex-wrap, no `min-width` |
| Key leaked in bundle | `VITE_GEMINI_API_KEY` used | Rename to server-only var, rotate key, redeploy |
| AI cards show HTML/emoji mess | No sanitization/whitelist | Validate in `api/ai.ts`; never `innerHTML` |

---

## 💻 Local Setup Guide

Prerequisites: **Node 22+** (current LTS), npm, git. No database, no cloud account, no API key needed to play.

```bash
# 1. Scaffold (Vite 8.4 template: React 19.3, TS ~7.1, oxlint)
npm create vite@latest . -- --template react-ts
npm i
npm i tailwindcss @tailwindcss/vite      # Tailwind 4.3
npm i -D vitest                          # 5.1

# 2. Config: vite.config.ts -> plugins: [react(), tailwindcss()]
#    src/index.css       -> @import "tailwindcss";
#    package.json scripts -> add "typecheck": "tsc -b", "test": "vitest run"

# 3. Run
npm run dev            # http://localhost:5173 — Start Screen instantly
npm run typecheck
npm test               # pure rules.ts unit tests
npm run build
```

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server (HMR). `/api/ai` is **not** served here → game plays on the local deck by design |
| `npm run typecheck` | `tsc -b` over the template's project references, strict, zero-`any` |
| `npm test` | `vitest run` on `src/game/rules.ts` and `src/game/waves.ts` |
| `npm run build` | Production bundle → Vercel static output |
| `vercel dev` | Optional: exercises `api/ai.ts` locally (needs the secret in `.env.local`, gitignored) |
| `curl "$URL/api/ai?count=4"` | Post-deploy smoke test; must be 200 with `source` field |

`npm run dev` showing a 404 for `/api/ai` is expected and is itself the fallback test.

---

## Cost

| Item | Basis | Cost |
|---|---|---|
| Vercel Hobby | Static hosting + serverless function, hackathon-scale traffic | $0 |
| Gemini / OpenRouter free tier | ≤24 generated cards per round, one background call | $0 |
| Assets, audio, CDN, DB | None (Web Audio oscillators, no files, no DB) | $0 |
| Name.com domain (optional prize) | Larpathon promo code | $0 with promo |

**≈ $0 idle, $0 per judge play.** AI is optional garnish, so a rate limit changes card text only,
never the ability to play.

---

## Repository layout

```text
index.html                     Vite entry (title, theme-color, icon)
package.json                   scripts: dev / build / lint / preview / typecheck / test
vite.config.ts                 react() + tailwindcss() plugins
vitest.config.ts               tests: src/**/*.test.ts + api/**/*.test.ts (node env)
tsconfig*.json                 app + node + api project references, strict TS ~7.1
vercel.json                    SPA fallback only (must not swallow /api/*)
src/main.tsx src/App.tsx       React shell: start/play/pause/over state machine + input
src/index.css                  @import "tailwindcss"; + scanline/pulse/reduced-motion CSS
src/game/state.ts              types, tunables, initialState(), createDeckCard()
src/game/rules.ts              PURE: resolve(), step(), activateShield(), scoring, snapshot
src/game/rules.test.ts         rules tests (focus, progress gate, debt, DND, outcomes)
src/game/waves.ts              wave table (5 x 18 s), waveAt(), bossPicks()
src/game/waves.test.ts         wave boundary + boss tests
src/game/loop.ts               rAF fixed 1/60 s step + DPR canvas + 10 Hz HUD snapshots
src/game/render.ts             canvas draw (cards, lanes, action line, particles, banner)
src/audio/osc.ts               Web Audio oscillators: beep/click/siren/combo/shieldHum/fanfare
src/lib/deck.ts                LOCAL_DECK start + one background /api/ai fetch per round
src/lib/validateCards.ts       shared sanitize + validateCards() for api and client
src/lib/storage.ts             muted + best score (localStorage)
src/data/localFallback.ts      40 cards (8 apps, 14 must-handle) — crash-proof deck
src/components/                StartScreen Hud GameOver TouchControls DeckBadge
api/ai.ts                      ONLY server-side file; Gemini Interactions API + fallback
api/ai.test.ts                 function tests (fallback, 429, timeout, sanitize, providers)
docs/                          PRD SRS DEMO BACKEND_AUDIT API_KEYS HACKATHON_GUIDE
docs/superpowers/specs/        design spec
docs/superpowers/plans/        task-by-task build plan
.opencode/skills/tabstorm-rules/SKILL.md  mechanics guardrails for agents
.agents/skills/ skills-lock.json          17 installed agent skills (game-dev + UI + deploy)
.claude/skills/playwright-cli/            Playwright CLI skill (browser playtests, video)
opencode.json                              project MCP servers (context7, gemini-docs, vercel, github, chrome-devtools)
AGENTS.md DESIGN.md Status.md CHANGELOG.md CONTRIBUTING.md README.md
```

### Agent tooling (installed 2026-12-22)

`vercel` CLI 69.7.0 (logged in) · `playwright-cli` 0.1.27 + Chromium · Vercel plugin
(`opencode plugin list`) · project skills (`npx -y skills@1.12.1 list`) · MCPs
(`opencode mcp list`; finish GitHub/Vercel auth per `AGENTS.md` §8). The game itself needs none of
these at runtime — they only accelerate docs lookup, browser playtests, and deploys.

## Documentation

- [Product requirements](docs/PRD.md) · [System/engineering spec](docs/SRS.md) · [Design & feel](DESIGN.md)
- [Demo runbook + 90-sec video script](docs/DEMO.md) · [Hackathon guide](docs/HACKATHON_GUIDE.md)
- [AI backend audit](docs/BACKEND_AUDIT.md) · [Safe API key handoff](docs/API_KEYS.md)
- [Build plan (start here)](docs/superpowers/plans/2026-12-22-tabstorm-build.md) · [Design spec](docs/superpowers/specs/2026-12-22-tabstorm-design.md)
- [Agent instructions](AGENTS.md) · [Status tracker](Status.md) · [Contributing](CONTRIBUTING.md)

### Doc-set mapping (from `NIMBUS_HACKATHON_2.0`)

| Reference repo doc | TABSTORM equivalent |
|---|---|
| `README.md`, `AGENTS.md`, `DESIGN.md`, `Status.md`, `CHANGELOG.md`, `CONTRIBUTING.md` | same names, rewritten for this PS |
| `docs/PRD.md`, `docs/SRS.md`, `docs/DEMO.md` | same names, this PS's requirements/engineering/judge runbook |
| `docs/BACKEND_AUDIT.md` | same name, AI-backend risk register + acceptance tests |
| `docs/AWS_ACCESS.md` | [`docs/API_KEYS.md`](docs/API_KEYS.md) — safe Vercel/Gemini key handoff |
| `docs/superpowers/specs/`, `docs/superpowers/plans/` | TABSTORM design spec + task-by-task build plan |
| `.opencode/skills/nimbus-rules` | [`.opencode/skills/tabstorm-rules`](.opencode/skills/tabstorm-rules/SKILL.md) |
| — | [`docs/HACKATHON_GUIDE.md`](docs/HACKATHON_GUIDE.md) (new: guide constraints + submission clock) |

## Submission checklist

- [ ] Playable game link (Vercel live URL) pasted in Devpost as **Playable Game Link**
- [ ] Public GitHub repo created after **11:45 AM IST, Dec 22 2026**
- [ ] 90-second demo video (real problem → mechanics → live URL)
- [ ] Two sentences on Devpost (ready-to-paste copy in `docs/DEMO.md`)
- [ ] Optional: Name.com domain connected in Vercel → Settings → Domains

## License

MIT — see [`LICENSE`](LICENSE) in the new repo.
