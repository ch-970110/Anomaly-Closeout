'use strict';
const test = require('node:test');
const assert = require('node:assert');
const mock = require('./helpers/mock-forge');
const { requireEvidence } = require('../src/validator/requireEvidence');
const { applyStep, auditComment, StepError } = require('../src/lib/steps');
const { buildQueries, rank } = require('../src/actions/findSimilarAnomalies');
const { buildCql } = require('../src/actions/findTestReports');
const { getAnomaly } = require('../src/actions/getAnomaly');
const { findSimilarAnomalies } = require('../src/actions/findSimilarAnomalies');
const { findTestReports } = require('../src/actions/findTestReports');
const { isComplete } = require('../src/lib/closeout');

const ctx = { accountId: 'acc-1', now: new Date('2026-12-20T10:00:00Z') };
function completeRecord() {
  let r = applyStep(null, 'detect', { subsystem: 'EPS', severity: 2, observed: 'sag' }, ctx).record;
  r = applyStep(r, 'rootCause', { text: 'cold battery' }, ctx).record;
  r = applyStep(r, 'corrective', { text: 'heater' }, ctx).record;
  return applyStep(r, 'verification', { method: 'test', evidenceLink: 'https://wiki/x', verifiedDate: '2026-12-19' }, ctx).record;
}

test.beforeEach(() => mock.reset());

// ---- steps
test('applyStep fills who/when on the server and builds history', () => {
  const r = completeRecord();
  assert.equal(r.detect.recordedBy, 'acc-1');
  assert.equal(r.verification.verifiedBy, 'acc-1');
  assert.equal(r.history.length, 4);
  assert.ok(isComplete(r));
});
test('applyStep rejects bad input with readable messages', () => {
  assert.throws(() => applyStep(null, 'detect', { subsystem: 'Nope', severity: 2, observed: 'x' }, ctx), StepError);
  assert.throws(() => applyStep(null, 'verification', { method: 'test', evidenceLink: '', verifiedDate: '2026-01-01' }, ctx), /evidence required/i);
  assert.throws(() => applyStep(null, 'bogus', {}, ctx), /Unknown step/);
});
test('applyStep caps a 6000-char description', () => {
  const r = applyStep(null, 'detect', { subsystem: 'EPS', severity: 1, observed: 'x'.repeat(6000) }, ctx).record;
  assert.equal(r.detect.observed.length, 5000);
});
test('audit comment truncates to 200 chars', () => {
  const c = auditComment('rootCause', 'Ada', 'y'.repeat(300));
  assert.match(c, /^\[Closeout\] Root cause recorded by Ada: y{200}…$/);
});

test('applyStep reports unchanged when the same data is saved again', () => {
  const first = applyStep(null, 'corrective', { text: 'Fix' }, ctx);
  assert.equal(first.changed, true);
  const again = applyStep(first.record, 'corrective', { text: ' Fix ' }, ctx);
  assert.equal(again.changed, false);
  assert.equal(again.record.history.length, 1, 'no extra history entry');
  assert.equal(applyStep(first.record, 'corrective', { text: 'Other fix' }, ctx).changed, true);
});

test('applyStep: unchanged even when storage returns keys in another order', () => {
  const data = { method: 'test', passCriteria: 'ok', evidenceLink: 'log.csv', verifiedDate: '2026-12-20' };
  const first = applyStep(null, 'verification', data, ctx).record;
  // Forge storage does not keep object key order: simulate it by reversing every object's keys.
  const reorder = (v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reorder(v[k])])) : v);
  assert.equal(applyStep(reorder(first), 'verification', data, ctx).changed, false);
});

// ---- validator
test('validator: no record blocks', async () => {
  const r = await requireEvidence({ issue: { id: '1', key: 'DCS-1' } });
  assert.equal(r.result, false);
  assert.match(r.errorMessage, /Verification evidence required/);
});
test('validator: incomplete lists missing items', async () => {
  const rec = completeRecord();
  rec.verification.evidenceLink = '';
  mock.store.set('closeout:2', rec);
  const r = await requireEvidence({ issue: { id: 2 } });
  assert.equal(r.result, false);
  assert.match(r.errorMessage, /Missing: Verification evidence/);
});
test('validator: complete passes', async () => {
  mock.store.set('closeout:3', completeRecord());
  assert.deepEqual(await requireEvidence({ issue: { id: '3' } }), { result: true, errorMessage: '' });
});
test('validator: no issue id fails closed', async () => {
  assert.equal((await requireEvidence({})).result, false);
});

