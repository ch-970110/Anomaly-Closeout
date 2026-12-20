'use strict';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;

/** Rovo passes inputs on the payload; context (e.g. the open issue) under payload.context. Accept both. */
function input(payload, name) {
  const p = payload || {};
  if (p[name] != null && p[name] !== '') return p[name];
  if (p.inputs && p.inputs[name] != null) return p.inputs[name];
  return undefined;
}

/**
 * Issue key from the AI-filled input if it is well-formed, else from the deterministic
 * Rovo context (payload.context.jira.issueKey, or the key in payload.context.jira.url).
 * Docs: inputs are extracted by the LLM and can be wrong; the context is not.
 */
function issueKeyFrom(payload) {
  const norm = (v) => String(v == null ? '' : v).trim().toUpperCase();
  const fromInput = norm(input(payload, 'issueKey'));
  if (ISSUE_KEY.test(fromInput)) return fromInput;
  const jira = (payload && payload.context && payload.context.jira) || {};
  const fromCtx = norm(jira.issueKey);
  if (ISSUE_KEY.test(fromCtx)) return fromCtx;
  const m = String(jira.url || '').match(/\/browse\/([A-Za-z][A-Za-z0-9_]*-\d+)/);
  return m ? m[1].toUpperCase() : null;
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
