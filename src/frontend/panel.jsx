import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, DatePicker, Heading, Inline, Label, Link, Lozenge, ProgressTracker, SectionMessage,
  Select, Spinner, Stack, Text, TextArea, Textfield, User,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const SUBSYSTEMS = ['EPS', 'ADCS', 'Comms', 'Thermal', 'Structures', 'Software', 'Propulsion'];
const SEVERITIES = [
  { label: '1 – Mission-ending', value: 1 },
  { label: '2 – Major', value: 2 },
  { label: '3 – Minor', value: 3 },
  { label: '4 – Cosmetic', value: 4 },
];
const METHODS = ['test', 'analysis', 'inspection', 'demonstration'];
const STEPS = [
  { id: 'detect', label: 'Detect' },
  { id: 'rootCause', label: 'Root cause' },
  { id: 'corrective', label: 'Corrective action' },
  { id: 'verification', label: 'Verification' },
];
const opt = (v) => ({ label: v, value: v });
const today = () => new Date().toISOString().slice(0, 10);

function formFromRecord(r) {
  const rec = r || {};
  return {
    subsystem: rec.subsystem || '',
    severity: rec.severity || null,
    observed: rec.detect?.observed || '',
    conditions: rec.detect?.conditions || '',
    rootCause: rec.rootCause?.text || '',
    evidenceLinks: (rec.rootCause?.evidenceLinks || []).join('\n'),
    corrective: rec.corrective?.text || '',
    method: rec.verification?.method || '',
    passCriteria: rec.verification?.passCriteria || '',
    evidenceLink: rec.verification?.evidenceLink || '',
    verifiedDate: rec.verification?.verifiedDate || today(),
  };
}

function payloadFor(step, f) {
  switch (step) {
    case 'detect': return { subsystem: f.subsystem, severity: f.severity, observed: f.observed, conditions: f.conditions };
    case 'rootCause': return { text: f.rootCause, evidenceLinks: f.evidenceLinks };
    case 'corrective': return { text: f.corrective };
    default: return { method: f.method, passCriteria: f.passCriteria, evidenceLink: f.evidenceLink, verifiedDate: f.verifiedDate };
  }
}

function firstOpenStep(steps) {
  const s = STEPS.find((x) => !steps?.[x.id]);
  return s ? s.id : 'verification';
}

const HISTORY_LABEL = { detect: 'Detect', rootCause: 'Root cause', corrective: 'Corrective action', verification: 'Verification' };
const formatWhen = (at) => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};
// Only plain https links become clickable (never javascript: or other schemes).
const isWebLink = (s) => /^https:\/\/\S+$/.test(String(s || ''));

