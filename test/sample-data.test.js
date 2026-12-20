'use strict';
const test = require('node:test');
const assert = require('node:assert');
const data = require('../data/sample-anomalies.json');
const reports = require('../data/sample-test-reports.json');
const { isComplete, SUBSYSTEMS } = require('../src/lib/closeout');
const { buildSampleRecord, validateSampleItem } = require('../src/lib/sample');

test('15 closed + 1 open, every subsystem covered', () => {
  assert.equal(data.anomalies.filter((a) => a.closed).length, 15);
  assert.equal(data.anomalies.filter((a) => !a.closed).length, 1);
  for (const s of SUBSYSTEMS) assert.ok(data.anomalies.some((a) => a.subsystem === s), s);
});
test('items are well-formed', () => {
  for (const a of data.anomalies) assert.deepEqual(validateSampleItem(a), [], a.sampleId);
});
test('every closed record is complete, with and without report URLs', () => {
  const urls = Object.fromEntries(reports.reports.map((r) => [r.reportName, 'https://example.test/' + r.reportName]));
  for (const a of data.anomalies.filter((x) => x.closed)) {
    assert.ok(isComplete(buildSampleRecord(a, { reportUrls: urls, accountId: 'acc' })), a.sampleId);
    assert.ok(isComplete(buildSampleRecord(a, { accountId: 'acc' })), a.sampleId + ' no urls');
  }
});
test('open demo target is not complete', () => {
  const open = data.anomalies.find((a) => !a.closed);
  assert.equal(isComplete(buildSampleRecord(open, { accountId: 'acc' })), false);
  assert.match(open.summary, /6\.1 V/);
});
test('report references resolve to a real report', () => {
  const names = new Set(reports.reports.map((r) => r.reportName));
  for (const a of data.anomalies.filter((x) => x.closed)) {
    const n = a.closeout.verification.evidenceReport;
    if (n) assert.ok(names.has(n), n);
  }
});
test('no third-party org names', () => {
  const s = JSON.stringify([data, reports]).toLowerCase();
  for (const bad of ['nasa', 'spacex', 'esa ', 'university', 'jpl']) assert.ok(!s.includes(bad), bad);
});
