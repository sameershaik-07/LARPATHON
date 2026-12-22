# TABSTORM — Live status tracker

**Event:** LARPATHON · Dec 22, 2026 · 11:45 AM–6:00 PM IST
**Rule:** update this file on every code change (new file, fix, decision). If behavior changes,
update `docs/PRD.md` / `docs/SRS.md` in the same step.

## 1. Phase

| Phase | State |
|---|---|
| PS selection | ✅ Notification overload while trying to focus → TABSTORM |
| Problem statement extraction | ✅ `pdftotext -layout "LARPATHON Problem Statement.pdf" -` (1 page) |
| Reference repo study | ✅ `sameershaik-07/NIMBUS_HACKATHON_2.0` cloned; doc conventions mirrored |
| Documentation set | ✅ Complete (this file included) |
| Public repo + docs push | ✅ `sameershaik-07/LARPATHON` (public, created 12:15 PM IST) — `main` @ `6957f70` |
| Phase 0 — docs reconciled with current Vercel/Gemini/Tailwind/Vite docs | ✅ `70ec9e9` (SRS §2/§7, README, AGENTS, build plan, audit, guide) |
| Phase 1–4 — tooling, skills, plugin, MCP config | ✅ Vercel CLI 69.7.0 (logged in), Playwright CLI + Chromium, 17 project skills + playwright skill, Vercel plugin, 5 project MCPs wired |
| Scaffold + implementation (Tasks 1–10) | ✅ Vite 8 + React 19 + Tailwind 4, canvas loop, Web Audio, HUD, rules, waves, /api/ai, 50 tests |
| Vercel deploy | ✅ https://tabstorm.vercel.app (project `tabstorm`, Git auto-deploy connected) |
| Demo video / Devpost | ⬜ Pending (script + copy ready in `docs/DEMO.md`) |

## 2. Decisions log

| # | Decision | Why | Source |
|---|---|---|---|
| D1 | Pick notification overload over the traffic example and other suggested ideas | Authentic to a hackathon day, maps to falling cards/bars/alarms/beeps, differentiated | `docs/HACKATHON_GUIDE.md` §1 |
| D2 | Local deck first, AI fetch background-only | Crash-proof rule B5 | SRS ADR-1 |
| D3 | `/api/ai` always 200 with `source` | No client error UI, no judging-day freeze | SRS ADR-2 |
| D4 | One canvas + ref state + 10 Hz HUD | 60 fps without React churn | SRS ADR-3 |
| D5 | Pure `rules.ts` only unit-tested | 6-hour timebox | SRS ADR-5 |
| D6 | 90 s round, 5 × 18 s waves, boss at 72 s | Judge completes a full run in a slot | SRS §5 |
| D7 | Progress gated by `focus ≥ 50` | Ignoring everything must not win (PS "not just dodging") | PRD FR-104 |
| D8 | Doc set mirrors NIMBUS_HACKATHON_2.0 structure | User request; familiar conventions | `README.md` § Documentation |

## 3. Verification log