function App() {
  const [state, setState] = useState(null); // resolver view
  const [form, setForm] = useState(formFromRecord(null));
  const [active, setActive] = useState('detect');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { appearance, text }
  const [loadError, setLoadError] = useState(null);

  const load = async () => {
    setLoadError(null);
    try {
      const res = await invoke('getCloseout');
      if (res?.error) { setLoadError(res.error); return; }
      setState(res);
      setForm(formFromRecord(res.record));
      setActive(firstOpenStep(res.steps));
    } catch (e) {
      setLoadError(`Could not load the closeout: ${e?.message || e}`);
    }
  };
  useEffect(() => { load(); }, []);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const setFromEvent = (k) => (e) => set(k)(e?.target?.value ?? '');

  const save = async () => {
    if (saving) return; // ignore a double click while a save is in flight
    setSaving(true);
    setMessage(null);
    try {
      const res = await invoke('saveStep', { step: active, data: payloadFor(active, form) });
      if (res?.error) { setMessage({ appearance: 'error', text: res.error }); return; }
      setState(res);
      setForm(formFromRecord(res.record));
      const label = STEPS.find((s) => s.id === active).label;
      const warn = (res.warnings || []).join(' ');
      setMessage(res.unchanged
        ? { appearance: 'information', text: `${label}: no changes to save.` }
        : { appearance: warn ? 'warning' : 'success', text: `${label} saved and added to the audit trail.${warn ? ' ' + warn : ''}` });
      setActive(firstOpenStep(res.steps));
    } catch (e) {
      setMessage({ appearance: 'error', text: `Save failed: ${e?.message || e}` });
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return (
      <SectionMessage appearance="error" title="Anomaly Closeout could not load">
        <Text>{loadError}</Text>
        <Button onClick={load}>Retry</Button>
      </SectionMessage>
    );
  }
  if (!state) return <Spinner label="Loading closeout" />;

  if (!state.started && !state._starting) {
    return (
      <Stack space="space.150">
        <Text>No closeout yet. Track this anomaly through Detect, Root cause, Corrective action and Verification. Jira can refuse to close it until verification evidence is attached.</Text>
        <Inline><Button appearance="primary" onClick={() => setState({ ...state, _starting: true })}>Start closeout</Button></Inline>
      </Stack>
    );
  }

  const steps = state.steps || {};
  const items = STEPS.map((s) => ({
    id: s.id,
    label: s.label,
    percentageComplete: steps[s.id] ? 100 : 0,
    status: s.id === active ? 'current' : steps[s.id] ? 'visited' : 'unvisited',
    onClick: () => setActive(s.id),
  }));

  return (
    <Stack space="space.200">
      {state.complete ? (
        <SectionMessage appearance="success" title="Ready to close">
          <Text>All four steps are recorded with verification evidence.</Text>
        </SectionMessage>
      ) : (
        <SectionMessage appearance="warning" title="Not ready to close">
          <Text>Missing: {(state.missing || []).join(', ')}</Text>
        </SectionMessage>
      )}

      <ProgressTracker items={items} label="Closeout steps" />
      <Inline space="space.100">
        {STEPS.map((s) => (
          <Button key={s.id} appearance={s.id === active ? 'primary' : 'subtle'} onClick={() => setActive(s.id)}>
            {`${steps[s.id] ? '✓ ' : ''}${s.label}`}
          </Button>
        ))}
      </Inline>

      {active === 'detect' && (
        <Stack space="space.100">
          <Heading size="small">Detect</Heading>
          <Label labelFor="subsystem">Subsystem</Label>
          <Select inputId="subsystem" options={SUBSYSTEMS.map(opt)} value={form.subsystem ? opt(form.subsystem) : null} onChange={(o) => set('subsystem')(o?.value || '')} />
          <Label labelFor="severity">Severity</Label>
          <Select inputId="severity" options={SEVERITIES} value={SEVERITIES.find((s) => s.value === form.severity) || null} onChange={(o) => set('severity')(o?.value || null)} />
          <Label labelFor="observed">What was observed</Label>
          <TextArea id="observed" value={form.observed} onChange={setFromEvent('observed')} placeholder="e.g. Bus voltage dropped to 6.1 V for 250 ms when UHF keyed up" />
          <Label labelFor="conditions">Test conditions</Label>
          <TextArea id="conditions" value={form.conditions} onChange={setFromEvent('conditions')} placeholder="e.g. Thermal vacuum, -10 °C, 1 W transmit" />
        </Stack>
      )}
      {active === 'rootCause' && (
        <Stack space="space.100">
          <Heading size="small">Root cause</Heading>
          <Text>Tip: ask the Anomaly Investigator agent in Rovo for a draft, then paste what you agree with.</Text>
          <Label labelFor="rootCause">Root cause</Label>
          <TextArea id="rootCause" value={form.rootCause} onChange={setFromEvent('rootCause')} />
          <Label labelFor="evidenceLinks">Evidence links (one per line, optional)</Label>
          <TextArea id="evidenceLinks" value={form.evidenceLinks} onChange={setFromEvent('evidenceLinks')} />
        </Stack>
      )}
      {active === 'corrective' && (
        <Stack space="space.100">
          <Heading size="small">Corrective action</Heading>
          <Label labelFor="corrective">Corrective action</Label>
          <TextArea id="corrective" value={form.corrective} onChange={setFromEvent('corrective')} />
        </Stack>
      )}
      {active === 'verification' && (
        <Stack space="space.100">
          <Heading size="small">Verification</Heading>
          <Label labelFor="method">Method</Label>
          <Select inputId="method" options={METHODS.map(opt)} value={form.method ? opt(form.method) : null} onChange={(o) => set('method')(o?.value || '')} />
          <Label labelFor="passCriteria">Pass criteria</Label>
          <TextArea id="passCriteria" value={form.passCriteria} onChange={setFromEvent('passCriteria')} placeholder="e.g. Bus stays above 6.8 V during 1 W transmit at -10 °C" />
          <Label labelFor="evidenceLink">Verification evidence (Confluence page URL or attachment name)</Label>
          <Textfield id="evidenceLink" value={form.evidenceLink} onChange={setFromEvent('evidenceLink')} />
          <Label labelFor="verifiedDate">Verified date</Label>
          <DatePicker id="verifiedDate" value={form.verifiedDate} onChange={set('verifiedDate')} />
          <Text>Saving records you as the verifier.</Text>
          {state.record?.verification?.verifiedBy && (
            <Inline space="space.050" alignBlock="center" shouldWrap>
              <Text>Last verified by</Text>
              <User accountId={state.record.verification.verifiedBy} />
              <Text>{`on ${state.record.verification.verifiedDate}`}</Text>
            </Inline>
          )}
          {isWebLink(state.record?.verification?.evidenceLink) && (
            <Text><Link href={state.record.verification.evidenceLink} openNewTab>Open the recorded verification evidence</Link></Text>
          )}
        </Stack>
      )}

      {message && (
        <SectionMessage appearance={message.appearance}>
          <Text>{message.text}</Text>
        </SectionMessage>
      )}
      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" onClick={save} isDisabled={saving}>{saving ? 'Saving…' : `Save ${STEPS.find((s) => s.id === active).label}`}</Button>
        {saving && <Spinner size="small" />}
      </Inline>

      {(state.record?.history || []).length > 0 && (
        <Stack space="space.050">
          <Heading size="xsmall">History</Heading>
          {state.record.history.slice(-6).reverse().map((h, i) => (
            <Inline key={i} space="space.100" alignBlock="center" shouldWrap>
              <Lozenge>{HISTORY_LABEL[h.step] || h.step}</Lozenge>
              {h.by ? <User accountId={h.by} /> : <Text>Unknown user</Text>}
              <Text>{formatWhen(h.at)}</Text>
            </Inline>
          ))}
        </Stack>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
