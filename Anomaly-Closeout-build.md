# Anomaly-Closeout-build.md

Build spec for **Claude Code**. Put this file in the repo root and tell Claude Code: "Read Anomaly-Closeout-build.md and work through the milestones in order. Stop at each STOP line and tell me what I need to do."

Companion files: `BUILD.md` (why and scope), `VIDEO_SCRIPT.md` (the demo the app must be able to perform).

---

## 0. Context for the agent

You are building **Anomaly Closeout**, an Atlassian Forge app for the **Codegeist 2026** hackathon (Devpost).

- **Deadline:** Tue Dec 22, 2026, 12:00 PM PT. Jonathan aims to submit by Tue Dec 22, 6:00 PM Taiwan time (5:00 AM ET). There is no slack after Mon Dec 21 (Taiwan). Ship the MVP first, then polish.
- **Category:** Apps for Specialized Industries (aerospace). **Bonus:** Best Agents (Rovo).
- **User:** university CubeSat and rocketry teams that log test anomalies in Jira.
- **One-line pitch:** every anomaly goes through Detect, Root cause, Corrective action, Verification. A Rovo agent finds similar past anomalies and Confluence test reports and drafts a root cause. Jira refuses to close the ticket without verification evidence, and every step leaves an audit trail.

### How it will be judged (shape every decision around this)
- Stage One is pass/fail: it must be a Forge app that really uses Jira, Confluence and Rovo.
- Stage Two scores five criteria at 20% each. Ties are broken in this order: **Technological implementation, Design, Potential impact, Innovation, Presentation**.
- The rules ask for real tech, "not a shallow wrapper or a single hardcoded demo path". **The agent and panel must work on any anomaly a judge types, not only the seeded one.**
- **Judges install the app on their own Atlassian site** from an installation link, and the app must "function as depicted in the video". So nothing may depend on data or config that only exists on our dev site. That is why milestone 6 (one-click sample data) is part of the MVP.
- Everything user-facing is in **English**.

---

## 1. Hard rules for the agent

1. **Don't touch credentials.** Never ask for, print, store or commit an Atlassian API token, password or `.env` secret. `forge login` is Jonathan's step.
2. **Never commit secrets.** Keep a `.gitignore` with `node_modules/`, `.env*` and `*.log`.
3. **Commit after each milestone**, with a clear message, on the working branch of whoever is driving you (see section 2b). Don't create remotes, force-push or push to `main`. The two humans merge.
4. **Verify Forge APIs instead of guessing.** Forge changes often. Before writing a module, check its manifest reference on developer.atlassian.com, or use the Forge MCP server if Jonathan has added it (section 9). Run `forge lint` after every manifest change. If this spec disagrees with current docs, follow the docs and note the change in `NOTES.md`.
5. **Rovo actions are read-only (`actionVerb: GET`).** The agent drafts and a human applies the draft in the panel. This is a design choice, not a gap: "AI drafts, engineer signs off".
6. **Keep responses small and fast.** Keep each Rovo action response well under 1 MB, return at most 10 search results, and aim for under 10 s per call.
7. **No third-party trademarks or real organizations in sample data or UI.** The team is "Demo CubeSat Team" and the satellite is "DCS-1". No NASA, SpaceX, ESA or university names.
8. **Don't change Jonathan's Atlassian site settings or Developer Console settings yourself.** Where a step needs the site admin UI, write the click-by-click steps and STOP.
9. **Robustness beats features.** If time runs short, cut stretch items, never error handling.

---

## 2. Steps only Jonathan can do

| When | Step |
|---|---|
| Before milestone 1 | Install Node 22 LTS. Run `npm install -g @forge/cli@latest`, then `forge login` with his own API token. |
| Before milestone 1 | Have the **free Rovo-enabled Codegeist dev site** from the Devpost Dec 11 mail ready. Don't use a regular Cloud trial. |
| Milestone 1 | Run `forge install` the first time, or confirm the site and product prompts. Approve the app's permission screen in the browser. |
| Milestone 3 | Add the workflow validator to the project's workflow in Jira settings, following the steps Claude Code writes. |
| Milestone 8 | Turn on sharing in the Developer Console (Distribution) to get the **installation link**, and copy the **App ID**. |
| Milestone 8 | Install the link on a second clean site and follow the judge testing steps. |
| Submission | Fill in Devpost, tick the eligibility and rules boxes, and submit. That is his alone. |