| Date | Check | Result |
|---|---|---|
| 2026-12-22 | Read PS PDF via `pdftotext` | ✅ 1 page, full text extracted |
| 2026-12-22 | GitHub API + `git ls-remote` for reference repo | ✅ reachable, public, HEAD `03d33b7` |
| 2026-12-22 | Cloned reference repo, read README/AGENTS/PRD/SRS/DEMO/DESIGN/AUDIT/ACCESS + superpowers spec & plan | ✅ conventions identified |
| 2026-12-22 | Cross-checked PDF/guide constraints against doc set | ✅ F1–F4, B1–B5 mapped in `docs/HACKATHON_GUIDE.md` |
| 2026-12-22 | Secret scan (`ghp_`/`github_pat_`/`sk-`/`AIza`), `.gitignore` + `.env.example` (names only) | ✅ no credential-like strings, no `.env` files |
| 2026-12-22 | HTTPS git auth via `~/.config/gh/larpathon-git-credential.sh` (helper fixed; token never printed) | ✅ `git push --dry-run` + real push succeeded |
| 2026-12-22 | Push doc set to `sameershaik-07/LARPATHON` `main` (conventional commit `docs:`) | ✅ 18 files, commit `6957f70`, remote HEAD matches local |
| 2026-12-22 | Phase 0 doc reconciliation with live docs (Vercel Functions `fetch(request)`, Gemini Interactions API, Vite 8.4/React 19.3/TS 7.1/Tailwind 4.3, `tsc -b`) | ✅ commit `70ec9e9` pushed |
| 2026-12-22 | Install Vercel CLI via `vercel.com/setup.sh` | ✅ 69.7.0, `vercel whoami` → `sameer004shaik-9996` |
| 2026-12-22 | Install Playwright CLI 0.1.27 + `install --skills` + Chromium/FFmpeg | ✅ skill at `.claude/skills/playwright-cli`, browsers in `~/.cache/ms-playwright` |
| 2026-12-22 | Install project skills via `npx -y skills@1.12.1 add … -a opencode -y` | ✅ 17 skills in `.agents/skills/`, `skills-lock.json` v2 (13 gamedev + 2 vercel-labs + 2 anthropics); `skills@latest` 1.12.2 tarball 404 → pin 1.12.1 |
| 2026-12-22 | `opencode plugin add github:vercel/vercel-plugin` | ✅ plugin installed to global config; `opencode plugin list` shows `vercel-plugin e970b37`; its skills advertised in-session |
| 2026-12-22 | `opencode mcp add` + project `opencode.json` (context7, gemini-docs, vercel, github, chrome-devtools) | ✅ `opencode mcp list`: chrome-devtools/context7/gemini-docs connected; github pending env in daemon; vercel needs OAuth |
| 2026-12-22 | GitHub MCP endpoint probe with PAT header (`initialize`, `X-MCP-Toolsets: context,repos`) | ✅ HTTP 200 text/event-stream (token via file, never printed) |
| 2026-12-22 | Export `GITHUB_PERSONAL_ACCESS_TOKEN` from `~/.config/gh/larpathon.pat` in `~/.bashrc` | ✅ new interactive shell shows var set (len 40) |
| 2026-12-22 | Scaffold Vite 8.4 + React 19.3 + Tailwind 4.3 into existing repo; added `api/ai.ts` + tests | ✅ `npm run typecheck` clean, `npm test` 50 passed, `npm run build` clean, `npm run lint` clean (2 warnings fixed) |
| 2026-12-22 | Vercel link + production deploy | ✅ project `tabstorm` created, GitHub auto-deploy connected, `https://tabstorm.vercel.app` live |
| 2026-12-22 | Live smoke test (Playwright CLI, real browser) | ✅ Start Screen 3 lines + big Play, `/api/ai` 200 fallback (no key), no console errors, 360 px no h-scroll, 48 px touch targets, offline mid-game runs with no freeze, GameOver + Play Again works |
| 2026-12-22 | UI pass: dynamic score pops, bar glow, entrance fade, responsive HUD, combo re-animation, narrow-card tag, safe-area padding | ✅ typecheck + 50 tests + build + lint clean; live smoke 0 console errors on desktop + mobile |
| 2026-12-22 | Full-code audit fixes: id dedupe (client + `/api/ai`), unique deck-wrap ids, `MAX_CARDS` cap for boss/debt, reduced-motion canvas FX, combo SFX milestone guard, keyboard/pointer guards, shared action-line helper | ✅ `npm test` 57/57, `npm run typecheck` clean, `npm run lint` clean, `npm run build` clean |
| 2026-12-22 | Hackathon-winning upgrades: achievements (5 local badges), share-score button, mobile haptics, combo multiplier HUD, achievement counters on start screen | ✅ `npm test` 59/59, typecheck/lint/build clean |
| 2026-12-22 | Option 2 upgrades implemented: Focus Report, Coach Hints, Share Card; round summary tracking in state/rules; 62 tests | ✅ `npm test` 62/62, typecheck/lint/build clean |
| 2026-12-22 | Full upgrade batch: difficulty presets, daily seeded challenge, custom inbox, settings panel, colorblind/reduced-motion modes, focus prescription, async challenge links, browser notification reminders, URL seed loading | ✅ `npm test` 62/62, typecheck/lint/build clean |
| 2026-12-22 | Remaining upgrades batch: adaptive director, ghost replay, co-op standup, localization (EN/HI), screen-reader mode, AI inbox rewrite endpoint | ✅ `npm test` 62/62, typecheck/lint/build clean |
| 2026-12-22 | Focus Storm color redesign across UI/canvas/CSS; verification clean | ✅ `npm test` 62/62, typecheck/lint/build clean |
| — | `npm run typecheck` / `npm test` / `npm run build` | ✅ 50/50 tests, clean typecheck and build |
| — | Offline / rate-limit / `/api/ai` 200 checks | ⬜ pending deploy, see `docs/BACKEND_AUDIT.md` §3 |

## 4. Next actions (in order)

1. Record the 90-second demo video using `docs/DEMO.md` §3 (open with the real problem, then the
   mechanics table, then offline fallback + live URL) — capture with Playwright CLI
   `video-start`/`video-chapter` or any screen recorder.
2. Paste the two-sentence Devpost copy from `docs/DEMO.md` §5 and set **Playable Game Link** to
   `https://tabstorm.vercel.app`; attach the video and the public repo.
3. (Optional, improves card text) `vercel env add GEMINI_API_KEY production` (paste your key),
   then `vercel --prod` — or add the key in Vercel → Project Settings → Environment Variables.
   With no key, `/api/ai` returns `source:"fallback"` and the game is fully playable (verified).
4. (Optional, $250 prize) Name.com promo code → register domain → Vercel Settings → Domains.
5. Optional tooling cleanup: restart OpenCode from a fresh shell so GitHub MCP + project skills load;
   run `opencode mcp auth vercel` for Vercel MCP.
6. Submit to Devpost before 6:00 PM IST.

## 5. Known blockers / watch items

- Provider choice follows the available key (PRD §9 Q1): Gemini uses the Interactions API
  (`response_format: {type:"text", mime_type:"application/json", schema}`), OpenRouter uses
  `response_format: {type:"json_schema", ...}`. A mismatch degrades to the fallback deck, never a
  crash. Gemini does not enforce `minLength`/`maxLength` — `validate()` must.
- GitHub MCP header uses `{env:GITHUB_PERSONAL_ACCESS_TOKEN}`; the running OpenCode daemon predates
  the `~/.bashrc` export, so it reports `Authorization header is badly formatted` until restarted
  from a fresh shell. Direct endpoint probe with the PAT returns HTTP 200.
- Vercel MCP reports `needs authentication` until `opencode mcp auth vercel` / `/mcps` OAuth is done;
  the `vercel` CLI is already logged in.
- `npx -y skills@latest` currently 404s on the 1.12.2 tarball; pin `skills@1.12.1`.
- `playwright-cli install --skills` wrote its skill to `.claude/skills/` (not `.agents/skills/`);
  OpenCode discovers `.claude/skills`, so it is available, while `skills list` marks it untracked.
- Vercel plan is Hobby: no custom memory config, 300 s function max, single region; `/api/ai`
  timeout is 4 s so this is fine.
