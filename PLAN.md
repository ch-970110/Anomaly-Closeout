# Anomaly Closeout: plan to submission

## Context
Codegeist 2026 deadline: **Tue Dec 22, 12:00 PM PT** (Wed 4:00 AM Taiwan). Now: Sat Dec 19, ~6 PM PT.
- The MVP code is written and 43 tests pass (`npm test`). PR ch-970110/Anomaly-Closeout#1 is **merged into `main`** (Sat Dec 19, after Checkpoints 1 and 2 passed live).
- Chase registered the app (App ID `240de685-1f75-4d53-8ad5-772d7f0cf9f7`, still misspelled "Anamoly"), deployed it to the development environment, and installed it in Jira on `one-atlas-b8i8p.atlassian.net`. The Confluence install may still be pending. A Kanban space exists.
- **Nothing has been checked on the real site yet.** Panel, setup page, agent, loader and validator have only run against test fakes.
- The two-person split changed: Chase owns the app; Jonathan (Taiwan, PT+16; flying per the build plan) shares the work. **Submitter and video owner are undecided.**

Goal: a judge installs from the link on a clean site, follows `TESTING.md`, and sees everything in the video working.

## Handoff: Chase → Jonathan (Sat Dec 19, ~midnight PT / Sun 4 PM Taiwan)

**Read this first, Jonathan.** Everything is on **`main`** (`git checkout main && git pull`); work on your own `b/...` branch and open small PRs. Chase owns the Forge app; **do not run `forge register`**.

### Working on the dev site (`one-atlas-b8i8p.atlassian.net`, development env)
- Installed in Jira + Confluence.
- **Issue panel works:** all 4 steps saved on AC-1, `[Closeout] … recorded by` comments posted, banner turned green.
- **Rovo agent works:** Anomaly Investigator is listed; "Investigate AC-1" ran all 3 actions with no errors and answered in the fixed format, honestly saying history was thin.
- A bug found live (duplicate audit comment on a repeated save) was fixed in `472cb6c`.

### Also confirmed (Claude in Chrome run, Sat ~midnight PT)
- Setup page shows under the space's **More** tab (labelled "Dev").
- **Load sample CubeSat data** (project AC, Confluence space ENGS): 16 anomalies + 4 reports created, 0 failed. A second press created 0 (idempotent).
- Agent on **AC-17** ("EPS bus voltage drops to 6.1 V…"): cited past anomaly **AC-2** (high confidence), reused its fix, and referenced the "[Demo CubeSat] EPS bench test" page. **Checkpoint 2's main check passes.**

### Open issues for Jonathan
1. **Two "Anomaly Investigator" entries** in the Rovo agent picker. Unverified guess: one per install (Jira + Confluence). Check whether both answer, and whether a judge installing in both products sees two. If so, document it in TESTING.md or find the documented fix.
2. Not checked: the agent's answer cites the report by name, but nobody has verified the link opens the ENGS page.
3. Jira's own "What kind of work do you do?" onboarding screen appears on direct URLs. Not our bug; mention it in TESTING.md only if it confuses the clean-site test.

### Your next steps (Phase 1, then Phase 3 testing)
1. Ask Chase to add you as a contributor in the Developer Console (he may have already). Then `forge login` with **your own** token.
2. Anything not confirmed above: test it on Chase's site if he gave you access, otherwise on your own `forge site provision` site after `forge deploy` + `forge install`. Note: a contributor's `forge deploy` to `development` overwrites Chase's dev deploy, so coordinate or use `forge environments` (check the docs).
3. Robustness list in Phase 1 step 4. Report failures with `forge logs -n 50` output to Claude Code on this branch; it writes a failing test, fixes, and pushes.
4. Commit `VIDEO_SCRIPT.md` to the repo.
5. Decide with Chase **who submits and records the video** (deadline Sun 8 PM PT = Mon 12 PM Taiwan).

## Approach
Risk first, then a relay across time zones. Each phase ends at a checkpoint; don't start the next phase until it passes. Chase works Pacific daytime, Jonathan works Taiwan daytime (Pacific night), and they hand off through the PR and `NOTES.md`. Claude fixes reported bugs at any hour; each fix is tested and pushed to the branch.

## Phases (all times PT)

### Phase 0: smoke test on the dev site (Chase, Sat evening, now)
1. `forge install -p Confluence -s one-atlas-b8i8p.atlassian.net -e development`
2. Check the 3 surfaces: the issue panel on a test item, **Anomaly Closeout setup** (space tab row → More / +), **Anomaly Investigator** in Rovo → Agents.
3. Ask the agent about the test item; paste the output of `forge logs -n 50` to Claude.
4. Add Jonathan as a contributor in the Developer Console; rename the app to "Anomaly Closeout"; rename the space to "DCS Anomalies".

**Checkpoint 1:** the panel saves a step and posts a `[Closeout]` comment, and the agent answers. *If the agent is missing from Rovo, stop and fix that first (the Best Agents bonus depends on it).*