// ---- queries
test('JQL ladder escapes and orders strategies', () => {
  const q = buildQueries({ projectKey: 'DCS', subsystem: 'EPS', keywords: ['voltage', 'trans"mit'], excludeKey: 'DCS-16' });
  assert.equal(q[0].name, 'same subsystem, all keywords');
  assert.ok(q.every((x) => x.jql.includes('key != "DCS-16"')));
  assert.ok(!q.some((x) => /trans"mit/.test(x.jql)));
  assert.equal(q[q.length - 1].name, 'same subsystem only');
});
test('JQL ladder with no keywords and no subsystem is empty', () => {
  assert.deepEqual(buildQueries({ projectKey: 'DCS', subsystem: '', keywords: [], excludeKey: 'DCS-1' }), []);
});
test('rank keeps stricter strategy first', () => {
  const r = rank([{ matchedBy: 'b', summary: 'x' }, { matchedBy: 'a', summary: 'y' }], [], ['a', 'b']);
  assert.equal(r[0].matchedBy, 'a');
});
test('CQL escapes quotes and scopes to space', () => {
  const c = buildCql({ subsystem: 'EPS', keywords: ['bus"'], spaceKey: 'DCS' });
  assert.match(c, /space = "DCS"/);
  assert.match(c, /bus\\"/);
});

// ---- actions
test('issueKeyFrom: bad AI input falls back to the Rovo context, then the URL', () => {
  const { issueKeyFrom } = require('../src/actions/common');
  assert.equal(issueKeyFrom({ issueKey: 'dcs-7' }), 'DCS-7');
  assert.equal(issueKeyFrom({ issueKey: 'the current issue', context: { jira: { issueKey: 'DCS-8' } } }), 'DCS-8');
  assert.equal(issueKeyFrom({ context: { jira: { issueKey: 1, url: 'https://x.atlassian.net/browse/FAA-1' } } }), 'FAA-1');
  assert.equal(issueKeyFrom({}), null);
});

test('get-anomaly: bad key gives an error, not a throw', async () => {
  assert.match((await getAnomaly({ issueKey: 'not a key' })).error, /issue key/);
});
test('get-anomaly: 404 is "not found or not visible"', async () => {
  const r = await getAnomaly({ issueKey: 'DCS-99' });
  assert.equal(r.error, 'Issue DCS-99 not found or not visible to you.');
});
test('get-anomaly: reads issue + record; issue key from context works', async () => {
  mock.on('GET', '/rest/api/3/issue/DCS-5', () => ({ body: { id: '10005', key: 'DCS-5', self: 'https://demo.atlassian.net/rest/api/3/issue/10005', fields: { summary: 'Star tracker loses lock', description: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'After panel deploy' }] }] }, labels: ['subsystem-adcs'], status: { name: 'Open' }, project: { key: 'DCS' } } } }));
  const r = await getAnomaly({ context: { jira: { issueKey: 'DCS-5' } } });
  assert.equal(r.subsystem, 'ADCS');
  assert.equal(r.description, 'After panel deploy');
  assert.equal(r.url, 'https://demo.atlassian.net/browse/DCS-5');
  assert.equal(r.closeout.started, false);
});
test('find-similar: falls back down the ladder and attaches root causes', async () => {
  mock.on('GET', '/rest/api/3/issue/DCS-16', () => ({ body: { id: '16', key: 'DCS-16', self: 'https://d.atlassian.net/rest/api/3/issue/16', fields: { summary: 'EPS bus voltage drops when UHF transmitter keys up', labels: ['subsystem-eps'], project: { key: 'DCS' } } } }));
  let n = 0;
  mock.on('POST', '/rest/api/3/search/jql', (body) => {
    n++;
    if (n === 1) return { body: { issues: [] } };
    return { body: { issues: [{ id: '1', key: 'DCS-1', fields: { summary: 'EPS brownout during UHF transmit', labels: ['subsystem-eps'] } }] } };
  });
  mock.store.set('closeout:1', completeRecord());
  const r = await findSimilarAnomalies({ issueKey: 'DCS-16' });
  assert.equal(r.results.length, 1);
  assert.equal(r.results[0].rootCause, 'cold battery');
  assert.ok(r.queryUsed.length >= 2);
  assert.ok(r.keywordsUsed.includes('voltage'));
});
test('find-similar: no hits returns an honest note', async () => {
  mock.on('GET', '/rest/api/3/issue/X-1', () => ({ body: { id: '9', key: 'X-1', fields: { summary: 'Star tracker loses lock after solar panel deploy', labels: [], project: { key: 'X' } } } }));
  mock.on('POST', '/rest/api/3/search/jql', () => ({ body: { issues: [] } }));
  const r = await findSimilarAnomalies({ issueKey: 'X-1' });
  assert.equal(r.results.length, 0);
  assert.match(r.note, /History is thin/);
});
test('find-test-reports: widens to site-wide when space is empty; Confluence 403 is handled', async () => {
  mock.store.set('settings:reportSpaceKey', 'DCS');
  const seen = [];
  mock.on('GET', '/wiki/rest/api/search', (_, path) => {
    seen.push(decodeURIComponent(path));
    if (seen.length === 1) return { body: { results: [] } };
    return { body: { _links: { base: 'https://d.atlassian.net/wiki' }, results: [{ content: { title: 'EPS bench test', _links: { webui: '/spaces/DCS/pages/1' } }, excerpt: '@@@hl@@@bus@@@endhl@@@ voltage' }] } };
  });
  const r = await findTestReports({ subsystem: 'eps', keywords: 'bus voltage transmit' });
  assert.equal(r.results[0].url, 'https://d.atlassian.net/wiki/spaces/DCS/pages/1');
  assert.equal(r.results[0].excerpt, 'bus voltage');
  assert.match(seen[0], /space = "DCS"/);
  assert.ok(!/space =/.test(seen[1]));
  mock.reset();
  mock.on('GET', '/wiki/rest/api/search', () => ({ status: 403, body: { message: 'nope' } }));
  assert.match((await findTestReports({ subsystem: 'EPS' })).error, /Confluence is not available/);
});
