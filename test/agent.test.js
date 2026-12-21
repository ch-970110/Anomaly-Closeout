'use strict';
// Links the agent cites must open on the customer's site, and the agent should be told
// when an anomaly repeats a closed one.
const test = require('node:test');
const assert = require('node:assert');
const mock = require('./helpers/mock-forge');
const { getAnomaly } = require('../src/actions/getAnomaly');
const { findSimilarAnomalies } = require('../src/actions/findSimilarAnomalies');
const { findTestReports } = require('../src/actions/findTestReports');
const setup = require('../src/resolvers/setup');

const SITE = 'https://team.atlassian.net';
const GATEWAY_SELF = (id) => `https://api.atlassian.com/ex/jira/cloud-1/rest/api/3/issue/${id}`;
const serverInfo = () => mock.on('GET', '/rest/api/3/serverInfo', () => ({ body: { baseUrl: SITE } }));
const issue = (key, id, fields) => mock.on('GET', `/rest/api/3/issue/${key}`, () => ({ body: { id, key, self: GATEWAY_SELF(id), fields: { project: { key: key.split('-')[0] }, labels: [], ...fields } } }));

test.beforeEach(() => mock.reset());

test('get-anomaly: links use the site URL even when Jira answers with API gateway URLs', async () => {
  serverInfo();
  issue('AC-2', '5', { summary: 'EPS brownout' });
  const r = await getAnomaly({ issueKey: 'AC-2' });
  assert.equal(r.url, `${SITE}/browse/AC-2`);
});

test('get-anomaly: without server info, the open issue URL gives the site', async () => {
  issue('AC-2', '5', { summary: 'EPS brownout' });
  const r = await getAnomaly({ issueKey: 'AC-2', context: { jira: { url: `${SITE}/browse/AC-17` } } });
  assert.equal(r.url, `${SITE}/browse/AC-2`);
});

test('get-anomaly: never returns a gateway link; leaves the URL out instead', async () => {
  issue('AC-2', '5', { summary: 'EPS brownout' });
  const r = await getAnomaly({ issueKey: 'AC-2' });
  assert.equal(r.key, 'AC-2');
  assert.equal(r.url, undefined);
});

test('find-test-reports: Confluence gateway links are rewritten to the site', async () => {
  serverInfo();
  mock.on('GET', '/wiki/rest/api/search', () => ({ body: { _links: { base: 'https://api.atlassian.com/ex/confluence/cloud-1/wiki' }, results: [{ content: { title: 'EPS bench test', _links: { webui: '/spaces/ENGS/pages/9' } } }] } }));
  const r = await findTestReports({ subsystem: 'EPS' });
  assert.equal(r.results[0].url, `${SITE}/wiki/spaces/ENGS/pages/9`);
});

test('loader: report links saved as verification evidence are site links', async () => {
  serverInfo();
  mock.on('GET', '/wiki/api/v2/spaces', () => ({ body: { results: [{ id: '77', key: 'ENGS', name: 'Eng' }] } }));
  mock.on('GET', '/wiki/rest/api/search', () => ({ body: { results: [] } }));
  mock.on('POST', '/wiki/api/v2/pages', (b) => ({ body: { id: '9', title: b.title, _links: { base: 'https://api.atlassian.com/ex/confluence/cloud-1/wiki', webui: '/spaces/ENGS/pages/9' } } }));
  const call = (payload) => setup.handler({ call: { functionKey: 'loadSampleData', payload }, context: { accountId: 'a' } }, { principal: { accountId: 'a' } });
  const r = await call({ projectKey: 'AC', spaceKey: 'ENGS', phase: 'reports' });
  assert.ok(!r.error, r.error);
  const urls = Object.values(mock.store.get('sample:AC').reportUrls);
  assert.equal(urls.length, 4);
  assert.ok(urls.every((u) => u === `${SITE}/wiki/spaces/ENGS/pages/9`), urls.join(' '));
});