### Phase 1: full demo on dev (Jonathan overnight Sat to Sun; Claude fixes)
1. Jonathan: `forge login` with his own token; check how `forge environments` lets him use his own environment so he doesn't overwrite Chase's dev deploy (or test only on Chase's site).
2. Press **Load sample CubeSat data** (with a Confluence space). Expect 16 issues + 4 pages; press again and expect 0 new.
3. Run the agent demo on "EPS bus voltage drops to 6.1 V…": it should cite the past brownout anomaly + the EPS bench test page.
4. Robustness (build spec M6): 3 hand-typed anomalies not in the sample data (e.g. "Star tracker loses lock after solar panel deploy"), no Confluence space, 5,000+ character description, quotes in the text, a non-anomaly issue, a user without permission.
5. Commit `VIDEO_SCRIPT.md` to the repo (it's referenced but missing) so the demo can be checked against it.
6. Report each failure in `NOTES.md` or a PR comment with `forge logs` output; Claude fixes and pushes, then Jonathan or Chase redeploys (`forge deploy`).

**Checkpoint 2:** the M4 accept check passes on seeded data and on a new anomaly; the loader is idempotent.

### Phase 2: closure gate + docs truth (Chase, Sun daytime)
1. Add the validator using `TESTING.md` §7 on the dev site; check that it blocks an incomplete anomaly with the "Missing: …" message and passes a complete one.
2. Correct `TESTING.md` wording to the real Jira UI (remove every "verify on site").
3. Decide **submitter + video owner** (by Sun 8 PM PT, so the video and form aren't left to the last day).
4. Merge PR #1 into `main` once Checkpoints 1 and 2 pass.

**Checkpoint 3:** the validator works; TESTING.md matches the screens.

### Phase 3: ship for judges (Chase, Sun evening; Jonathan tests overnight)
1. `forge deploy -e production`; `forge install -e production` on the dev site (Jira + Confluence); repeat Checkpoint 1 on production.
2. Developer Console → Distribution → turn on sharing → copy the **installation link**; record the link + App ID in `DEVPOST.md`.
3. **Clean-site test:** Jonathan installs from the link on his own provisioned site (a different account, so it's a true judge setup) and follows `TESTING.md` word for word. Claude fixes anything that breaks.

**Checkpoint 4 (by Mon 6 AM PT):** a fresh site goes from install to the full demo by following TESTING.md alone.

### Phase 4: video + submission draft (Mon)
1. Video owner records it per `VIDEO_SCRIPT.md` on the production install (<5:00, English, no third-party logos or music). Upload to YouTube as **public**.
2. Claude finalises `DEVPOST.md` (pitch, modules, category fit, Best Agents text); the submitter pastes it into the form.
3. Polish (build spec M7: history display, setup explainer) **only if Checkpoint 4 passed**, and redeploy production only with a re-run of the clean-site test.
4. **Code freeze Mon 6 PM PT.**

### Phase 5: submit (Mon night to Tue morning)
- Target: submit by **Tue 2 AM PT** (= Tue 6 PM Taiwan, the original target). Hard stop Tue 12:00 PM PT.
- The submitter ticks their own eligibility and rules boxes; the other accepts the Devpost team invite.
- Keep the account, site and production app alive through Feb 15, 2027.

## Cut list (cut in this order if behind)
1. M7 polish and any dashboard. 2. Team-managed vs company-managed validator steps beyond the one we tested (say which we tested). 3. Extra robustness cases beyond the 3 new anomalies.
Never cut: the sample-data loader, error handling, the clean-site test, a public video.

## Critical files
- `manifest.yml` (owner: Chase; scope/module changes need `forge install --upgrade`)
- Fix-prone backend: `src/resolvers/setup.js` (loader), `src/actions/*.js`, `src/lib/jira.js`, `src/lib/confluence.js`
- UI: `src/frontend/panel.jsx`, `src/frontend/setup.jsx`
- Docs: `TESTING.md`, `NOTES.md`, `DEVPOST.md`, `VIDEO_SCRIPT.md` (to add)
- Reuse: `missingSteps()` / `isComplete()` in `src/lib/closeout.js` for any new readiness logic; test fakes in `test/helpers/mock-forge.js` for every fix.

## Verification
- Every Claude fix: a failing test first in `test/*.test.js`, then `npm test` green, then manifest validation, then push.
- Checkpoints 1–4 above are the end-to-end checks, run on the real site by a person, with `forge logs` as evidence.
- Final check = Checkpoint 4 (clean-site install by a second account following TESTING.md only).

## After submission: free up Chase's laptop
Only after the submission is in and `git status` shows everything pushed to GitHub. Deleting local files does **not** affect judging (the app runs on Atlassian), but until ~Feb 15, 2027: **never** `forge uninstall`, delete the app in the Developer Console, or deactivate the dev site.
1. `forge logout`, then revoke the API token at id.atlassian.com (Security, API tokens).
2. Remove `~/Anomaly-Closeout` (code is on GitHub), the npm cache (`npm cache clean --force`), the Forge CLI (`npm uninstall -g @forge/cli`), and, if Node isn't used for anything else, nvm (`~/.nvm` plus its lines in `~/.zshrc`).
3. Claude gives the exact commands at that point, or runs them with Chase's confirmation if the laptop is connected to the session.