## 2b. Two-person team

This is a **two-person build**: Jonathan (**A**) and a teammate (**B**). Each runs their own Claude Code on this same file. Split the work so the two never edit the same files at once.

| Owner | Milestones | Owns these files |
|---|---|---|
| **A: Jonathan** | M1 skeleton, M2 panel, M3 validator, M8 deploy and ship | `manifest.yml`, `src/lib/closeout.js`, `src/resolvers/panel.js`, `src/validator/`, `src/frontend/panel.jsx`, `TESTING.md` |
| **B: teammate** | M4 Rovo actions and prompt, M5 sample data and setup page, M6 robustness tests | `src/actions/`, `prompts/`, `data/`, `src/lib/keywords.js`, `src/lib/confluence.js`, `src/resolvers/setup.js`, `src/frontend/setup.jsx`, `DEVPOST.md` |
| Shared | | `src/lib/jira.js`, `src/lib/adf.js`, `src/index.js`, `NOTES.md` (small edits, merge often) |

Rules for working in parallel:
- **A creates the Forge app and owns `manifest.yml`.** B asks A for manifest changes (new module, scope or resource) by writing them in the pull request description, and A merges them. This avoids the most common conflict.
- **A and B agree the data model in section 4 first** and don't change it without telling each other, because B's actions and loader read A's closeout record.
- **One Git repo, branches `a/...` and `b/...`**, small pull requests into `main`, and merge at least twice a day. Each person runs `npm test` and `forge lint` before opening a pull request.
- **Each person tests on their own Forge development environment** if Forge supports it for this app (check `forge environments` in the docs), so their deploys don't overwrite each other. Only A deploys to production (M8).
- **B needs access to the app** to deploy it. A adds B as a contributor in the Developer Console (check the current docs for where). B runs `forge login` with B's own token. Never share tokens.
- B can keep building while A is on the Sat Dec 19 flight. Plan the work so the flight is B's longest block (see section 8).
- **Devpost:** B must accept the Devpost team invite on Jonathan's Codegeist submission, and each team member must meet the eligibility rules. Each person fills and ticks their own parts.

---

## 3. Architecture

```
Jira issue
  ├─ Issue panel "Anomaly Closeout"   (UI Kit, jira:issuePanel)
  │     reads/writes closeout record → Forge KVS (key: closeout:<issueId>)
  │     posts "[Closeout] …" audit comment → Jira REST
  ├─ Workflow validator "Require verification evidence" (jira:workflowValidator)
  │     reads closeout record → blocks the Done transition if incomplete
  └─ Labels: anomaly, subsystem-<eps|adcs|comms|thermal|structures|software|propulsion>

Rovo agent "Anomaly Investigator" (rovo:agent)
  ├─ action get-anomaly             → Jira issue + closeout record
  ├─ action find-similar-anomalies  → Jira JQL search + closeout records of hits
  └─ action find-test-reports       → Confluence CQL search

Project page "Anomaly Closeout setup" (UI Kit, jira:projectPage)
  └─ "Load sample CubeSat data" → creates ~15 closed anomalies, 1 open anomaly, 4 Confluence test reports (idempotent)
```

**Store data in Forge KVS keyed by issue id, and mirror subsystem as a label.** The label makes JQL search by subsystem easy. KVS keeps the closeout record private to the app and readable by the validator.

### Repo layout (target)
```
anomaly-closeout/
  manifest.yml
  package.json
  Anomaly-Closeout-build.md   (this file)
  NOTES.md                    (decisions, doc deviations, known issues)
  TESTING.md                  (judge-facing setup + testing steps; English)
  src/
    index.js                  (exports every function handler)
    lib/
      closeout.js             (record shape, isComplete(), missingSteps())
      keywords.js             (extractKeywords(), escapeJql())
      jira.js                 (search, getIssue, addComment, createIssue, transitionToDone)
      confluence.js           (findSpace, cql search, createPage)
      adf.js                  (plain text → Atlassian Document Format)
    resolvers/
      panel.js                (getCloseout, saveStep)
      setup.js                (listProjects, listSpaces, loadSampleData, sampleStatus)
    validator/
      requireEvidence.js
    actions/
      getAnomaly.js
      findSimilarAnomalies.js
      findTestReports.js
    frontend/
      panel.jsx
      setup.jsx
  prompts/
    investigator.md
  data/
    sample-anomalies.json
    sample-test-reports.json
  test/
    closeout.test.js
    keywords.test.js
    sample-data.test.js
```

