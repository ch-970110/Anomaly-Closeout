# NOTES

Decisions, deviations from the build spec, and open questions. Newest first.

## 2026-12-21: agent links, named history, recurrence (tested on fakes, not yet on a live site)
- **Links the agent cites use the site's own URL.** Issue links were built from `issue.self`, and Confluence links from the search response's `_links.base`. Through Forge these may be API gateway URLs (`https://api.atlassian.com/ex/...`) that don't open for a person. `src/lib/site.js` now gets the site from `GET /rest/api/3/serverInfo` (`baseUrl`; needs no scope), then from the issue open in Rovo, and moves any gateway URL onto it. If the site can't be found, the link is left out rather than broken. The sample loader uses the same helper for the report links it saves as verification evidence.
- **The panel's History shows who did each step** (UI Kit `User`), and the Verification step shows who last verified and a link to the evidence. Only `https://` evidence becomes a link.
- **find-similar-anomalies returns `pattern`.** `recurring` is true when a closed anomaly in the same subsystem matched on symptom keywords; a subsystem-only match doesn't count. The prompt tells the agent to call it a possible recurrence and to check whether the earlier corrective action holds.
- No manifest change, so no reinstall: `forge deploy` is enough.

## 2026-12-20: two fixes found in code review (tested on fakes, not yet on a live site)
- **Saving a step now needs Jira's Edit issues permission on that issue.** Forge storage has no Jira permissions, so a view-only user could complete the closeout and open the closure gate, with no audit comment. `saveStep` asks `GET /rest/api/3/mypermissions?issueId=…&permissions=EDIT_ISSUES` as the user before writing, and saves nothing if the answer is no or the check fails. Scope `read:jira-work` covers it, so no reinstall is needed.
- **Loading sample data again now retries closing past anomalies that are still open.** Before, a rerun skipped every existing issue, so a workflow problem on the first run left the agent with no closed anomalies to search.

## 2026-12-20: first live run on the dev site (one-atlas-b8i8p, development env)
- Installed in Jira and Confluence. **Anomaly Investigator appears in Rovo.** Asked "Investigate AC-1": all three actions ran in order with no errors (`forge logs`, 07:27 UTC).
- **Rovo payload confirmed live:** `payload keys = <inputs…>, context, orgId`; `context keys = jira, agentId, accountId, cloudId, moduleKey, userAccess`. Inputs (`issueKey`, `keywords`, `subsystem`) are top-level, as the code expects.
- Test space key is **AC** (AC-1 = "test anomaly").

