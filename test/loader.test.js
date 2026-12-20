'use strict';
const test = require('node:test');
const assert = require('node:assert');
const mock = require('./helpers/mock-forge');
const setup = require('../src/resolvers/setup');
const panel = require('../src/resolvers/panel');
const { isComplete } = require('../src/lib/closeout');
const { requireEvidence } = require('../src/validator/requireEvidence');

const call = (h, functionKey, payload, context = { accountId: 'acc-1' }) =>
  h({ call: { functionKey, payload }, context }, { principal: { accountId: context.accountId } });

function fakeSite() {
  const site = { canClose: true };
  const issues = []; // { id, key, fields, status }
  const pages = [];
  mock.on('GET', '/wiki/api/v2/spaces', () => ({ body: { results: [{ id: '77', key: 'DCS', name: 'Demo' }] } }));
  mock.on('GET', '/wiki/rest/api/search', (_, path) => {
    const t = decodeURIComponent(path).match(/title = "(.*?)"/);
    const hit = t && pages.find((p) => p.title === t[1].replace(/\\"/g, '"'));
    return { body: { _links: { base: 'https://d/wiki' }, results: hit ? [{ content: { title: hit.title, _links: { webui: '/p/' + hit.id } } }] : [] } };
  });
  mock.on('POST', '/wiki/api/v2/pages', (b) => { const id = String(pages.length + 1); pages.push({ id, title: b.title }); return { body: { id, title: b.title, _links: { base: 'https://d/wiki', webui: '/p/' + id } } }; });
  mock.on('POST', '/rest/api/3/search/jql', () => ({ body: { issues: issues.map((i) => ({ id: i.id, key: i.key, fields: { summary: i.fields.summary, status: { statusCategory: { key: i.status === 'Done' ? 'done' : 'new' } } } })) } }));
  mock.on('GET', '/rest/api/3/project/DCS', () => ({ body: { id: '100', issueTypes: [{ id: '3', name: 'Sub-task', subtask: true }, { id: '1', name: 'Epic', subtask: false, hierarchyLevel: 1 }, { id: '2', name: 'Task', subtask: false, hierarchyLevel: 0 }] } }));
  mock.on('POST', /^\/rest\/api\/3\/issue$/, (b) => { const n = issues.length + 1; const i = { id: String(1000 + n), key: 'DCS-' + n, fields: b.fields, status: 'To Do' }; issues.push(i); return { status: 201, body: { id: i.id, key: i.key } }; });
  mock.on('GET', '/rest/api/3/issue/', () => ({ body: { transitions: site.canClose ? [{ id: '31', to: { name: 'Done', statusCategory: { key: 'done' } } }] : [] } }));
  mock.on('POST', '/rest/api/3/issue/', (_, path) => { const id = path.split('/')[5]; const i = issues.find((x) => x.id === id); if (i) i.status = 'Done'; return { status: 204 }; });
  return Object.assign(site, { issues, pages });
}

/** What Jira answers to "may this user edit the issue?" */
function mockCanEdit(havePermission) {
  mock.on('GET', '/rest/api/3/mypermissions', () => ({ body: { permissions: { EDIT_ISSUES: { key: 'EDIT_ISSUES', havePermission } } } }));
}

async function loadAll(spaceKey) {
  const r = await call(setup.handler, 'loadSampleData', { projectKey: 'DCS', spaceKey, phase: 'reports' });
  assert.ok(!r.error, r.error);
  let offset = 0; let last;
  while (offset != null) {
    last = await call(setup.handler, 'loadSampleData', { projectKey: 'DCS', phase: 'issues', offset });
    assert.ok(!last.error, last.error);
    offset = last.nextOffset;
  }
  return { r, last };
}

test.beforeEach(() => mock.reset());

test('loader creates everything, links reports, and is idempotent', async () => {
  const site = fakeSite();
  const { r, last } = await loadAll('DCS');
  assert.equal(r.result.created, 4);
  assert.equal(last.totals.created, 16);
  assert.equal(site.issues.length, 16);
  assert.equal(site.issues.filter((i) => i.status === 'Done').length, 15);
  assert.ok(site.issues.every((i) => i.fields.issuetype.id === '2'), 'uses the standard level-0 type');
  const brownout = site.issues.find((i) => /brownout during UHF/.test(i.fields.summary));
  const rec = mock.store.get('closeout:' + brownout.id);
  assert.ok(isComplete(rec));
  assert.match(rec.verification.evidenceLink, /^https:\/\/d\/wiki\/p\//);
  const open = site.issues.find((i) => /6\.1 V/.test(i.fields.summary));
  assert.equal(open.status, 'To Do');
  assert.equal(isComplete(mock.store.get('closeout:' + open.id)), false);

  const again = await loadAll('DCS');
  assert.equal(again.r.result.created, 0);
  assert.equal(again.r.result.existing, 4);
  assert.equal(again.last.totals.created, 0);
  assert.equal(site.issues.length, 16);
  assert.equal(site.pages.length, 4);
});

test('loader without a Confluence space still completes closeouts', async () => {
  const site = fakeSite();
  const { r } = await loadAll(null);
  assert.ok(r.result.skipped);
  assert.equal(site.pages.length, 0);
  assert.ok(site.issues.filter((i) => i.status === 'Done').length === 15);
});

test('loader: pressing again closes past anomalies that could not be closed the first time', async () => {
  const site = fakeSite();
  site.canClose = false; // workflow has no transition into Done yet
  const first = await loadAll(null);
  assert.equal(first.last.totals.notClosed.length, 15);

  const stillStuck = await loadAll(null);
  assert.equal(stillStuck.last.totals.notClosed.length, 15, 'a rerun keeps reporting what is still open');

  site.canClose = true; // the user fixed the workflow
  const again = await loadAll(null);
  assert.equal(again.last.totals.created, 0);
  assert.deepEqual(again.last.totals.notClosed, []);
  assert.equal(site.issues.filter((i) => i.status === 'Done').length, 15);
  assert.equal(site.issues.find((i) => /6\.1 V/.test(i.fields.summary)).status, 'To Do', 'the demo target stays open');

  const before = mock.calls.length;
  await loadAll(null);
  assert.equal(mock.calls.slice(before).filter((c) => /\/transitions/.test(c.path)).length, 0, 'closed issues are left alone');
});

test('loader rejects a missing project key', async () => {
  assert.match((await call(setup.handler, 'loadSampleData', { phase: 'reports' })).error, /Choose a Jira project/);
});

test('panel: save step writes record, labels and audit comment; errors are readable', async () => {
  const comments = []; const labelOps = [];
  mockCanEdit(true);
  mock.on('GET', '/rest/api/3/myself', () => ({ body: { displayName: 'Ada Engineer' } }));
  mock.on('POST', '/rest/api/3/issue/55/comment', (b) => { comments.push(b); return { status: 201, body: {} }; });
  mock.on('PUT', '/rest/api/3/issue/55', (b) => { labelOps.push(b); return { status: 204 }; });
  const context = { accountId: 'acc-9', extension: { issue: { id: '55', key: 'DCS-55' } } };
  const empty = await call(panel.handler, 'getCloseout', {}, context);
  assert.equal(empty.started, false);
  const res = await call(panel.handler, 'saveStep', { step: 'detect', data: { subsystem: 'ADCS', severity: 3, observed: 'Star tracker loses lock' } }, context);
  assert.deepEqual(res.warnings, []);
  assert.equal(res.steps.detect, true);
  assert.equal(mock.store.get('closeout:55').detect.recordedBy, 'acc-9');
  assert.match(JSON.stringify(comments[0]), /\[Closeout\] Detect recorded by Ada Engineer/);
  assert.deepEqual(labelOps[0].update.labels, [{ add: 'anomaly' }, { add: 'subsystem-adcs' }]);
  // change subsystem removes old label
  await call(panel.handler, 'saveStep', { step: 'detect', data: { subsystem: 'Software', severity: 3, observed: 'x' } }, context);
  assert.deepEqual(labelOps[1].update.labels, [{ remove: 'subsystem-adcs' }, { add: 'anomaly' }, { add: 'subsystem-software' }]);
  const bad = await call(panel.handler, 'saveStep', { step: 'verification', data: { method: 'test' } }, context);
  assert.match(bad.error, /evidence required/i);
  const noIssue = await call(panel.handler, 'getCloseout', {}, { accountId: 'a' });
  assert.match(noIssue.error, /opened on a Jira issue/);
});

test('panel: saving the same step twice posts one audit comment', async () => {
  const comments = [];
  mockCanEdit(true);
  mock.on('GET', '/rest/api/3/myself', () => ({ body: { displayName: 'Ada' } }));
  mock.on('POST', '/rest/api/3/issue/57/comment', (b) => { comments.push(b); return { status: 201, body: {} }; });
  const context = { accountId: 'acc-9', extension: { issue: { id: '57' } } };
  const data = { method: 'test', evidenceLink: 'Attachment: log.csv', verifiedDate: '2026-12-20' };
  await call(panel.handler, 'saveStep', { step: 'verification', data }, context);
  const second = await call(panel.handler, 'saveStep', { step: 'verification', data }, context);
  assert.equal(comments.length, 1);
  assert.equal(second.unchanged, true);
  assert.equal(mock.store.get('closeout:57').history.length, 1);
});

test('panel: comment failure still saves, with a warning', async () => {
  mockCanEdit(true);
  mock.on('GET', '/rest/api/3/myself', () => ({ status: 500, body: {} }));
  const context = { accountId: 'acc-9', extension: { issue: { id: '56' } } };
  const res = await call(panel.handler, 'saveStep', { step: 'corrective', data: { text: 'Fix' } }, context);
  assert.ok(mock.store.get('closeout:56'));
  assert.match(res.warnings.join(' '), /audit comment could not be posted/);
});

const FULL_CLOSEOUT = [
  ['detect', { subsystem: 'EPS', severity: 2, observed: 'Bus sag' }],
  ['rootCause', { text: 'Cold battery' }],
  ['corrective', { text: 'Raise heater setpoint' }],
  ['verification', { method: 'test', evidenceLink: 'log.csv', verifiedDate: '2026-12-20' }],
];

test('panel: a user who cannot edit the issue cannot record steps or satisfy the closure gate', async () => {
  mockCanEdit(false);
  const context = { accountId: 'viewer', extension: { issue: { id: '58' } } };
  for (const [step, data] of FULL_CLOSEOUT) {
    const res = await call(panel.handler, 'saveStep', { step, data }, context);
    assert.match(res.error || '', /do not have permission/, step);
  }
  assert.equal(mock.store.has('closeout:58'), false);
  assert.equal((await requireEvidence({ issue: { id: '58' } })).result, false);
  const check = mock.calls.find((c) => c.path.startsWith('/rest/api/3/mypermissions'));
  assert.match(check.path, /issueId=58/, 'asks about this issue, not the whole site');
});

test('panel: if the permission check itself fails, nothing is saved', async () => {
  mock.on('GET', '/rest/api/3/mypermissions', () => ({ status: 500, body: {} }));
  const context = { accountId: 'acc-9', extension: { issue: { id: '59' } } };
  const res = await call(panel.handler, 'saveStep', { step: 'corrective', data: { text: 'Fix' } }, context);
  assert.match(res.error, /Something went wrong/);
  assert.equal(mock.store.has('closeout:59'), false);
});