/** A project with one closed EPS anomaly that shares symptoms, one ADCS one that shares a word, and one EPS one that shares nothing. */
function historyWithRepeat() {
  serverInfo();
  // Real sample-data text: AC-17 shares 4 search words with AC-2 (bus, voltage, thermal, sag).
  issue('AC-17', '17', { summary: 'EPS bus voltage drops to 6.1 V when UHF transmitter keys up', labels: ['subsystem-eps'],
    description: 'During the thermal vacuum soak the EPS bus voltage dropped to 6.1 V when the UHF transmitter keyed up. The OBC did not reset this time but telemetry shows a sag lasting about 250 ms.' });
  const AC2_TEXT = 'During the thermal vacuum soak at -10 C the bus voltage sagged and the OBC browned out when the UHF transmitter keyed up.';
  const hit = (id, key, summary, sub, description = AC2_TEXT) => ({ id, key, fields: { summary, labels: [`subsystem-${sub}`], description } });
  mock.on('POST', '/rest/api/3/search/jql', (body) => {
    const sameSub = /labels = "subsystem-eps"/.test(body.jql);
    const symptoms = /text ~/.test(body.jql);
    if (sameSub && symptoms) return { body: { issues: [hit('2', 'AC-2', 'EPS brownout during UHF transmit in cold soak', 'eps')] } };
    if (symptoms) return { body: { issues: [hit('2', 'AC-2', 'EPS brownout during UHF transmit in cold soak', 'eps'), hit('3', 'AC-3', 'Reaction wheel voltage spike', 'adcs')] } };
    return { body: { issues: [hit('4', 'AC-4', 'Battery heater thermostat stuck on', 'eps')] } };
  });
}

test('find-similar: flags a closed same-subsystem anomaly with matching symptoms as a possible recurrence', async () => {
  historyWithRepeat();
  const r = await findSimilarAnomalies({ issueKey: 'AC-17' });
  assert.equal(r.pattern.recurring, true);
  assert.deepEqual(r.pattern.sameSubsystemSymptomMatches, ['AC-2']);
  assert.deepEqual(r.pattern.otherSubsystemSymptomMatches, ['AC-3']);
  assert.match(r.pattern.note, /AC-2/);
  assert.ok(r.results.every((x) => x.url.startsWith(`${SITE}/browse/`)), 'result links use the site URL');
});

test('find-similar: sharing only the part name is not a recurrence (live AC-23 vs AC-3)', async () => {
  serverInfo();
  issue('AC-23', '23', { summary: 'Reaction wheel squeals during spin-up at room temperature', labels: ['subsystem-adcs'],
    description: 'Reaction wheel 2 makes a high-pitched noise for 3 seconds at spin-up. Current draw normal.' });
  mock.on('POST', '/rest/api/3/search/jql', (body) => ({ body: { issues: /text ~/.test(body.jql)
    ? [{ id: '3', key: 'AC-3', fields: { summary: 'Reaction wheel saturates during detumble', labels: ['subsystem-adcs'],
      description: 'Wheel speed hit its limit during detumble because the controller gains were too high.' } }]
    : [] } }));
  const r = await findSimilarAnomalies({ issueKey: 'AC-23' });
  assert.equal(r.results.length, 1, 'still listed as a similar anomaly');
  assert.equal(r.pattern.recurring, false);
});

test('find-similar: subsystem-only matches are not called a recurrence', async () => {
  serverInfo();
  issue('AC-20', '20', { summary: 'Star tracker loses lock after solar panel deploy', labels: ['subsystem-adcs'] });
  mock.on('POST', '/rest/api/3/search/jql', (body) => ({ body: { issues: /text ~/.test(body.jql) ? [] : [{ id: '8', key: 'AC-8', fields: { summary: 'Sun sensor glint', labels: ['subsystem-adcs'] } }] } }));
  const r = await findSimilarAnomalies({ issueKey: 'AC-20' });
  assert.equal(r.results.length, 1);
  assert.equal(r.pattern.recurring, false);
  assert.deepEqual(r.pattern.sameSubsystemSymptomMatches, []);
});