## 2026-12-20: who owns the Forge app
- **Chase registers and owns the Forge app** (`forge register` from Chase's Atlassian account). This changes section 2/2b of the build spec, where A (Jonathan) owned it.
- Chase commits the real `app.id` in `manifest.yml`. **Jonathan must not run `forge register`**: a second register creates a second app, and only one App ID goes on the Devpost form.
- Chase adds Jonathan as a contributor in the Developer Console, so Jonathan can deploy to his own development environment with his own `forge login`.
- The Developer Console steps in M8 (turn on sharing, copy the **installation link** and **App ID**) are Chase's. Chase keeps the app deployed and the account active through judging (Jan 5 to Feb 3, 2027; winners around Feb 15, 2027).
- Each person tests on their own `forge site provision` site; production deploys go through Chase.

## 2026-12-20: checked against developer.atlassian.com
- **Rovo action payload (was open question 1): settled.** Inputs arrive at the top level of the payload; on an issue view, `payload.context.jira` holds `issueKey`, `issueId`, `projectKey` and `url`. The docs warn that inputs are filled in by the LLM and can be wrong, while the context is deterministic. `issueKeyFrom()` now uses the input only if it is a well-formed key, then falls back to `context.jira.issueKey`, then to the key in `context.jira.url`. Covered by a test.
- **Panel icon (was open question 2): settled.** `icon: resource:<resource key>;<relative path>` is the documented syntax for UI Kit, so `resource:icons;closeout.svg` is correct.
- **Action inputs:** `required: true` is documented and mandatory for each input; the manifest has it.
- Still open: scopes (`forge lint` on first deploy) and the validator UI wording.

## 2026-12-20: first build pass (cloud session, no Atlassian login)

### What exists
- All MVP code is written: issue panel, setup page with the sample-data loader, workflow validator, Rovo agent with 3 GET actions and its prompt, sample data (15 closed + 1 open anomaly, 4 test reports).
- 40 unit/integration tests (`npm test`) run the backend against in-memory fakes of `@forge/api` and `@forge/kvs`, including a full sample load run twice (idempotency) and the validator paths.
- `manifest.yml` passes the official `@forge/manifest` schema validator (the one `forge lint` uses). Both UI Kit files and the backend bundle with esbuild.
- **Nothing has been deployed yet.** `forge lint`, `forge register` and `forge deploy` need Jonathan's `forge login`.

### How the APIs were checked
developer.atlassian.com was blocked from the build container, so the Forge APIs were checked against the published npm packages instead:
- module keys and required fields: `@forge/manifest` JSON schema (`rovo:agent`, `action` with `actionVerb: GET` + `inputs`, `jira:workflowValidator`, `jira:issuePanel`/`jira:projectPage` with `render: native`)
- `prompt: resource:prompts;investigator.md`: confirmed in `@forge/manifest` string-resource interpolator
- UI Kit components and props: `@forge/react` + `@atlaskit/forge-react-types` (ProgressTracker items, DatePicker `onChange(value: string)`, Select)
- KVS: `@forge/kvs` (`kvs.get/set`); resolver `context.accountId` comes from the runtime principal (`@forge/resolver` source)

### Deviations from the spec
- `app.id` in `manifest.yml` is a **placeholder** (all zeros). Jonathan runs `forge register` (it rewrites the id) before the first deploy.
- `@forge/kvs` is used instead of the older `storage` export of `@forge/api` (the current package).
- `find-similar-anomalies` uses a 4-step ladder instead of 3: same subsystem + all keywords, same subsystem + any keyword, any subsystem + any keyword, same subsystem only. Reason: JQL `text ~ "a b c"` requires all the words in practice, which returns nothing for most real wording. Results are ranked by strategy, then keyword overlap with the summary.
- `verifiedBy` is always the account that saves the Verification step (server side), not a free-text field. That makes the audit trail trustworthy, which is the point of the app.
- The project page shows on every Jira project (no display condition). That's fine for the demo; a display condition could hide it later.
- The chosen Confluence space is stored app-wide (`settings:reportSpaceKey`). `find-test-reports` searches that space first and widens to the whole site if it finds nothing.

### Open questions to settle on the first deploy (M1)
1. ~~**Rovo action payload shape.**~~ (settled, see above) The code accepts inputs both at the top level of the payload and under `payload.inputs`, and reads the open issue from `payload.context.jira.issueKey`. Every action logs payload *keys* (no content) on each call: run `forge logs` after the first Rovo chat and record the real shape here.
2. ~~**Issue panel icon.**~~ (settled, see above) `icon: resource:icons;closeout.svg` passes schema validation; if deploy rejects it, use an absolute https icon URL.
3. **Scopes.** Listed in the manifest: `read:jira-work write:jira-work read:jira-user storage:app search:confluence read:confluence-content.summary read:space:confluence read:page:confluence write:page:confluence`. `forge lint` will report any missing ones.
4. **Validator UI wording** in TESTING.md is marked "verify on site" where unsure.

### Robustness cases covered by tests so far
- bad / unknown / invisible issue key (action returns an error object, never throws)
- project with no similar anomalies (honest "history is thin" note)
- no Confluence space chosen (loader names the report instead of linking; closeouts are still complete)
- Confluence 403 or missing (actions and setup page degrade with a message)
- keywords with quotes and JQL/CQL special characters (escaped and stripped)
- 6,000-character input (capped at 5,000)
- validator with no record, an incomplete record, a complete record, and no issue id (fails closed)
- audit comment failure (step still saved, warning shown)

Still to test on a real site (M6): user without project permission, the panel on a non-anomaly issue, the loader on a team-managed project and on a company-managed one.
