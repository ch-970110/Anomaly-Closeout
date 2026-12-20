'use strict';
const { kvs } = require('@forge/kvs');
const { emptyRecord } = require('./closeout');

const closeoutKey = (issueId) => `closeout:${issueId}`;

async function getCloseout(issueId) {
  const rec = await kvs.get(closeoutKey(issueId));
  return rec || null;
}

function putCloseout(issueId, record) {
  return kvs.set(closeoutKey(issueId), record);
}

function getSetting(name) { return kvs.get(`settings:${name}`); }
function putSetting(name, value) { return kvs.set(`settings:${name}`, value); }

module.exports = { closeoutKey, getCloseout, putCloseout, getSetting, putSetting, emptyRecord };
