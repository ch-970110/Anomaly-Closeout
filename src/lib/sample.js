'use strict';
const { emptyRecord, SUBSYSTEMS } = require('./closeout');

const SAMPLE_LABEL = 'anomaly-closeout-sample';
const PAGE_PREFIX = '[Demo CubeSat] ';

/**
 * Build a closeout record for one sample anomaly.
 * reportUrls maps a report name ("EPS bench test") to its created Confluence URL.
 */
function buildSampleRecord(item, { reportUrls = {}, accountId = '', now = new Date() } = {}) {
  const r = emptyRecord();
  const at = now.toISOString();
  const c = item.closeout || {};
  r.subsystem = item.subsystem;
  r.severity = item.severity;
  Object.assign(r.detect, c.detect || {}, { recordedBy: accountId, recordedAt: at });
  r.history.push({ step: 'detect', by: accountId, at });
  if (!item.closed) return r;

  r.rootCause = { text: c.rootCause.text, evidenceLinks: [], recordedBy: accountId, recordedAt: at };
  r.corrective = { text: c.corrective.text, recordedBy: accountId, recordedAt: at };
  const v = c.verification;
  const reportUrl = v.evidenceReport ? reportUrls[v.evidenceReport] : '';
  // If a report was not created (e.g. no Confluence space chosen), fall back to naming it.
  const evidence = reportUrl || v.evidenceAttachment || (v.evidenceReport ? `Report: ${PAGE_PREFIX}${v.evidenceReport}` : '');
  if (reportUrl) r.rootCause.evidenceLinks.push(reportUrl);
  r.verification = {
    method: v.method,
    passCriteria: v.passCriteria,
    evidenceLink: evidence,
    verifiedBy: accountId,
    verifiedDate: at.slice(0, 10),
  };
  r.history.push({ step: 'rootCause', by: accountId, at }, { step: 'corrective', by: accountId, at }, { step: 'verification', by: accountId, at });
  return r;
}

function validateSampleItem(item) {
  const errs = [];
  if (!item.summary) errs.push('summary');
  if (!SUBSYSTEMS.includes(item.subsystem)) errs.push('subsystem');
  if (![1, 2, 3, 4].includes(item.severity)) errs.push('severity');
  return errs;
}

module.exports = { SAMPLE_LABEL, PAGE_PREFIX, buildSampleRecord, validateSampleItem };
