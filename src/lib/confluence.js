'use strict';
const api = require('@forge/api');
const { route } = api;

class ConfluenceError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function call(r, init, as = 'user') {
  const c = as === 'app' ? api.asApp() : api.asUser();
  const res = await c.requestConfluence(r, {
    ...init,
    headers: { Accept: 'application/json', ...(init && init.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (_) { body = text; }
  if (!res.ok) {
    const msg = (body && (body.message || (body.errors && body.errors.map((e) => e.title || e.code).join('; ')))) || `HTTP ${res.status}`;
    throw new ConfluenceError(res.status, msg);
  }
  return body;
}

async function listSpaces() {
  const body = await call(route`/wiki/api/v2/spaces?limit=50&type=global&status=current`);
  return ((body && body.results) || []).map((s) => ({ id: s.id, key: s.key, name: s.name }));
}

async function getSpaceByKey(key) {
  const body = await call(route`/wiki/api/v2/spaces?keys=${key}&limit=1`);
  const s = body && body.results && body.results[0];
  return s ? { id: s.id, key: s.key, name: s.name } : null;
}

/** CQL search (v1 search endpoint). Returns { title, url, excerpt }. */
async function cqlSearch(cql, limit = 6) {
  const body = await call(route`/wiki/rest/api/search?cql=${cql}&limit=${String(limit)}&excerpt=highlight`);
  const base = (body && body._links && body._links.base) || '';
  return ((body && body.results) || []).map((r) => {
    const content = r.content || {};
    const webui = (content._links && content._links.webui) || r.url || '';
    return {
      title: content.title || r.title || '',
      url: webui.startsWith('http') ? webui : base + webui,
      excerpt: String(r.excerpt || '').replace(/@@@(end)?hl@@@/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 300),
      spaceKey: (r.resultGlobalContainer && r.resultGlobalContainer.displayUrl || '').split('/').pop() || '',
    };
  });
}

async function createPage(spaceId, title, storageBody) {
  const body = await call(route`/wiki/api/v2/pages`, {
    method: 'POST',
    body: JSON.stringify({ spaceId, status: 'current', title, body: { representation: 'storage', value: storageBody } }),
  });
  const base = (body && body._links && body._links.base) || '';
  const webui = (body && body._links && body._links.webui) || '';
  return { id: body.id, title: body.title, url: base + webui };
}

module.exports = { ConfluenceError, listSpaces, getSpaceByKey, cqlSearch, createPage };
