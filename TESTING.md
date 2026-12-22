# Anomaly Closeout: setup and testing steps for judges

Anomaly Closeout is a Forge app for Jira, Confluence and Rovo. It needs no external services; all data stays on your Atlassian site.
It takes about 10 minutes from install to the full demo.

**Requirements:** a Jira Cloud site with Rovo enabled. Confluence is recommended (for the test reports) but optional.

---

## 1. Install the app
1. Open the installation link from the submission page.
2. Choose your site. When asked for products, pick **Jira** (and **Confluence** if your site has it).
3. Review and accept the permissions. The app reads and writes Jira issues and comments, reads Confluence and creates the four sample pages, and stores closeout records in Forge storage.

## 2. Load the sample CubeSat data (one click)
1. In Jira, open any project you can create issues in (an empty test project is best).
2. At the end of the row of tabs under the project name, click **+**. Under **Apps**, choose **Anomaly Closeout setup**, then **Add to navigation**, and open the new tab. *(If you don't see a **+**, look for **Anomaly Closeout setup** in the tabs' **More** menu or under **Apps** in the project sidebar.)*
3. **Jira project:** choose the project. **Confluence space:** choose a space for the test reports (optional).
4. Press **Load sample CubeSat data**. A progress bar runs for about 30–60 seconds.
5. You should see "Anomalies: 16 created" and "Test reports: 4 created". Pressing it again creates nothing new.
6. Wait about 5 minutes before asking the agent (section 4). Confluence needs time to index the new pages, and until then the agent's answer may not cite a test report.

What gets created (all fictional, for "Demo CubeSat Team", satellite DCS-1):
- 15 closed past anomalies across 7 subsystems, each with a full closeout record
- 1 open anomaly: **"EPS bus voltage drops to 6.1 V when UHF transmitter keys up"** (only Detect filled in)
- 4 Confluence pages titled `[Demo CubeSat] …`: EPS bench test, Thermal vacuum test, Vibration test, Comms range test
- every sample issue has the label `anomaly-closeout-sample`

> If your project's workflow has no transition into a Done-category status, the 15 past anomalies stay open; the status line lists them. Fix the workflow and press the button again to close them. The agent searches closed anomalies, so use a project with a standard To Do → Done workflow.

## 3. See the closeout panel
1. Open the issue **"EPS bus voltage drops to 6.1 V when UHF transmitter keys up"**.
2. If the **Anomaly Closeout** panel isn't showing, click the **Apps** button (the small grid icon by the issue title) and choose **Anomaly Closeout**. The first load can take up to 20 seconds.
3. The amber banner says **Not ready to close** and lists what's missing. The progress row shows Detect done.

## 4. Ask the Rovo agent
1. With the issue open, open **Rovo chat** (the Rovo button at the top right of Jira).
2. Choose the agent **Anomaly Investigator** (search the agent list if it isn't shown).
3. Press **Investigate this anomaly** (or type "Investigate DCS-16", using your issue key).
4. The agent calls three read-only actions: Get anomaly, Find similar anomalies and Find test reports. It answers with a summary, ranked likely root causes with links to past anomalies and the EPS bench test page, a corrective action, a verification test with pass criteria, and what it couldn't find. If no test report is cited, wait a few minutes and ask again. If the anomaly repeats a closed one in the same subsystem, it flags it as a possible recurrence.

## 5. Try your own anomaly (no hardcoded demo path)
1. Create any new issue in the same project, for example *"Star tracker loses lock after solar panel deploy"*, with a sentence of description.
2. In the Anomaly Closeout panel, press **Start closeout**, then choose a subsystem and severity, describe what you saw, and **Save Detect**.
3. Ask the Anomaly Investigator to investigate this issue. The answer is different, and when history is thin it says so instead of inventing evidence.

## 6. Record the closeout
1. In the panel, fill **Root cause** → Save, **Corrective action** → Save, then **Verification**: method, pass criteria, evidence (paste a Confluence page URL or type an attachment name) and verified date → Save.
2. Each save adds a `[Closeout] … recorded by <you>` comment to the issue (the audit trail) and a line with your name in the panel's History.
3. The banner turns green: **Ready to close**.

## 7. Optional: add the closure gate (workflow validator)
Without this step the panel's banner is a soft gate. With it, Jira refuses the transition.

*Company-managed project (workflow editor). Verify the wording on your site:*
1. **Project settings → Workflows**, then press the edit (pencil) icon on the workflow your issue type uses.
2. Select the **transition into Done** (the arrow into the Done status).
3. Open **Rules** (or **Validators** in the classic editor) and press **Add rule / Add validator**.
4. Choose **Require verification evidence (Anomaly Closeout)** and confirm.
5. Press **Update workflow** / **Publish** (classic editor: **Publish draft**).

*Team-managed project (checked on a live site):* open the space's **Board** tab → **⋯** (top right) → **Manage workflows**. Select the **Done** transition, press **Add Rule**, choose **Require verification evidence (Anomaly Closeout)**, then **Update workflow**.

**Try it:**
- Create a new issue, record only Detect in the panel, and try to move it to Done. Jira blocks it with *"Verification evidence required before closing this anomaly. Missing: Root cause, …"*.
- Complete all four steps and move it to Done again. It goes through.

## 8. Known limits
- Rovo actions are **read-only by design**: the agent drafts, and an engineer records the decision in the panel ("AI drafts, engineer signs off").
- Sample data is fictional. No real teams, organizations or missions.
- Similar-anomaly search covers the same Jira project and only closed (Done-category) issues.
- The Rovo agent list may show **Anomaly Investigator** twice when the app is installed in both Jira and Confluence. Both entries are the same agent and give the same answers.
