'use strict';
// Links shown to people must use the site's own address. Responses that come through
// Forge can carry API gateway URLs (https://api.atlassian.com/ex/jira/<cloudId>/...),
// which do not open for a person.
const api = require('@forge/api');
const { route } = api;

const GATEWAY_PREFIX = /^https:\/\/api\.atlassian\.com\/ex\/(?:jira|confluence)\/[^/]+/;
const isGatewayUrl = (url) => /^https:\/\/api\.atlassian\.com(\/|$)/.test(String(url || ''));

function siteOrigin(url) {
  const m = String(url || '').match(/^(https:\/\/[^/?#]+)/);
  return m && !isGatewayUrl(m[1]) ? m[1] : '';
}

/** Jira's own base URL from GET /rest/api/3/serverInfo; '' if it can't be read. */
async function serverBaseUrl() {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/serverInfo`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return '';
    const body = JSON.parse((await res.text()) || '{}');
    return siteOrigin(body.baseUrl);
  } catch (_) {
    return '';
  }
}

/**
 * The site URL (https://<site>.atlassian.net). Tries Jira's server info, then the URL of
 * the issue open in Rovo, then any hint URLs (such as issue.self). Never throws; '' if unknown.
 */
async function siteUrl({ context, hints = [] } = {}) {
  const fromServer = await serverBaseUrl();
  if (fromServer) return fromServer;
  const openIssue = context && context.jira && context.jira.url;
  for (const u of [openIssue, ...hints]) {
    const o = siteOrigin(u);
    if (o) return o;
  }
  console.warn('site URL unknown: links to Jira issues will be left out');
  return '';
}

/** A URL a person can open: gateway URLs are moved onto the site, or dropped ('') if the site is unknown. */
function publicUrl(url, site) {
  const u = String(url || '');
  if (!isGatewayUrl(u)) return u;
  return site && GATEWAY_PREFIX.test(u) ? u.replace(GATEWAY_PREFIX, site) : '';
}

module.exports = { siteUrl, publicUrl, isGatewayUrl };