---

## 4. Data model

```js
// KVS key: `closeout:${issueId}`
{
  version: 1,
  subsystem: "EPS",            // EPS | ADCS | Comms | Thermal | Structures | Software | Propulsion
  severity: 2,                 // 1 (mission-ending) … 4 (cosmetic)
  detect:     { observed: "", conditions: "", recordedBy: "", recordedAt: "" },
  rootCause:  { text: "", evidenceLinks: [], recordedBy: "", recordedAt: "" },
  corrective: { text: "", recordedBy: "", recordedAt: "" },
  verification: {
    method: "",                // test | analysis | inspection | demonstration
    passCriteria: "",
    evidenceLink: "",          // URL to a Confluence page or an attachment name
    verifiedBy: "",            // accountId
    verifiedDate: ""           // YYYY-MM-DD
  },
  history: [ { step: "rootCause", by: "accountId", at: "ISO time" } ]
}
```

`isComplete(record)` is true only when every step has text, and verification has a method, an evidence link, verifiedBy and verifiedDate. `missingSteps(record)` returns readable names, for example `["Verification evidence", "Verified date"]`. The panel and the validator both use these two functions, so they can never disagree.

---

## 5. Manifest skeleton (verify every key against current docs)

```yaml
modules:
  jira:issuePanel:
    - key: closeout-panel
      resource: panel-ui
      resolver:
        function: panel-resolver
      render: native
      title: Anomaly Closeout
      icon: resource:icons;closeout.svg   # check the required icon format in docs

  jira:projectPage:
    - key: closeout-setup
      resource: setup-ui
      resolver:
        function: setup-resolver
      render: native
      title: Anomaly Closeout setup

  jira:workflowValidator:
    - key: require-verification-evidence
      name: Require verification evidence (Anomaly Closeout)
      description: Blocks closing an anomaly until root cause, corrective action and verification evidence are recorded.
      function: require-evidence

  rovo:agent:
    - key: anomaly-investigator
      name: Anomaly Investigator
      description: Investigates hardware test anomalies using past anomalies in Jira and test reports in Confluence, then drafts a root cause, corrective action and verification test.
      prompt: resource:prompts;investigator.md   # check exact syntax in docs
      conversationStarters:
        - Investigate this anomaly
        - Find similar past anomalies
        - Draft a root cause and verification test
      actions:
        - get-anomaly
        - find-similar-anomalies
        - find-test-reports

  action:
    - key: get-anomaly
      name: Get anomaly
      function: get-anomaly-fn
      actionVerb: GET
      description: Returns the anomaly's summary, description, subsystem, severity and recorded closeout steps.
      inputs:
        issueKey:
          title: Issue key
          type: string
          required: true
          description: The Jira issue key of the anomaly, for example DCS-12.
    - key: find-similar-anomalies
      name: Find similar anomalies
      function: find-similar-fn
      actionVerb: GET
      description: Searches closed anomalies in the same project for similar symptoms, same subsystem first. Returns up to 10 with their root causes and fixes.
      inputs:
        issueKey: { title: Issue key, type: string, required: true, description: The anomaly to compare against. }
        keywords: { title: Keywords, type: string, required: false, description: Optional extra search words. }
    - key: find-test-reports
      name: Find test reports
      function: find-reports-fn
      actionVerb: GET
      description: Searches Confluence for test reports that mention the subsystem or keywords. Returns title, link and a short excerpt.
      inputs:
        subsystem: { title: Subsystem, type: string, required: true, description: EPS, ADCS, Comms, Thermal, Structures, Software or Propulsion. }
        keywords: { title: Keywords, type: string, required: false, description: Search words from the anomaly. }

  function:
    - { key: panel-resolver,    handler: index.panelResolver }
    - { key: setup-resolver,    handler: index.setupResolver }
    - { key: require-evidence,  handler: index.requireEvidence }
    - { key: get-anomaly-fn,    handler: index.getAnomaly }
    - { key: find-similar-fn,   handler: index.findSimilarAnomalies }
    - { key: find-reports-fn,   handler: index.findTestReports }

resources:
  - { key: panel-ui, path: src/frontend/panel.jsx }
  - { key: setup-ui, path: src/frontend/setup.jsx }
  - { key: prompts,  path: prompts }
  - { key: icons,    path: static/icons }

permissions:
  scopes:
    - read:jira-work
    - write:jira-work
    - read:jira-user
    - storage:app
    - read:confluence-content.summary
    - search:confluence
    # Confluence v2 page create / space read need granular scopes, e.g. write:page:confluence, read:space:confluence.
    # Run `forge lint`; it reports missing scopes. Every scope change needs `forge install --upgrade`.

app:
  runtime:
    name: nodejs22.x
```

