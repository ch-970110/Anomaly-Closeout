# Devpost draft: Anomaly Closeout

## Tagline
Close every hardware test anomaly with a real root cause and proof the fix worked, using Jira, Confluence and a Rovo investigator agent.

## Pitch
University CubeSat and rocketry teams log every test anomaly in Jira, then close tickets without a real root cause or any proof that the fix worked. The same failure comes back on the next test campaign. Anomaly Closeout walks every anomaly through Detect, Root cause, Corrective action and Verification. A Rovo agent searches the team's past anomalies and Confluence test reports and drafts a ranked root cause and a verification test. Jira refuses to close the ticket until verification evidence is attached, and every step leaves an audit trail.

## What it does
- **Anomaly Closeout issue panel:** a four-step closeout (Detect, Root cause, Corrective action, Verification) with subsystem, severity, method, pass criteria, evidence link and verified date. A live "Ready to close / Not ready to close: missing …" banner.
- **Audit trail:** every save records who and when (server side, not from the browser) and posts a `[Closeout] … recorded by …` Jira comment. The panel's history shows each step with the person's name.
- **Closure gate:** a Jira workflow validator blocks the transition to Done until the closeout is complete and verification evidence is attached. It fails closed.
- **Anomaly Investigator (Rovo agent):** three read-only actions (Get anomaly, Find similar anomalies, Find test reports). The agent answers in a fixed engineering format: ranked causes with confidence and evidence links, a corrective action, a verification test with measurable pass criteria, and what it couldn't find. It never invents issue keys or links, and it flags a possible recurrence when a closed anomaly in the same subsystem shares the symptoms.
- **One-click sample data:** a project page loads a fictional "Demo CubeSat Team" history (15 closed anomalies, 1 open, 4 Confluence test reports), so anyone can try the full story on an empty site. It's idempotent.

## How we built it
Forge app, Node.js 22 runtime, UI Kit (`@forge/react`).
- **Jira issue panel** (`jira:issuePanel`, UI Kit, resolver)
- **Jira project page** (`jira:projectPage`, UI Kit) for setup and sample data
- **Jira workflow validator** (`jira:workflowValidator`, function)
- **Forge KVS** (`@forge/kvs`) for closeout records keyed by issue id, shared by the panel, validator and agent
- **Rovo agent** (`rovo:agent`) with **3 actions** (`action`, `actionVerb: GET`)
- **Jira REST API**: enhanced JQL search (`/rest/api/3/search/jql`), issues, comments (ADF), labels, transitions
- **Confluence REST API**: CQL search, v2 spaces and pages
- One shared `missingSteps()` function drives the panel banner and the validator, so they can never disagree. 54 automated tests run the backend against fakes of the Forge APIs.

## Challenges
- Making search work on any anomaly, not only the demo: keyword extraction with a domain boost, plus a JQL fallback ladder (same subsystem with all keywords, then any keyword, then subsystem only) that reports which queries it used, so the agent can be honest about its evidence.
- Staying inside Rovo action limits: compact, truncated responses and at most 10 results.
- A sample-data loader that is resumable and idempotent and stays under function time limits.

## What's next
Dashboard of open anomalies by subsystem and step; "apply draft" from the agent into the panel; links to test procedures; export of a closeout report for design reviews.

## Category fit: Apps for Specialized Industries (aerospace)
Anomaly closeout (often called FRACAS: failure reporting, analysis and corrective action) is a core aerospace quality process. Small university teams rarely have the tools or discipline for it. This brings it into the Jira and Confluence they already use.

## Best Agents (Rovo)
The Anomaly Investigator does the slow part of an investigation: it gathers the current anomaly, finds similar past anomalies (with their recorded root causes and fixes) and relevant test reports, and drafts a ranked root cause and a concrete verification test with pass criteria. It is grounded only in tool results and says what it couldn't find. A human signs off in the panel, and the workflow validator enforces the evidence.

## AI tools used
Claude Code (code, tests, documentation drafts).
