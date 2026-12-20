'use strict';
const Resolver = require('@forge/resolver').default;
const { getCloseout, putCloseout } = require('../lib/store');
const { missingSteps, stepStatus, isComplete, subsystemLabel } = require('../lib/closeout');
const { applyStep, auditComment, StepError } = require('../lib/steps');
const jira = require('../lib/jira');

const resolver = new Resolver();

function issueFromContext(context) {
  const issue = context && context.extension && context.extension.issue;
  if (!issue || !issue.id) throw new StepError('This panel must be opened on a Jira issue.');
  return issue;
}

function view(record) {
  return { record, missing: missingSteps(record), steps: stepStatus(record), complete: isComplete(record) };
}

function fail(e) {
  console.error('panel resolver error', e && e.status, e && e.message);
  if (e instanceof StepError) return { error: e.message };
  if (e && (e.status === 401 || e.status === 403)) return { error: 'You do not have permission to change this issue.' };
  return { error: `Something went wrong: ${(e && e.message) || 'unknown error'}. Your data was not lost; try again.` };
}

resolver.define('getCloseout', async ({ context }) => {
  try {
    const issue = issueFromContext(context);
    const record = await getCloseout(issue.id);
    return { started: !!record, ...view(record), accountId: context.accountId };
  } catch (e) {
    return fail(e);
  }
});

resolver.define('saveStep', async ({ payload, context }) => {
  try {
    const issue = issueFromContext(context);
    const accountId = context.accountId;
    if (!accountId) throw new StepError('Sign in to Jira to record closeout steps.');
    // Forge storage has no Jira permissions of its own. Check before writing, or anyone
    // who can view the issue could complete the closeout and open the closure gate.
    if (!(await jira.canEditIssue(issue.id))) throw new StepError('You do not have permission to change this issue.');
    const existing = await getCloseout(issue.id);
    const { record, summaryText, changed } = applyStep(existing, payload && payload.step, payload && payload.data, { accountId });
    if (!changed) return { ...view(record), started: true, unchanged: true, warnings: [] };
    await putCloseout(issue.id, record);

    const warnings = [];
    // Labels: anomaly + subsystem-<x>, replacing an old subsystem label.
    if (payload.step === 'detect') {
      const oldLabel = existing && existing.subsystem && existing.subsystem !== record.subsystem ? [subsystemLabel(existing.subsystem)] : [];
      try { await jira.updateLabels(issue.id, ['anomaly', subsystemLabel(record.subsystem)], oldLabel); }
      catch (e) { warnings.push(`Labels not updated (${e.message}).`); }
    }
    // Audit trail comment.
    try {
      const me = await jira.myself();
      await jira.addComment(issue.id, auditComment(payload.step, (me && me.displayName) || 'unknown user', summaryText));
    } catch (e) {
      warnings.push(`Saved, but the audit comment could not be posted (${e.message}).`);
    }
    return { ...view(record), started: true, warnings };
  } catch (e) {
    return fail(e);
  }
});

module.exports = { handler: resolver.getDefinitions() };
