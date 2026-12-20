'use strict';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;

/** Rovo passes inputs on the payload; context (e.g. the open issue) under payload.context. Accept both. */
function input(payload, name) {
  const p = payload || {};
  if (p[name] != null && p[name] !== '') return p[name];
  if (p.inputs && p.inputs[name] != null) return p.inputs[name];
  return undefined;
}

function issueKeyFrom(payload) {
  const raw = input(payload, 'issueKey') || (payload && payload.context && payload.context.jira && payload.context.jira.issueKey);
  const key = String(raw || '').trim().toUpperCase();
  return ISSUE_KEY.test(key) ? key : null;
}

const trunc = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n) + '…' : t;
};

function siteBase(issueSelf) {
  // issue.self is like https://<site>/rest/api/3/issue/10001
  const m = String(issueSelf || '').match(/^(https:\/\/[^/]+)/);
  return m ? m[1] : '';
}

function logPayloadOnce(name, payload) {
  // M1 note: logs the shape (keys only, no content) so NOTES.md can record where inputs arrive.
  try {
    const ctx = payload && payload.context;
    console.log(`[${name}] payload keys=${Object.keys(payload || {}).join(',')} context keys=${ctx ? Object.keys(ctx).join(',') : '-'}`);
  } catch (_) { /* ignore */ }
}

module.exports = { input, issueKeyFrom, trunc, siteBase, logPayloadOnce };