Known facts (checked Dec 18 against the `jira:workflowValidator` reference): a function validator receives `{ issue: { id, key }, configuration?, context: { cloudId }, user: { accountId }, transition: { from?, to }, modifiedFields? }`. It must return `{ result: boolean, errorMessage: string }`. For function validators, the manifest `errorMessage` is ignored.

---

## 6. Milestones

Each milestone ends with **Accept when** checks. Don't start the next one until they pass. Commit after each.

### M1. Skeleton that deploys, with Rovo visible
1. Scaffold the app with `forge create` (pick a Jira UI Kit issue-panel template), or write the manifest by hand from section 5. Set up the repo layout and `.gitignore`.
2. Add a hello-world Rovo agent with one GET action that returns `{ ok: true, issueKey }`, plus the issue panel showing "Hello from Anomaly Closeout".
3. Run `forge lint`, then `forge deploy`.
4. **STOP:** Jonathan runs `forge install` on the Codegeist dev site (Jira, then Confluence if asked) and approves permissions.
5. Log the raw action payload on the first call (`forge logs`) so you know exactly where the issue key and context arrive. Write that down in `NOTES.md`.

**Accept when:** the panel shows on an issue, Anomaly Investigator appears in Rovo chat, and the action returns `ok`. **If Rovo chat doesn't show the agent, fix that before anything else. The Best Agents bonus depends on it.**

### M2. Issue panel, storage and audit trail
- `lib/closeout.js` with `emptyRecord()`, `isComplete()`, `missingSteps()`, plus unit tests.
- Resolver `getCloseout(issueId)` and `saveStep(issueId, step, data)`. Fill `recordedBy` from the resolver context accountId, not from client input. Fill `recordedAt` and the history entry on the server.
- After each save, add a Jira comment in ADF: `[Closeout] Root cause recorded by <display name>: <first 200 chars>`. Do the same for each step.
- On first save, add the labels `anomaly` and `subsystem-<x>`. Update the subsystem label if the subsystem changes.
- Panel UI (UI Kit, `@forge/react`):
  - a 4-step progress row (Detect, Root cause, Corrective action, Verification), with done steps marked
  - one form section per step, with Select inputs for subsystem, severity and method, and a date picker for verified date
  - a status banner: green "Ready to close" or amber "Not ready to close: missing X, Y" from `missingSteps()`
  - loading and error states. Every resolver error shows a readable message, never a blank panel.

**Accept when:** you can fill and save each step on a new issue, reload and see the data, see the comments in the issue activity, and see the banner change. The tests pass.

### M3. Closure gate (workflow validator)
- `validator/requireEvidence.js` reads `closeout:<issue.id>`, returns `{ result: true }` if `isComplete`, otherwise `{ result: false, errorMessage: "Verification evidence required before closing this anomaly. Missing: …" }`.
- If KVS is unreachable, fail closed with a clear message, and log it.
- Write `TESTING.md` section "Add the closure gate". These are click-by-click steps for a judge: Project settings, Workflows, edit the workflow, select the transition into Done, Rules or Validators, add "Require verification evidence (Anomaly Closeout)", save or publish. Check the real current Jira UI wording on the dev site and say "verify on site" where unsure.
- **STOP:** Jonathan adds the validator on the dev site using those steps. Tell him exactly where you're unsure.

**Accept when:** an incomplete anomaly can't move to Done and shows the message, and a complete one can. The panel still works for teams that never add the validator: the banner is the soft gate.

