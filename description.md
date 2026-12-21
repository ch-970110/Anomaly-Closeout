# Anomaly Closeout: handoff for Jonathan (and your agent)

Written Sun Dec 20 (PT) by Chase before he went to sleep. **Deadline: Tue Dec 22, 12:00 PM PT (Wed 4:00 AM Taiwan).** Target to submit: Tue 2 AM PT.

## What this is
A Forge app for the Codegeist 2026 Devpost hackathon. Category: Apps for Specialized Industries (aerospace). Bonus: Best Agents (Rovo).
- **Jira issue panel:** a 4-step closeout (Detect → Root cause → Corrective action → Verification). Each save posts a `[Closeout]` audit comment.
- **Workflow validator:** blocks closing an issue until all 4 steps have evidence.
- **Rovo agent "Anomaly Investigator":** 3 GET actions (get anomaly, find similar past anomalies, find test reports in Confluence).
- **Project page "Anomaly Closeout setup":** one click loads sample CubeSat data (16 Jira issues + 4 Confluence reports). Pressing it again creates nothing.

Full spec: `BUILD.md`. Detailed plan, phases and history: `PLAN.md`. Judge steps: `TESTING.md`. Decisions: `NOTES.md`. Devpost draft: `DEVPOST.md`.

## Where things stand
- Code is on **`main`**. 43 tests pass (`npm install && npm test`).
- **Chase owns the Forge app** (App ID `240de685-1f75-4d53-8ad5-772d7f0cf9f7`). **Don't run `forge register`.**
- It's deployed to the **development** environment on `one-atlas-b8i8p.atlassian.net`, in Jira and Confluence. The Jira space is "Anomaly Closeout" (key **AC**); the Confluence space is **ENGS**.
- **Passed live:** the panel (all 4 steps, comments, green banner), the agent (all 3 actions ran), the sample load and the no-duplicates reload, and the agent on AC-17 citing AC-2 and the EPS bench test page. Robustness: 3 new anomalies plus a 5,000+ character description all passed.
- **Phases:** 0, 1 and 2 are done. Phases 3–5 have not started.
- **Confirmed live on Sun Dec 20, deployed from `main` at `c17ed34`:** saving a step unchanged posts no comment (fixed in PR 5: storage reorders keys). The closure gate is on the AC workflow's Done transition: it blocked AC-22 with "Missing: …" and let it through once all 4 steps were recorded (PR 6: the validator needed `projectTypes` for team-managed). The view-only permission check from PR 4 is not yet tested with a second user.

- **Also confirmed live early Mon Dec 21 (`main` at `130d2d4`):** Jonathan's PR 7 works. History shows names and avatars. The agent links AC-2 at `https://one-atlas-b8i8p.atlassian.net/browse/AC-2` and flags AC-17 as a possible recurrence of AC-2. PR 9 stopped a false recurrence: AC-23, a reaction wheel squeal, is no longer called a repeat of AC-3. A recurrence now needs 3 shared search words.

## Status at Mon Dec 21, ~1 AM PT (Chase going to sleep). Start here, Jonathan
The dev site is done. **Phase 3 is next and urgent.** Its target was Mon 6 AM PT. The hard deadline is Tue 12:00 PM PT.
1. **Chase** (when he wakes): `forge deploy -e production`. In the Developer Console, turn on Distribution and copy the install link (record it in `DEVPOST.md`), and rename the app from "Anamoly". Jonathan can't do these until Chase adds him as a contributor.
2. **Jonathan:** once you have the link, install it on **your own** site (Jira + Confluence) and follow `TESTING.md` word for word, like a judge. Report anything that breaks with `forge logs -n 50`. Also test the view-only permission check with a second user.
3. **Either of you, now:** draft `VIDEO_SCRIPT.md` (under 5:00, public YouTube upload). Suggested recording: on Jonathan's production install, which has no "Dev" badge.
4. **Still undecided:** who submits and who records the video. Decide today.
5. On Jira's "What kind of work do you do?" onboarding screen: answer it once per account, or issue links open onto it. This is not our bug.

## Open items (in priority order)
1. ~~Deploy and re-check duplicate comments~~ Done Sun Dec 20.
2. **Decide the submitter and the video owner** (Chase + Jonathan). This was due Sun 8 PM PT, so it's overdue; do it first.
3. ~~Validator~~ Done Sun Dec 20 on AC (team-managed). The company-managed steps in `TESTING.md` §7 are still unchecked.
4. **`TESTING.md`:** §7 team-managed steps now match the live site. The rest still needs a word-for-word pass during the clean-site test.
5. **Robustness cases still to run:** no Confluence space, quotes in the text, a non-anomaly issue, and a user without permission. Also check that the report link in the agent's answer opens the ENGS page.
6. **`VIDEO_SCRIPT.md`** (Jonathan): it's referenced but missing. Under 5:00, English, no third-party logos or music, uploaded to YouTube as **public**.
7. **Chase only:** add Jonathan as a contributor in the Developer Console, and rename the app from "Anamoly" to "Anomaly Closeout".
8. **Known limit:** the agent shows twice in Rovo when the app is installed in both Jira and Confluence. Both copies answer the same; this is documented in `TESTING.md`.

## What's left (all times PT)
- **Phase 3, by Mon 6 AM:** run `forge deploy -e production` and `forge install -e production` (Jira + Confluence). In the Developer Console, open Distribution, turn on sharing and copy the install link into `DEVPOST.md`. **Clean-site test:** Jonathan installs from the link on his own site and follows `TESTING.md` word for word.
- **Phase 4, Mon:** record the video on the production install and finalise `DEVPOST.md`. **Code freeze Mon 6 PM.**
- **Phase 5:** submit by Tue 2 AM PT. The hard stop is Tue noon PT.
- Keep the site, the account and the production app alive until **Feb 15, 2027** (judging).
- If you're behind, cut in this order: polish, then extra validator variants, then extra robustness cases. **Never cut:** the sample loader, error handling, the clean-site test, or a public video.

## How to work (rules for you and your agent)
- Work on your own branch (`b/<topic>`) and open small PRs into `main`. Don't push to `main` or force-push.
- **Never ask for, print or commit an Atlassian API token, password or `.env` secret.** Run `forge login` yourself in your own terminal.
- A contributor's `forge deploy` to `development` **overwrites Chase's dev deploy**, so coordinate first or use your own site or environment.
- Fix bugs test-first: write a failing test in `test/*.test.js` (the fakes are in `test/helpers/mock-forge.js`), make `npm test` pass, then validate the manifest with `node -e 'require("@forge/manifest").validate(false,"manifest.yml")'`.
- `manifest.yml` scope or module changes need `forge install --upgrade` on the site.
- No real company names or trademarks in the sample data or the UI.
- Report anything broken with `forge logs -n 50` output.

## Code map
- `manifest.yml`: modules and scopes.
- `src/resolvers/panel.js`, `src/frontend/panel.jsx`: the issue panel.
- `src/resolvers/setup.js`, `src/frontend/setup.jsx`: the setup page and sample loader.
- `src/validator/requireEvidence.js`: the closure gate (fails closed).
- `src/actions/*.js` and `prompts/investigator.md`: the Rovo agent.
- `src/lib/`: shared helpers (Jira, Confluence, storage, closeout rules, keywords, ADF).
- `data/`: the sample anomalies and test reports.
