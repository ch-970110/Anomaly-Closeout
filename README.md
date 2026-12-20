# Anomaly Closeout

Forge app for Jira, Confluence and Rovo (Codegeist 2026). Every hardware test anomaly goes through Detect, Root cause, Corrective action and Verification, with a Rovo investigator agent and a Jira closure gate.

- **Plan to submission (owners, checkpoints, deadlines): `PLAN.md`**
- Build spec: `Anomaly-Closeout-build.md` (milestones), `BUILD.md` (why and scope)
- Judge steps: `TESTING.md`
- Decisions and open questions: `NOTES.md`

```bash
npm install
npm test
forge register   # first time only, rewrites app.id
forge deploy
forge install
```