### M4. Rovo actions (one at a time, test each in Rovo chat)
1. **get-anomaly:** fetch the issue (summary, description as plain text, status, labels) and the closeout record. Return compact JSON. If the issue key is not found or not visible, return `{ error: "Issue DCS-99 not found or not visible to you" }` instead of throwing.
2. **find-similar-anomalies:**
   - `extractKeywords(summary + description)`: lowercase, drop stopwords and numbers-with-units noise, keep up to 6 distinctive terms, with a domain boost for words like brownout, voltage, saturation, dropout, thermostat, reset, lock, deploy. Escape for JQL.
   - Query 1: `project = <P> AND statusCategory = Done AND labels = subsystem-<x> AND text ~ "<kw>" ORDER BY updated DESC`, at most 10.
   - If fewer than 3 hits, query 2 drops the subsystem filter. If still 0, query 3 matches subsystem only.
   - Exclude the issue itself. For each hit, attach its closeout root cause and corrective action (truncated to 300 chars) and an issue link.
   - Use the current JQL search endpoint (`/rest/api/3/search/jql`; the old `/search` is deprecated) and check its parameters.
   - Return `{ queryUsed, results: [...] }`, so the agent can say honestly how it searched.
3. **find-test-reports:** CQL `type = page AND (title ~ "<subsystem>" OR text ~ "<kw>")`, limited to the space chosen in setup if one is stored, otherwise site-wide. Return at most 6 results with title, URL and a 300-character excerpt.
4. **prompts/investigator.md** (write it in full):
   - Role: an anomaly investigator for a small spacecraft team.
   - Always call get-anomaly first, then find-similar-anomalies and find-test-reports.
   - Answer in this fixed format:
     1. **Summary of the anomaly** (2 lines)
     2. **Likely root causes, ranked**, each with confidence (high/medium/low) and evidence links from the tool results
     3. **Suggested corrective action**
     4. **Verification test** with measurable pass criteria
     5. **What I couldn't find**
   - **Never invent issue keys, links, measurements or test results.** If tools return nothing relevant, say so and suggest what to test.
   - End with: "Paste what you agree with into the Anomaly Closeout panel to record it."

**Accept when:** in Rovo chat on the seeded open anomaly, the answer cites real past anomalies and a real report link. On a brand-new anomaly you type (for example "Star tracker loses lock after solar panel deploy"), the answer differs and stays honest when history is thin.

### M5. Load sample CubeSat data (setup page)
- Setup page UI: a Select for the Jira project (the projects the user can see), a Select for the Confluence space, a **"Load sample CubeSat data"** button, and a status line, for example "Loaded 15 past anomalies, 1 open anomaly, 4 test reports".
- `data/sample-anomalies.json`: 15 closed and 1 open anomaly for the fictional "Demo CubeSat Team" / satellite DCS-1, spread across all 7 subsystems. Each has a summary, description, subsystem, severity and a full closeout record with realistic engineering detail. Required entries (the demo depends on them):
  - **Closed:** "EPS brownout during UHF transmit in cold soak". Root cause: battery internal resistance rises at cold temperature, so bus voltage sags under transmit load. Fix: battery heater setpoint raised, and transmit inhibited below a battery temperature threshold. Verification: EPS bench test report.
  - **Open (demo target):** "EPS bus voltage drops to 6.1 V when UHF transmitter keys up". Only Detect is filled in.
  - Others: reaction wheel saturation in detumble, UHF downlink dropouts at low elevation, battery heater thermostat stuck on, flash corruption after watchdog reset, antenna deploy burn-wire failed once, sun sensor glint, magnetorquer polarity reversed, thermal gradient warping solar panel hinge, GPS cold-start timeout, camera I2C bus lockup, structure fastener backed out after vibration, software clock drift, propulsion valve leak (cold-gas test article).
- `data/sample-test-reports.json`: 4 Confluence pages (Thermal vacuum test, Vibration test, EPS bench test, Comms range test). Each has a purpose, setup, procedure, results table and conclusions, with numbers consistent with the anomalies. The EPS bench report must show bus voltage dropping under transmit load at -10 °C. Write it in Confluence storage format.
- Loader rules:
  - **Idempotent:** tag every created issue with label `anomaly-closeout-sample`, and every page title with the prefix `[Demo CubeSat]`. Before creating anything, search and skip items that already exist.
  - Create the pages first, then put their real URLs into the closeouts' `evidenceLink`.
  - Create the issues with the project's first standard issue type (look up the project's issue types; don't hardcode "Task"). Write the closeout to KVS, add the labels, then move the closed ones to a Done-category status by finding an available transition. If the validator is installed, the record is complete first, so it passes.
  - Run in batches to stay under function time limits. If the loader could time out, split it into resumable steps that the button calls in sequence, and show progress.
  - Report partial failures clearly ("Created 12 of 15; 3 failed: …"). Never fail silently.
- Unit test: the sample JSON validates against the record shape, and every closed record `isComplete()`.

