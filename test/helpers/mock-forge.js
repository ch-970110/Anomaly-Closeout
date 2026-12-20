'use strict';
// Replaces @forge/api and @forge/kvs with in-memory fakes. Require this before src modules.
const Module = require('module');

const store = new Map();
const routes = [];
const calls = [];

function route(strings, ...vals) {
  return strings.reduce((acc, s, i) => acc + s + (i < vals.length ? encodeURIComponent(vals[i]) : ''), '');
}
function respond(path, init) {
  const method = (init && init.method) || 'GET';
  const body = init && init.body ? JSON.parse(init.body) : undefined;
  calls.push({ method, path, body });
  const r = routes.find((x) => x.method === method && (x.path instanceof RegExp ? x.path.test(path) : path.startsWith(x.path)));
  const out = r ? r.handler(body, path) : { status: 404, body: { errorMessages: ['not mocked: ' + method + ' ' + path] } };
  const status = out.status || 200;
  return { status, ok: status < 300, text: async () => (out.body === undefined ? '' : JSON.stringify(out.body)) };
}
const requester = { requestJira: async (p, i) => respond(p, i), requestConfluence: async (p, i) => respond(p, i) };
const fakeApi = { route, asUser: () => requester, asApp: () => requester };
const fakeKvs = {
  kvs: {
    get: async (k) => (store.has(k) ? JSON.parse(JSON.stringify(store.get(k))) : undefined),
    set: async (k, v) => { store.set(k, JSON.parse(JSON.stringify(v))); },
    delete: async (k) => { store.delete(k); },
  },
};
const origLoad = Module._load;
Module._load = function (req, ...rest) {
  if (req === '@forge/api') return fakeApi;
  if (req === '@forge/kvs') return fakeKvs;
  return origLoad.call(this, req, ...rest);
};

function reset() { store.clear(); routes.length = 0; calls.length = 0; }
function on(method, path, handler) { routes.push({ method, path, handler }); }

module.exports = { store, on, reset, calls };
