# Anomaly Closeout: Codegeist 2026 build plan

Working name: **Anomaly Closeout** (rename freely).
Category: **Apps for Specialized Industries** (aerospace). Bonus: **Best Agents (Rovo)**.
Deadline: Tue Dec 22, 12:00 PM PT = 3:00 PM ET = Wed Dec 23, 4:00 AM Taiwan.
Target submit: Tue Dec 22, 6:00 PM Taiwan.

## The pitch (one line)
University CubeSat and rocketry teams log every test anomaly in Jira, but they close them without a real root cause or proof the fix worked. Anomaly Closeout walks every anomaly through Detect, Root cause, Corrective action, Verification; a Rovo agent finds similar past anomalies and test reports and drafts the root cause; Jira refuses to close the ticket until verification evidence is attached; every step leaves an audit trail.

## Why this can win (judging: tech, design, impact, idea, presentation, 20% each)
- 2025 Specialized Industries winners were concrete operational workflows (FleetOps incidents, YardMaster logistics, Compliant Workflows guardrails). Space was not among them.
- Governance and auditability themes won in 2025 (Secure Notes, Compliant Workflows, Immutable Ledger).
- Rovo as the "intelligence layer" is what most 2025 Rovo bonus winners did.
- All data stays on Atlassian (Forge storage + Jira + Confluence).

## Platform decisions (checked Dec 18 against Atlassian docs and the developer community)
- **Skip Teamwork Graph.** It is a Preview API, read-only from Forge, `requestTeamworkGraph` works only `asUser()`, raw Cypher is refused for new apps, and missing scopes return empty data silently. Too risky for 3 days.
- **Rovo actions are GET only.** Community reports non-GET verbs are unreliable in Rovo chat. So the agent *reads and drafts*; the human applies the draft in the issue panel. Sell this as "human sign-off, AI assist", which fits the governance story.
- Keep each action response well under 1 MB and under ~20 s (community-observed Rovo limits are stricter than the documented 5 MB / 55 s).
- Use the free **Rovo-enabled Codegeist dev site** (Devpost mail Dec 11), not a normal Cloud trial.

