'use strict';

const STOPWORDS = new Set((
  'a an and are as at be been but by can could did do does for from had has have how if in into is it its ' +
  'may no not of on or our out over so than that the their then there these they this those to up was we were ' +
  'what when where which while will with would after before during again also just only very about above below ' +
  'between observed seen see noticed found issue problem anomaly test tests testing unit during'
).split(/\s+/));

const DOMAIN_BOOST = new Set([
  'brownout', 'voltage', 'saturation', 'dropout', 'dropouts', 'thermostat', 'reset', 'lock', 'deploy',
  'deployment', 'transmit', 'heater', 'battery', 'wheel', 'antenna', 'corruption', 'watchdog', 'drift',
  'leak', 'vibration', 'thermal', 'bus', 'sag', 'cold', 'stuck',
]);

/** Pull up to `max` distinctive search words out of free text. */
function extractKeywords(text, max = 6) {
  const words = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+(\.\d+)?[a-z]{0,3}$/.test(w));
  const score = new Map();
  words.forEach((w, i) => {
    const prev = score.get(w) || { n: 0, first: i };
    prev.n += 1;
    score.set(w, prev);
  });
  return [...score.entries()]
    .map(([w, s]) => ({ w, rank: (DOMAIN_BOOST.has(w) ? 100 : 0) + s.n * 5 - s.first * 0.01 }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, max)
    .map((x) => x.w);
}

/** Make a string safe inside a double-quoted JQL/CQL string literal. */
function escapeJql(s) {
  return String(s == null ? '' : s)
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .trim();
}

/** Keep only characters that are harmless in a text search, then escape. */
function searchText(words) {
  const clean = (Array.isArray(words) ? words : String(words || '').split(/\s+/))
    .map((w) => String(w).replace(/[^A-Za-z0-9._-]/g, ''))
    .filter(Boolean)
    .join(' ');
  return escapeJql(clean);
}

module.exports = { extractKeywords, escapeJql, searchText };
