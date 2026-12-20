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
- **Phases:** 0 and 1 are done; Phase 2 has started; Phases 3–5 haven't started.

## Open items (in priority order)
1. **Deploy the latest `main`** (`forge deploy`; Chase may have done it). Then check: on AC-1, press *Save Verification* without changing anything. It should say "no changes to save" and post **no** new comment. If a comment still appears, it's a real bug: write a failing test for `applyStep` in `src/lib/steps.js` first.
2. **Decide the submitter and the video owner** (Chase + Jonathan). This was due Sun 8 PM PT, so it's overdue; do it first.
3. **Validator (Phase 2):** add it to the AC workflow's transition to Done (`TESTING.md` §7). Check that it blocks an incomplete issue with "Missing: …" and lets a complete one through.
4. **`TESTING.md`:** change the wording to match the real Jira screens.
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
