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
| Scaffold / implementation | ⬜ Not started — begin at build-plan Task 1 |
| Vercel deploy | ⬜ Pending |
| Demo video / Devpost | ⬜ Pending (copy ready in `docs/DEMO.md`) |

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
| — | `npm run typecheck` / `npm test` / `npm run build` | ⬜ no code yet |
| — | Offline / rate-limit / `/api/ai` 200 checks | ⬜ pending deploy, see `docs/BACKEND_AUDIT.md` §3 |

## 4. Next actions (in order)

1. Restart OpenCode from a fresh shell (so `GITHUB_PERSONAL_ACCESS_TOKEN` reaches the server) and run
   `opencode mcp auth vercel` (or `/mcps` → vercel) to finish Vercel MCP OAuth.
2. Scaffold Vite 8 + React 19 + Tailwind 4 into the existing repo via a temp-dir scaffold
   (build-plan Task 1; repo `sameershaik-07/LARPATHON` already exists).
3. Follow `docs/superpowers/plans/2026-12-22-tabstorm-build.md` Task 1 → 12; `vercel link` /
   `vercel env add GEMINI_API_KEY` / deploy early (hello-world first to de-risk).
4. Record the 90-second video using `docs/DEMO.md` §3; paste Devpost copy; submit by 6:00 PM IST.
5. Optional: Name.com domain → Vercel Settings → Domains.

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