**Accept when:** on an empty project and space, one click loads everything. A second click creates nothing new. The M4 demo works on the loaded data.

### M6. Robustness pass (Tech score)
Test and fix each case, and log the results in `NOTES.md`:
- 3 new anomalies typed by hand that are not in the sample data
- a project with zero closed anomalies
- no Confluence space chosen, and a Confluence space with no reports
- a user without permission on the project
- a very long description (5,000+ characters)
- keywords with quotes or JQL special characters
- the panel on a non-anomaly issue (it should offer "Start closeout", not crash)
- the validator on an issue that never had a closeout

### M7. Polish (only if M1–M6 pass)
- Panel: pre-fill verifiedBy with the current user, show history ("Root cause recorded by A on Dec 20"), and add a link to open Rovo chat if docs show a supported way.
- Setup page: a short "How it works" explainer with 3 lines and the architecture.
- Stretch, only with time left before Mon Dec 21 noon Taiwan: a project-page summary of open anomalies by subsystem and step.

### M8. Ship for judges
- Run `forge deploy -e production`, then `forge install --upgrade` where needed. Confirm production works (judges get production).
- **STOP:** Jonathan turns on distribution in the Developer Console, copies the installation link and App ID.
- Finish `TESTING.md` (English, written for a judge who has never seen the app):
  1. Install from the link (which products to pick).
  2. Open the project page, choose a project and space, press "Load sample CubeSat data".
  3. Open the anomaly "EPS bus voltage drops to 6.1 V…", see the panel.
  4. Open Rovo, choose Anomaly Investigator, press "Investigate this anomaly".
  5. Try your own anomaly: create any issue, describe a failure, ask the agent.
  6. Record root cause, corrective action and verification in the panel.
  7. Optional: add the closure gate (M3 steps) and try moving to Done with and without evidence.
  8. Known limits (Rovo actions are read-only by design; sample data is fictional).
- Write `DEVPOST.md` drafts: a 1-paragraph pitch, features, "How we built it" (name every Forge module: Jira issue panel, Jira project page, Jira workflow validator, Forge KVS, Rovo agent with 3 actions, Jira REST, Confluence REST and CQL), challenges, what's next, why this fits Specialized Industries, and what the agent does for Best Agents.
- **STOP:** Jonathan installs the link on a second clean site and follows `TESTING.md` exactly. Fix anything that breaks.

**Accept when:** a fresh site goes from install to the full demo by following `TESTING.md` alone.

---

## 7. Definition of done
- [ ] All 8 milestones pass their accept checks
- [ ] Unit tests pass (`npm test`)
- [ ] `forge lint` is clean and production is deployed
- [ ] The installation link works on a clean site
- [ ] `TESTING.md` and `DEVPOST.md` are written in English
- [ ] The video script in `VIDEO_SCRIPT.md` can be performed exactly on the live app
- [ ] No secrets in git, and no third-party logos or real organization names in data or UI

---

## 8. Time plan (Jonathan's schedule)

| When | A: Jonathan | B: teammate |
|---|---|---|
| Fri Dec 18, ET | M1 first (B is blocked until the app exists and B has access), then M2, M3 | Once M1 is merged: M4 actions, sample JSON for M5 |
| Sat Dec 19 – Sun Dec 20 (A flying, then jet lag) | Offline: review the sample JSON text, rehearse narration | M4 done, M5 loader, start M6 |
| Mon Dec 21, Taiwan | Merge B's work, finish M6, M7 (light) | M6 fixes, `DEVPOST.md` draft |
| Tue Dec 22, Taiwan, morning | M8, record the video | Clean-site install test with `TESTING.md` |
| Tue Dec 22, Taiwan, by 6 PM | Submits on Devpost (hard deadline Wed Dec 23, 4 AM Taiwan) | Confirms they're on the Devpost team |

If M1 slips past Fri evening ET, cut M7 entirely, and keep the loader (M5) even if it's plain.

---

## 9. Helpful tooling (optional, Jonathan sets up)
- **Forge MCP server** (official, gives Claude Code current Forge docs): endpoint `https://mcp.atlassian.com/v1/forge/mcp`. Add it to Claude Code as an HTTP MCP server; the exact command is on Atlassian's "Forge MCP" page, Claude Code tab.
- Atlassian also lists a "Forge skills" plugin for Claude in its AI development toolkit. It's optional.
- Useful commands: `forge tunnel` (live reload against the dev site), `forge logs` and `forge lint`.
