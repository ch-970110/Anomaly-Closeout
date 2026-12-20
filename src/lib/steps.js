'use strict';
// Pure step-update logic, shared by the panel resolver and unit tests.
const { emptyRecord, SUBSYSTEMS, METHODS, STEP_LABELS } = require('./closeout');

const MAX = 5000;
const str = (v, max = MAX) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

class StepError extends Error {}

/**
 * Apply one step's form data to a record. Server fills who/when.
 * Returns { record, summaryText } where summaryText goes into the audit comment.
 */
function applyStep(existing, step, data, { accountId, now = new Date() }) {
  const r = JSON.parse(JSON.stringify(existing || emptyRecord()));
  const d = data || {};
  const at = now.toISOString();
  let summaryText = '';

  switch (step) {
    case 'detect': {
      const subsystem = str(d.subsystem);
      if (!SUBSYSTEMS.includes(subsystem)) throw new StepError('Choose a subsystem.');
      const severity = Number(d.severity);
      if (![1, 2, 3, 4].includes(severity)) throw new StepError('Choose a severity from 1 to 4.');
      const observed = str(d.observed);
      if (!observed) throw new StepError('Describe what was observed.');
      r.subsystem = subsystem;
      r.severity = severity;
      r.detect = { observed, conditions: str(d.conditions), recordedBy: accountId, recordedAt: at };
      summaryText = `${subsystem}, severity ${severity}: ${observed}`;
      break;
    }
    case 'rootCause': {
      const text = str(d.text);
      if (!text) throw new StepError('Enter the root cause.');
      const links = (Array.isArray(d.evidenceLinks) ? d.evidenceLinks : String(d.evidenceLinks || '').split(/[\s,]+/))
        .map((x) => str(x, 500)).filter(Boolean).slice(0, 10);
      r.rootCause = { text, evidenceLinks: links, recordedBy: accountId, recordedAt: at };
      summaryText = text;
      break;
    }
    case 'corrective': {
      const text = str(d.text);
      if (!text) throw new StepError('Enter the corrective action.');
      r.corrective = { text, recordedBy: accountId, recordedAt: at };
      summaryText = text;
      break;
    }
    case 'verification': {
      const method = str(d.method);
      if (!METHODS.includes(method)) throw new StepError('Choose a verification method.');
      const evidenceLink = str(d.evidenceLink, 1000);
      if (!evidenceLink) throw new StepError('Verification evidence required: link a Confluence page or name an attachment.');
      const verifiedDate = str(d.verifiedDate, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(verifiedDate)) throw new StepError('Pick the verified date.');
      r.verification = { method, passCriteria: str(d.passCriteria), evidenceLink, verifiedBy: accountId, verifiedDate };
      summaryText = `${method}, evidence: ${evidenceLink}`;
      break;
    }
    default:
      throw new StepError(`Unknown step "${step}".`);
  }
  r.version = 1;
  // A save that changes nothing (double click, Save pressed twice) must not add
  // history or a second audit comment: the audit trail is the product.
  const prev = existing ? content(existing, step) : null;
  if (prev && prev === content(r, step)) {
    return { record: existing, summaryText, changed: false };
  }
  r.history = (r.history || []).concat({ step, by: accountId, at }).slice(-50);
  return { record: r, summaryText, changed: true };
}

/** The user-entered part of a step, without who/when, for change detection. */
function content(record, step) {
  const { recordedBy, recordedAt, verifiedBy, ...rest } = record[step] || {};
  const extra = step === 'detect' ? { subsystem: record.subsystem, severity: record.severity } : {};
  const all = { ...rest, ...extra, by: step === 'verification' ? verifiedBy : undefined };
  // Sorted keys: Forge storage does not keep key order, so plain stringify always differed.
  return JSON.stringify(all, Object.keys(all).sort());
}

function auditComment(step, displayName, summaryText) {
  const label = STEP_LABELS[step] || step;
  const verb = step === 'verification' ? 'Verification recorded' : `${label} recorded`;
  const s = String(summaryText || '');
  return `[Closeout] ${verb} by ${displayName}: ${s.length > 200 ? s.slice(0, 200) + '…' : s}`;
}

module.exports = { applyStep, auditComment, StepError };
