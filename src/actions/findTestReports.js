'use strict';
const confluence = require('../lib/confluence');
const { getSetting } = require('../lib/store');
const { extractKeywords, escapeJql } = require('../lib/keywords');
const { SUBSYSTEMS } = require('../lib/closeout');
const { input, trunc, logPayloadOnce } = require('./common');
const { siteUrl, publicUrl, isGatewayUrl } = require('../lib/site');

const MAX = 6;

function buildCql({ subsystem, keywords, spaceKey }) {
  const terms = [];
  if (subsystem) terms.push(`title ~ "${escapeJql(subsystem)}"`, `text ~ "${escapeJql(subsystem)}"`);
  for (const k of keywords) terms.push(`text ~ "${escapeJql(k)}"`);
  if (!terms.length) terms.push('title ~ "test report"');
  const space = spaceKey ? ` AND space = "${escapeJql(spaceKey)}"` : '';
  return `type = page${space} AND (${terms.join(' OR ')}) ORDER BY lastmodified DESC`;
}

async function findTestReports(payload) {
  logPayloadOnce('find-test-reports', payload);
  const rawSub = String(input(payload, 'subsystem') || '').trim();
  const subsystem = SUBSYSTEMS.find((s) => s.toLowerCase() === rawSub.toLowerCase()) || rawSub.slice(0, 40);
  const keywords = extractKeywords(String(input(payload, 'keywords') || ''), 4);
  let spaceKey = null;
  try { spaceKey = (await getSetting('reportSpaceKey')) || null; } catch (_) { /* site-wide */ }

  const run = async (sk) => {
    const cql = buildCql({ subsystem, keywords, spaceKey: sk });
    return { cql, results: await confluence.cqlSearch(cql, MAX) };
  };
  try {
    let out = await run(spaceKey);
    if (!out.results.length && spaceKey) out = await run(null); // widen to site-wide
    const site = out.results.some((r) => isGatewayUrl(r.url)) ? await siteUrl({ context: payload && payload.context }) : '';
    return {
      subsystem,
      keywordsUsed: keywords,
      scope: spaceKey ? `space ${spaceKey} first, then site-wide if empty` : 'site-wide',
      queryUsed: out.cql,
      results: out.results.map((r) => ({ title: r.title, url: publicUrl(r.url, site) || undefined, excerpt: trunc(r.excerpt, 300) })),
      note: out.results.length ? undefined : 'No Confluence test reports matched. Say so; do not invent reports.',
    };
  } catch (e) {
    if ([401, 403].includes(e.status)) return { error: 'Confluence is not available to this app or to you on this site.', results: [] };
    return { error: `Confluence search failed: ${e.message}`, results: [] };
  }
}

module.exports = { findTestReports, buildCql };
