'use strict';
const api = require('@forge/api');
const { route } = api;
const { textToAdf } = require('./adf');

/** Pick the identity: 'user' (respects the caller's permissions) or 'app'. */
function client(as = 'user') {
  return as === 'app' ? api.asApp() : api.asUser();
}

class JiraError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(as, r, init) {
  const res = await client(as).requestJira(r, {
    ...init,
    headers: { Accept: 'application/json', ...(init && init.body ? { 'Content-Type': 'application/json' } : {}), ...((init && init.headers) || {}) },
  });
  if (res.status === 204) return null;
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch (_) { body = text; }
  if (!res.ok) {
    const msg = (body && (body.errorMessages || []).concat(Object.values(body.errors || {})).join('; ')) || `HTTP ${res.status}`;
    throw new JiraError(res.status, msg);
  }
  return body;
}

function getIssue(issueIdOrKey, fields = 'summary,description,status,labels,project,issuetype', as = 'user') {
  return call(as, route`/rest/api/3/issue/${issueIdOrKey}?fields=${fields}`);
}

/** Enhanced JQL search (the old /search endpoint is deprecated). */
async function searchJql(jql, { fields = ['summary', 'labels', 'status'], maxResults = 10, as = 'user' } = {}) {
  const body = await call(as, route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({ jql, fields, maxResults }),
  });
  return (body && body.issues) || [];
}

function addComment(issueIdOrKey, text, as = 'user') {
  return call(as, route`/rest/api/3/issue/${issueIdOrKey}/comment`, {
    method: 'POST',
    body: JSON.stringify({ body: textToAdf(text) }),
  });
}

function updateLabels(issueIdOrKey, add = [], remove = [], as = 'user') {
  const ops = [...remove.map((l) => ({ remove: l })), ...add.map((l) => ({ add: l }))];
  if (!ops.length) return Promise.resolve(null);
  return call(as, route`/rest/api/3/issue/${issueIdOrKey}`, {
    method: 'PUT',
    body: JSON.stringify({ update: { labels: ops } }),
  });
}

function myself(as = 'user') {
  return call(as, route`/rest/api/3/myself`);
}

/** May the caller edit this issue? (GET mypermissions, evaluated for the issue.) */
async function canEditIssue(issueId, as = 'user') {
  const body = await call(as, route`/rest/api/3/mypermissions?issueId=${issueId}&permissions=EDIT_ISSUES`);
  const p = body && body.permissions && body.permissions.EDIT_ISSUES;
  return !!(p && p.havePermission === true);
}

async function listProjects(as = 'user') {
  const body = await call(as, route`/rest/api/3/project/search?maxResults=50&orderBy=name`);
  return ((body && body.values) || []).map((p) => ({ id: p.id, key: p.key, name: p.name }));
}

/** First standard (non-subtask, level 0) issue type of a project. */
async function standardIssueType(projectKey, as = 'user') {
  const p = await call(as, route`/rest/api/3/project/${projectKey}`);
  const types = (p && p.issueTypes) || [];
  const std = types.filter((t) => !t.subtask);
  const pick = std.find((t) => t.hierarchyLevel === 0) || std[0];
  if (!pick) throw new JiraError(400, `Project ${projectKey} has no standard issue type`);
  return { projectId: p.id, issueTypeId: pick.id, issueTypeName: pick.name };
}

function createIssue(fields, as = 'user') {
  return call(as, route`/rest/api/3/issue`, { method: 'POST', body: JSON.stringify({ fields }) });
}

/** Move an issue to any status in the Done category, if a transition exists. */
async function transitionToDone(issueIdOrKey, as = 'user') {
  const body = await call(as, route`/rest/api/3/issue/${issueIdOrKey}/transitions`);
  const t = ((body && body.transitions) || []).find((x) => x.to && x.to.statusCategory && x.to.statusCategory.key === 'done');
  if (!t) return { moved: false, reason: 'no transition to a Done-category status' };
  await call(as, route`/rest/api/3/issue/${issueIdOrKey}/transitions`, {
    method: 'POST',
    body: JSON.stringify({ transition: { id: t.id } }),
  });
  return { moved: true, to: t.to.name };
}

module.exports = { JiraError, getIssue, searchJql, addComment, updateLabels, myself, canEditIssue, listProjects, standardIssueType, createIssue, transitionToDone };
