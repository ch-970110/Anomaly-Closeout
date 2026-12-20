# NOTES

Decisions, deviations from the build spec, and open questions. Newest first.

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
1. **Rovo action payload shape.** The code accepts inputs both at the top level of the payload and under `payload.inputs`, and reads the open issue from `payload.context.jira.issueKey`. Every action logs payload *keys* (no content) on each call: run `forge logs` after the first Rovo chat and record the real shape here.
2. **Issue panel icon.** `icon: resource:icons;closeout.svg` passes schema validation; if deploy rejects it, use an absolute https icon URL.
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
