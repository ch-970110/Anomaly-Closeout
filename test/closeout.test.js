'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { emptyRecord, isComplete, missingSteps, stepStatus, subsystemLabel } = require('../src/lib/closeout');

function full() {
  const r = emptyRecord();
  r.subsystem = 'EPS';
  r.severity = 2;
  r.detect.observed = 'Bus sagged';
  r.rootCause.text = 'Cold battery resistance';
  r.corrective.text = 'Raise heater setpoint';
  Object.assign(r.verification, { method: 'test', evidenceLink: 'https://x/y', verifiedBy: 'acc1', verifiedDate: '2026-12-01' });
  return r;
}

test('empty record is incomplete and lists everything', () => {
  assert.equal(isComplete(emptyRecord()), false);
  assert.ok(missingSteps(emptyRecord()).includes('Verification evidence'));
});
test('null/undefined record does not throw', () => {
  assert.equal(isComplete(null), false);
  assert.ok(missingSteps(undefined).length > 0);
});
test('full record is complete', () => {
  assert.equal(isComplete(full()), true);
  assert.deepEqual(missingSteps(full()), []);
});
test('missing evidence is named', () => {
  const r = full();
  r.verification.evidenceLink = '   ';
  assert.deepEqual(missingSteps(r), ['Verification evidence']);
});
test('stepStatus tracks the four steps', () => {
  const r = full();
  r.corrective.text = '';
  assert.deepEqual(stepStatus(r), { detect: true, rootCause: true, corrective: false, verification: true });
});
test('subsystemLabel', () => assert.equal(subsystemLabel('EPS'), 'subsystem-eps'));
