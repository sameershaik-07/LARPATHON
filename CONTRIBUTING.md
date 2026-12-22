# Contributing (6-hour hackathon edition)

The build window is 11:45 AM–6:00 PM IST on Dec 22 2026. The goal is a playable URL by 6:00 PM,
not a perfect codebase. Read `AGENTS.md` and `docs/superpowers/plans/2026-12-22-tabstorm-build.md`
before starting.

## 1. Repo rules that matter for the submission

- The GitHub repo must be **public** and **created after 11:45 AM IST on Dec 22 2026**.
- `main` is the deploy branch: Vercel redeploys on every `git push`, so the live URL is always current.
- Never commit `.env*` (except `.env.example` with names only) or any API key. No `VITE_` secrets.

## 2. Branching & commits

- Short-lived `feat/<slug>`, `fix/<slug>`, `docs/<slug>` branches; push/PR to `main`.
- Solo or time-pressured? Direct commits to `main` are fine — a clean, frequent history is what
  matters. Conventional commits: `feat:`, `fix:`, `docs:`, `infra:`, `test:`.
- Commit after each build-plan task, not after a 2-hour silence. `git log --oneline` is evidence
  for the submission.

### PR / review expectation (if working with a teammate)

- Description: what changed, why, and evidence (screenshot, short clip, or command output).
- ≥1 peer review when time allows; keep the history linear (rebase, no merge commits).

## 3. Verification gates (before every push)

```bash
npm run typecheck     # tsc -b (project references), strict, no any
npm test              # vitest run — pure rules + waves
npm run build         # production bundle
```

Then the manual judge check:

- [ ] Incognito: Start Screen < 2 s, exactly 3 How-to-Play lines, big Play button, no login
- [ ] Play works with DevTools offline (local fallback deck), no loading spinner
- [ ] Audio only after click; `M` mutes; 0 console errors
- [ ] 360 px viewport: no horizontal scroll, ≥48 px targets
- [ ] No `VITE_` secret; `grep -R "sk-" dist/` empty; `.env` absent from `git status`
- [ ] On the deployed URL: `curl "$URL/api/ai?count=4"` → 200 with `source`

## 4. Documentation maintenance

- **`Status.md` on every code change** (new file, fix, decision).
- Behavior/architecture change → update `docs/PRD.md` / `docs/SRS.md` in the same step.
- Constants change → `src/game/state.ts` + SRS §4 + the rules tests, all in one commit.
- New findings from the AI backend → `docs/BACKEND_AUDIT.md` §3 verification log.

## 5. Scope discipline

No new dependencies beyond Vite/React/TS/Tailwind/vitest. No image, audio, or font assets. No
database or auth. If a feature does not serve the problem→mechanics table in `README.md`, it does not
go into the 6-hour build.
