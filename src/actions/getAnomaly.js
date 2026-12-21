'use strict';
const jira = require('../lib/jira');
const { getCloseout } = require('../lib/store');
const { adfToText } = require('../lib/adf');
const { missingSteps, SUBSYSTEMS } = require('../lib/closeout');
const { issueKeyFrom, trunc, logPayloadOnce } = require('./common');
const { siteUrl } = require('../lib/site');

function subsystemFromLabels(labels) {
  const l = (labels || []).find((x) => /^subsystem-/.test(x));
  if (!l) return '';
  const s = l.slice('subsystem-'.length);
  return SUBSYSTEMS.find((x) => x.toLowerCase() === s) || s;
}

async function getAnomaly(payload) {
  logPayloadOnce('get-anomaly', payload);
  const key = issueKeyFrom(payload);
  if (!key) return { error: 'Give me a Jira issue key such as DCS-12 (or open the issue first).' };
  let issue;
  try {
    issue = await jira.getIssue(key);
  } catch (e) {
    if (e.status === 404 || e.status === 403 || e.status === 401) return { error: `Issue ${key} not found or not visible to you.` };
    return { error: `Could not read ${key}: ${e.message}` };
  }
  const f = issue.fields || {};
  let closeout = null;
  try { closeout = await getCloseout(issue.id); } catch (e) { console.error('get-anomaly kvs', e.message); }
  const c = closeout || {};
  const site = await siteUrl({ context: payload && payload.context, hints: [issue.self] });
  return {
    key: issue.key,
    url: site ? `${site}/browse/${issue.key}` : undefined,
    project: f.project && f.project.key,
    summary: f.summary || '',
    description: trunc(adfToText(f.description), 2000),
    status: f.status && f.status.name,
    labels: f.labels || [],
    subsystem: c.subsystem || subsystemFromLabels(f.labels),
    severity: c.severity || null,
    closeout: closeout
      ? {
          observed: trunc(c.detect && c.detect.observed, 600),
          conditions: trunc(c.detect && c.detect.conditions, 400),
          rootCause: trunc(c.rootCause && c.rootCause.text, 600),
          correctiveAction: trunc(c.corrective && c.corrective.text, 600),
          verificationMethod: c.verification && c.verification.method,
          verificationEvidence: c.verification && c.verification.evidenceLink,
          missing: missingSteps(c),
        }
      : { started: false, note: 'No closeout recorded yet in the Anomaly Closeout panel.' },
  };
}

module.exports = { getAnomaly, subsystemFromLabels };
