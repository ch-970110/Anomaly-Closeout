'use strict';
const Resolver = require('@forge/resolver').default;
const { kvs } = require('@forge/kvs');
const jira = require('../lib/jira');
const confluence = require('../lib/confluence');
const { getCloseout, putCloseout, putSetting, getSetting } = require('../lib/store');
const { textToAdf } = require('../lib/adf');
const { escapeJql } = require('../lib/keywords');
const { subsystemLabel } = require('../lib/closeout');
const { SAMPLE_LABEL, PAGE_PREFIX, buildSampleRecord } = require('../lib/sample');
const { siteUrl, publicUrl, isGatewayUrl } = require('../lib/site');
const SAMPLE = require('../../data/sample-anomalies.json');
const REPORTS = require('../../data/sample-test-reports.json');

const BATCH = 4; // issues per call: keeps each call well under the function time limit
const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,19}$/;
const resolver = new Resolver();
const stateKey = (projectKey) => `sample:${projectKey}`;

function err(e) {
  console.error('setup resolver error', e && e.status, e && e.message);
  if (e && (e.status === 401 || e.status === 403)) return { error: 'Permission denied. You need permission to create issues in this project (and pages in the space).' };
  return { error: (e && e.message) || 'Unknown error' };
}

resolver.define('listProjects', async () => {
  try { return { projects: await jira.listProjects() }; } catch (e) { return err(e); }
});

resolver.define('listSpaces', async () => {
  try {
    return { spaces: await confluence.listSpaces(), current: (await getSetting('reportSpaceKey')) || null };
  } catch (e) {
    // Confluence may not be installed on the judge's site. The rest still works.
    return { spaces: [], warning: 'Confluence spaces could not be listed (is Confluence on this site?). You can still load the Jira data.' };
  }
});

resolver.define('sampleStatus', async ({ payload }) => {
  const projectKey = String((payload && payload.projectKey) || '');
  if (!PROJECT_KEY.test(projectKey)) return { status: null };
  return { status: (await kvs.get(stateKey(projectKey))) || null };
});

async function existingSampleIssues(projectKey) {
  const issues = await jira.searchJql(`project = "${projectKey}" AND labels = "${SAMPLE_LABEL}"`, { fields: ['summary', 'status'], maxResults: 100 });
  return new Map(issues.map((i) => [i.fields.summary, i]));
}

/** Phase 1: Confluence test reports (skip ones that already exist). */
async function loadReports(projectKey, spaceKey) {
  const reportUrls = {};
  const out = { created: 0, existing: 0, failed: [] };
  if (!spaceKey) return { reportUrls, ...out, skipped: 'No Confluence space chosen; evidence will name the reports instead of linking them.' };
  const space = await confluence.getSpaceByKey(spaceKey);
  if (!space) throw new Error(`Confluence space ${spaceKey} not found or not visible to you.`);
  await putSetting('reportSpaceKey', spaceKey);
  // These links become verification evidence, so they must open for a person.
  let site = null;
  const linkFor = async (url) => {
    if (!isGatewayUrl(url)) return url;
    if (site === null) site = await siteUrl();
    return publicUrl(url, site); // '' if unknown: the closeout then names the report instead
  };
  for (const r of REPORTS.reports) {
    try {
      const found = await confluence.cqlSearch(`type = page AND space = "${escapeJql(spaceKey)}" AND title = "${escapeJql(r.title)}"`, 1);
      if (found.length) { reportUrls[r.reportName] = await linkFor(found[0].url); out.existing++; continue; }
      const page = await confluence.createPage(space.id, r.title, r.body);
      reportUrls[r.reportName] = await linkFor(page.url);
      out.created++;
    } catch (e) {
      out.failed.push(`${r.reportName}: ${e.message}`);
    }
  }
  return { reportUrls, ...out };
}

const isDone = (issue) => {
  const status = issue.fields && issue.fields.status;
  return !!(status && status.statusCategory && status.statusCategory.key === 'done');
};

