'use strict';
const { getCloseout } = require('../lib/store');
const { missingSteps } = require('../lib/closeout');

const BASE = 'Verification evidence required before closing this anomaly.';

/** jira:workflowValidator function. Must return { result, errorMessage }. Fails closed. */
async function requireEvidence(event) {
  const issueId = event && event.issue && event.issue.id;
  if (!issueId) {
    console.error('validator: no issue id in event', JSON.stringify(event && Object.keys(event)));
    return { result: false, errorMessage: `${BASE} (Anomaly Closeout could not identify the issue.)` };
  }
  let record;
  try {
    record = await getCloseout(String(issueId));
  } catch (e) {
    console.error('validator: storage read failed', issueId, e && e.message);
    return { result: false, errorMessage: `${BASE} Anomaly Closeout could not read the closeout record right now; try again in a minute.` };
  }
  if (!record) {
    return { result: false, errorMessage: `${BASE} No closeout has been started: open the Anomaly Closeout panel on this issue.` };
  }
  const missing = missingSteps(record);
  if (missing.length) return { result: false, errorMessage: `${BASE} Missing: ${missing.join(', ')}.` };
  return { result: true, errorMessage: '' };
}

module.exports = { requireEvidence };
