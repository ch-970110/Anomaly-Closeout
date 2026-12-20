'use strict';

const SUBSYSTEMS = ['EPS', 'ADCS', 'Comms', 'Thermal', 'Structures', 'Software', 'Propulsion'];
const METHODS = ['test', 'analysis', 'inspection', 'demonstration'];
const STEPS = ['detect', 'rootCause', 'corrective', 'verification'];
const STEP_LABELS = {
  detect: 'Detect',
  rootCause: 'Root cause',
  corrective: 'Corrective action',
  verification: 'Verification',
};

const blank = (v) => typeof v !== 'string' || v.trim() === '';

function emptyRecord() {
  return {
    version: 1,
    subsystem: '',
    severity: null,
    detect: { observed: '', conditions: '', recordedBy: '', recordedAt: '' },
    rootCause: { text: '', evidenceLinks: [], recordedBy: '', recordedAt: '' },
    corrective: { text: '', recordedBy: '', recordedAt: '' },
    verification: { method: '', passCriteria: '', evidenceLink: '', verifiedBy: '', verifiedDate: '' },
    history: [],
  };
}

/** Readable names of everything still missing. Empty array means complete. */
function missingSteps(record) {
  const r = record || emptyRecord();
  const missing = [];
  if (blank(r.subsystem)) missing.push('Subsystem');
  if (blank(r.detect && r.detect.observed)) missing.push('Detect: what was observed');
  if (blank(r.rootCause && r.rootCause.text)) missing.push('Root cause');
  if (blank(r.corrective && r.corrective.text)) missing.push('Corrective action');
  const v = r.verification || {};
  if (blank(v.method)) missing.push('Verification method');
  if (blank(v.evidenceLink)) missing.push('Verification evidence');
  if (blank(v.verifiedBy)) missing.push('Verified by');
  if (blank(v.verifiedDate)) missing.push('Verified date');
  return missing;
}

function isComplete(record) {
  return missingSteps(record).length === 0;
}

/** Which of the four stepper steps are done (for the progress row). */
function stepStatus(record) {
  const r = record || emptyRecord();
  const v = r.verification || {};
  return {
    detect: !blank(r.detect && r.detect.observed) && !blank(r.subsystem),
    rootCause: !blank(r.rootCause && r.rootCause.text),
    corrective: !blank(r.corrective && r.corrective.text),
    verification: !blank(v.method) && !blank(v.evidenceLink) && !blank(v.verifiedBy) && !blank(v.verifiedDate),
  };
}

function subsystemLabel(subsystem) {
  return 'subsystem-' + String(subsystem || '').trim().toLowerCase();
}

module.exports = { SUBSYSTEMS, METHODS, STEPS, STEP_LABELS, emptyRecord, missingSteps, isComplete, stepStatus, subsystemLabel };