## Rules that change the build (from the Official Rules Jonathan pasted Dec 18)
- **Judges install it in their own site** via the installation link, and it "must function as depicted in the video". So nothing can depend on data that only exists on our dev site. -> Add an in-app **"Load sample CubeSat data"** button (item 4 below) so a judge gets the full demo in one click on an empty project.
- **Tech score asks for "not a single hardcoded demo path".** The agent and panel must work on any anomaly the judge types in, not only the seeded one. Test with 2 or 3 made-up anomalies that are NOT in the sample data before recording.
- **Detailed setup steps for every configuration step are required.** The workflow validator needs a judge to add it to a workflow, so either (a) write click-by-click steps with screenshots, or (b) make the app work without it: the panel always shows "Not ready to close" and the validator is an optional extra. Do both.
- **Stage One is pass/fail on theme and API use.** Say plainly in the description: Forge app, Jira issue panel, Jira workflow validator, Confluence search, Rovo agent with 3 actions.
- **Tie-break order is Tech, then Design, Impact, Idea, Presentation.** If time runs short, cut stretch UI before cutting robustness.
- **Video:** under 5 minutes (judges may stop at 5:00), shows the app working, public on YouTube, link on the form, **no copyrighted music and no third-party trademarks** without permission (no NASA/SpaceX logos, no commercial songs; Atlassian product UI is fine since they are the sponsor, but don't add other brands). Script: VIDEO_SCRIPT.md.
- **All materials in English** (video narration or English subtitles, description, testing steps).
- **Original work, solely owned.** Fine to use open-source libraries and AI coding tools; the form asks which AI tools were used, so answer honestly (Claude Code).
- Submitting the form means agreeing to the Official Rules as a contract, and the eligibility boxes are statements about Jonathan. He submits and ticks those himself.
- One submission can win one Grand Prize plus one Bonus Prize, so Specialized Industries + Best Agents is the right pairing.
- Judging runs Jan 5 to Feb 3, 2027; winners around Feb 15, 2027. Keep the dev site and app deployed until then so the install link keeps working.

## MVP scope (must ship)
1. **Issue panel `jira:issuePanel` (UI Kit): "Anomaly Closeout"**
   - 4-step stepper: Detect, Root cause, Corrective action, Verification.
   - Fields: subsystem (EPS, ADCS, Comms, Thermal, Structures, Software, Propulsion), severity (1 to 4), root cause text, corrective action text, verification method, verification evidence link (Confluence page or attachment name), verified by, verified date.
   - Save writes to Forge storage (key = issue id) and posts a Jira comment like "[Closeout] Root cause recorded by X" for the audit trail.
2. **Closure gate `jira:workflowValidator`**
   - Blocks the transition to Done unless all 4 steps are complete and verification evidence is present. Clear error message: "Verification evidence required before closing this anomaly."
3. **Rovo agent `rovo:agent`: "Anomaly Investigator"**
   - Conversation starters: "Investigate this anomaly", "Find similar past anomalies", "Draft a root cause and verification test".
   - Actions (all GET):
     - `get-anomaly`: current issue summary, description, subsystem and closeout data from storage.
     - `find-similar-anomalies`: JQL text search in the project, same subsystem first, returns at most 10 (key, summary, root cause, corrective action).
     - `find-test-reports`: Confluence CQL search in the team's space for test reports mentioning the subsystem or keywords; returns title, link, short excerpt.
   - Prompt makes it answer in a fixed format: likely causes ranked with evidence links, suggested corrective action, a concrete verification test with pass criteria.
4. **"Load sample CubeSat data" button** (project page `jira:projectPage` or admin page `jira:adminPage`, UI Kit), clearly a fictional team ("Demo CubeSat Team")
   - Judge picks a Jira project and a Confluence space, presses the button; the app creates about 15 closed past anomalies across subsystems (EPS brownout during deploy, reaction wheel saturation, UHF downlink dropouts, battery heater thermostat stuck, flash corruption after reset, etc.) with closeout data, 4 Confluence test report pages (thermal vacuum, vibration, EPS bench, comms range test), and 1 new open anomaly.
   - Sample data lives in a JSON file in the app repo. Idempotent: running twice doesn't duplicate (tag everything with a label like `anomaly-closeout-sample`).
   - If short on time: keep the JSON and create it by hand on our site, but then the testing steps must tell judges how to try it on their own anomaly.

## Stretch (only if MVP is done by Dec 21 Taiwan noon)
- Dashboard gadget or project page: open anomalies by subsystem and step, oldest unverified.
- "Copy draft into panel" button that pulls the last agent draft (would need storage, keep optional).
- Marketplace bonus: skip, not enough time.

## Build order for Claude Code
1. `npm install -g @forge/cli@latest`, `forge login`, `forge create --template action-rovo` (or start from the issue panel UI Kit template and add the agent).
2. Deploy hello-world agent, `forge install` on the dev site, confirm Rovo chat sees it. **Stop and fix here first if Rovo chat is missing.**
3. Issue panel + storage + audit comment.
4. Workflow validator, add it to the project workflow in Jira settings, test blocking.
5. Rovo actions one at a time, test each in chat.
6. "Load sample CubeSat data" button, then run the full story end to end.
7. Robustness pass: try 2 or 3 new anomalies not in the sample data; empty project; missing Confluence space; agent with no similar results. Fix what breaks.
8. Installation link (Developer Console > Distribution > start sharing), App ID, testing steps for judges.
9. **Install the link on a second, clean site (or second account) and follow the testing steps exactly as a judge would.** This is the check that matters most.

Scopes likely needed: `read:jira-work`, `write:jira-work`, `storage:app`, `read:confluence-content.summary`, `search:confluence`. Confirm against the manifest reference when building.

## Submission checklist (from Devpost Dec 15 mail)
- Forge app integrating at least one Atlassian product: Jira + Confluence + Rovo.
- Demo video under 5 minutes, public on YouTube, showing the app working.
- Installation link that works, with testing steps for every setup step (workflow validator setup included).
- App ID from the Developer Console.
- Description of features and how it meets the tech requirement.
- Category + short explanation; bonus: Best Agents, with what the agent does.
- Project start date, Forge feedback and AI tools questions, survey, eligibility boxes (Jonathan fills and ticks these himself).

## Demo video
Full shot list and English narration: VIDEO_SCRIPT.md (target 4:15, hard stop 4:45).
