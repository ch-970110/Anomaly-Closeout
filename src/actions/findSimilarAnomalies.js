'use strict';
const jira = require('../lib/jira');
const { getCloseout } = require('../lib/store');
const { adfToText } = require('../lib/adf');
const { extractKeywords, searchText, escapeJql } = require('../lib/keywords');
const { subsystemLabel } = require('../lib/closeout');
const { input, issueKeyFrom, trunc, logPayloadOnce } = require('./common');
const { siteUrl } = require('../lib/site');
const { subsystemFromLabels } = require('./getAnomaly');

const MAX = 10;
const SUBSYSTEM_ONLY = 'same subsystem only'; // matches the subsystem, not the symptoms
// A repeat must share this many search words. One or two is usually just the part name
// ("reaction wheel"); live, AC-17 shares 4 with AC-2 and AC-23 shares 2 with AC-3.
const RECURRENCE_MIN_SHARED = 3;

/** Build the fallback ladder of JQL queries, strictest first. Exported for tests. */
function buildQueries({ projectKey, subsystem, keywords, excludeKey }) {
  const base = `project = "${escapeJql(projectKey)}" AND statusCategory = Done AND key != "${escapeJql(excludeKey)}"`;
  const all = searchText(keywords);
  const words = (keywords || []).map((k) => searchText([k])).filter(Boolean);
  const any = words.length ? `(${words.map((w) => `text ~ "${w}"`).join(' OR ')})` : '';
  const sub = subsystem ? `labels = "${subsystemLabel(subsystem)}"` : '';
  const order = ' ORDER BY updated DESC';
  const q = [];
  if (sub && all) q.push({ name: 'same subsystem, all keywords', jql: `${base} AND ${sub} AND text ~ "${all}"${order}` });
  if (sub && any && words.length > 1) q.push({ name: 'same subsystem, any keyword', jql: `${base} AND ${sub} AND ${any}${order}` });
  if (any) q.push({ name: 'any subsystem, any keyword', jql: `${base} AND ${any}${order}` });
  if (sub) q.push({ name: SUBSYSTEM_ONLY, jql: `${base} AND ${sub}${order}` });
  return q;
}

/** Rank: earlier (stricter) strategy first, then keyword overlap with the summary. */
function rank(results, keywords, strategies) {
  const order = new Map(strategies.map((s, i) => [s, i]));
  const overlap = (s) => (keywords || []).filter((k) => String(s || '').toLowerCase().includes(k)).length;
  return results.slice().sort((a, b) => (order.get(a.matchedBy) - order.get(b.matchedBy)) || (overlap(b.summary) - overlap(a.summary)));
}

/**
 * Is this a repeat? A closed anomaly in the same subsystem that matched on symptom
 * keywords suggests the earlier corrective action did not hold. Exported for tests.
 */
function recurrence(results, subsystem, key, keywords = []) {
  const sub = String(subsystem || '').toLowerCase();
  const need = Math.min(RECURRENCE_MIN_SHARED, keywords.length || RECURRENCE_MIN_SHARED);
  const bySymptom = results.filter((r) => r.matchedBy !== SUBSYSTEM_ONLY && (r.sharedKeywords || []).length >= need);
  const same = sub ? bySymptom.filter((r) => String(r.subsystem || '').toLowerCase() === sub).map((r) => r.key) : [];
  const other = bySymptom.map((r) => r.key).filter((k) => !same.includes(k));
  const note = same.length
    ? `${same.join(', ')} ${same.length === 1 ? 'is a closed anomaly' : 'are closed anomalies'} in the same subsystem (${subsystem}) with matching symptoms. Treat ${key} as a possible recurrence: check whether that corrective action was applied and still holds.`
    : 'No closed anomaly in the same subsystem matched these symptoms, so this does not look like a repeat.';
  return { recurring: same.length > 0, sameSubsystemSymptomMatches: same, otherSubsystemSymptomMatches: other, note };
}

async function findSimilarAnomalies(payload) {
  logPayloadOnce('find-similar-anomalies', payload);
  const key = issueKeyFrom(payload);
  if (!key) return { error: 'Give me the Jira issue key of the anomaly to compare against.' };
  let issue;
  try {
    issue = await jira.getIssue(key);
  } catch (e) {
    if ([401, 403, 404].includes(e.status)) return { error: `Issue ${key} not found or not visible to you.` };
    return { error: `Could not read ${key}: ${e.message}` };
  }
  const f = issue.fields || {};
  let rec = null;
  try { rec = await getCloseout(issue.id); } catch (_) { /* optional */ }
  const subsystem = (rec && rec.subsystem) || subsystemFromLabels(f.labels);
  const extra = String(input(payload, 'keywords') || '');
  const source = [f.summary, extra, extra, adfToText(f.description).slice(0, 3000), rec && rec.detect && rec.detect.observed].join(' ');
  const keywords = extractKeywords(source, 5);

  const queries = buildQueries({ projectKey: f.project.key, subsystem, keywords, excludeKey: key });
  const seen = new Map();
  const tried = [];
  for (const q of queries) {
    if (seen.size >= 5) break;
    try {
      const hits = await jira.searchJql(q.jql, { fields: ['summary', 'labels', 'status', 'description'], maxResults: MAX });
      tried.push({ strategy: q.name, jql: q.jql, hits: hits.length });
      for (const h of hits) if (!seen.has(h.key) && seen.size < MAX) seen.set(h.key, { ...h, matchedBy: q.name });
    } catch (e) {
      tried.push({ strategy: q.name, jql: q.jql, error: e.message });
    }
  }

  const base = await siteUrl({ context: payload && payload.context, hints: [issue.self] });
  const results = await Promise.all([...seen.values()].map(async (h) => {
    let c = null;
    try { c = await getCloseout(h.id); } catch (_) { /* skip */ }
    const text = `${(h.fields && h.fields.summary) || ''} ${adfToText(h.fields && h.fields.description)}`.toLowerCase();
    return {
      key: h.key,
      url: base ? `${base}/browse/${h.key}` : undefined,
      summary: h.fields && h.fields.summary,
      subsystem: (c && c.subsystem) || subsystemFromLabels(h.fields && h.fields.labels),
      matchedBy: h.matchedBy,
      sharedKeywords: keywords.filter((w) => text.includes(w)),
      rootCause: c ? trunc(c.rootCause && c.rootCause.text, 300) : '(no closeout recorded)',
      correctiveAction: c ? trunc(c.corrective && c.corrective.text, 300) : '',
      verificationEvidence: c && c.verification ? trunc(c.verification.evidenceLink, 300) : '',
    };
  }));

  const ranked = rank(results, keywords, queries.map((q) => q.name));
  return {
    anomaly: key,
    subsystem: subsystem || 'unknown',
    keywordsUsed: keywords,
    queryUsed: tried,
    results: ranked,
    pattern: recurrence(ranked, subsystem, key, keywords),
    note: ranked.length ? undefined : 'No closed anomalies matched. History is thin; reason from first principles and say so.',
  };
}

module.exports = { findSimilarAnomalies, buildQueries, rank, recurrence };
