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
| — | `npm run typecheck` / `npm test` / `npm run build` | ⬜ no code yet |
| — | Offline / rate-limit / `/api/ai` 200 checks | ⬜ pending deploy, see `docs/BACKEND_AUDIT.md` §3 |

## 4. Next actions (in order)

1. Create the **new public GitHub repo** (after 11:45 AM IST today) and scaffold Vite + Tailwind.
2. Follow `docs/superpowers/plans/2026-12-22-tabstorm-build.md` Task 1 → 12.
3. Import into Vercel, set `GEMINI_API_KEY`, deploy early (hello-world first to de-risk).
4. Record the 90-second video using `docs/DEMO.md` §3; paste Devpost copy; submit by 6:00 PM IST.
5. Optional: Name.com domain → Vercel Settings → Domains.

## 5. Known blockers / watch items

- Provider choice follows the available key (PRD §9 Q1): Gemini uses the Interactions API
  (`response_format: {type:"text", mime_type:"application/json", schema}`), OpenRouter uses
  `response_format: {type:"json_schema", ...}`. A mismatch degrades to the fallback deck, never a
  crash. Gemini does not enforce `minLength`/`maxLength` — `validate()` must.
- Browser/MCP automation for GitHub pages was offline in this session; repo facts were verified via
  `git clone`, `git ls-remote` and the GitHub REST API instead.