/** Move a closed sample anomaly to Done; returns why not, or null when it moved. */
async function closeSample(issue) {
  try {
    const t = await jira.transitionToDone(issue.id);
    return t.moved ? null : `${issue.key} (${t.reason})`;
  } catch (e) {
    return `${issue.key} (${e.message})`;
  }
}

/** Phase 2: one batch of issues starting at offset. */
async function loadIssueBatch(projectKey, offset, reportUrls, accountId) {
  const items = SAMPLE.anomalies.slice(offset, offset + BATCH);
  const existing = await existingSampleIssues(projectKey);
  const { projectId, issueTypeId } = await jira.standardIssueType(projectKey);
  const out = { created: 0, existing: 0, failed: [], notClosed: [] };
  for (const item of items) {
    try {
      let issue = existing.get(item.summary);
      const record = buildSampleRecord(item, { reportUrls, accountId });
      if (issue) {
        out.existing++;
        if (!(await getCloseout(issue.id))) await putCloseout(issue.id, record);
        // Retry a close that failed on an earlier run: the agent only searches Done issues.
        if (item.closed && !isDone(issue)) {
          const problem = await closeSample(issue);
          if (problem) out.notClosed.push(problem);
        }
        continue;
      }
      const desc = `${item.description}\n\nFictional sample data: ${SAMPLE.team}, satellite ${SAMPLE.satellite}.`;
      issue = await jira.createIssue({
        project: { id: projectId },
        issuetype: { id: issueTypeId },
        summary: item.summary,
        description: textToAdf(desc),
        labels: ['anomaly', subsystemLabel(item.subsystem), SAMPLE_LABEL],
      });
      // Record first, so the closure gate (if installed) lets the transition through.
      await putCloseout(issue.id, record);
      out.created++;
      if (item.closed) {
        const problem = await closeSample(issue);
        if (problem) out.notClosed.push(problem);
      }
    } catch (e) {
      out.failed.push(`${item.summary}: ${e.message}`);
    }
  }
  const next = offset + items.length;
  return { ...out, nextOffset: next < SAMPLE.anomalies.length ? next : null, total: SAMPLE.anomalies.length };
}

resolver.define('loadSampleData', async ({ payload, context }) => {
  try {
    const projectKey = String((payload && payload.projectKey) || '');
    if (!PROJECT_KEY.test(projectKey)) return { error: 'Choose a Jira project first.' };
    const phase = payload.phase || 'reports';
    const state = (await kvs.get(stateKey(projectKey))) || { reportUrls: {}, log: [] };

    if (phase === 'reports') {
      const spaceKey = payload.spaceKey ? String(payload.spaceKey) : null;
      const r = await loadReports(projectKey, spaceKey);
      state.reportUrls = { ...state.reportUrls, ...r.reportUrls };
      state.spaceKey = spaceKey;
      state.reports = { created: r.created, existing: r.existing, failed: r.failed, skipped: r.skipped };
      state.issues = { created: 0, existing: 0, failed: [], notClosed: [] };
      await kvs.set(stateKey(projectKey), state);
      return { phase: 'reports', result: state.reports, nextPhase: 'issues', nextOffset: 0 };
    }

    if (phase === 'issues') {
      const offset = Math.max(0, Number(payload.offset) || 0);
      const b = await loadIssueBatch(projectKey, offset, state.reportUrls || {}, context.accountId);
      const acc = state.issues || { created: 0, existing: 0, failed: [], notClosed: [] };
      state.issues = {
        created: acc.created + b.created,
        existing: acc.existing + b.existing,
        failed: acc.failed.concat(b.failed),
        notClosed: acc.notClosed.concat(b.notClosed),
      };
      if (b.nextOffset == null) state.finishedAt = new Date().toISOString();
      await kvs.set(stateKey(projectKey), state);
      return { phase: 'issues', batch: b, totals: state.issues, nextOffset: b.nextOffset, total: b.total, done: b.nextOffset == null, status: state };
    }
    return { error: `Unknown phase ${phase}` };
  } catch (e) {
    return err(e);
  }
});

module.exports = { handler: resolver.getDefinitions() };
