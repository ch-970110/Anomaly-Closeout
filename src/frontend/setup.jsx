import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Heading, Inline, Label, List, ListItem, ProgressBar, SectionMessage, Select, Spinner, Stack, Text, useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

function summarize(s) {
  if (!s) return null;
  const i = s.issues || {};
  const r = s.reports || {};
  const parts = [`Issues: ${i.created || 0} created, ${i.existing || 0} already there`];
  parts.push(r.skipped ? 'Test reports: skipped (no space chosen)' : `Test reports: ${r.created || 0} created, ${r.existing || 0} already there`);
  return parts.join(' · ');
}

function App() {
  const context = useProductContext();
  const [projects, setProjects] = useState(null);
  const [spaces, setSpaces] = useState([]);
  const [spaceWarning, setSpaceWarning] = useState(null);
  const [project, setProject] = useState(null);
  const [space, setSpace] = useState(null);
  const [status, setStatus] = useState(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [log, setLog] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      const [p, s] = await Promise.all([invoke('listProjects'), invoke('listSpaces')]);
      if (p?.error) setError(p.error);
      setProjects(p?.projects || []);
      setSpaces(s?.spaces || []);
      if (s?.warning) setSpaceWarning(s.warning);
      const ctxKey = context?.extension?.project?.key;
      const pre = (p?.projects || []).find((x) => x.key === ctxKey);
      if (pre) setProject({ label: `${pre.name} (${pre.key})`, value: pre.key });
      const cur = (s?.spaces || []).find((x) => x.key === s?.current);
      if (cur) setSpace({ label: `${cur.name} (${cur.key})`, value: cur.key });
    })().catch((e) => setError(String(e?.message || e)));
  }, [context?.extension?.project?.key]);

  useEffect(() => {
    if (!project) return;
    invoke('sampleStatus', { projectKey: project.value }).then((r) => setStatus(r?.status || null)).catch(() => {});
  }, [project?.value]);

  const run = async () => {
    setRunning(true); setError(null); setLog([]); setProgress(0.02);
    const add = (t) => setLog((l) => l.concat(t));
    try {
      const r = await invoke('loadSampleData', { projectKey: project.value, spaceKey: space?.value || null, phase: 'reports' });
      if (r?.error) throw new Error(r.error);
      const rr = r.result;
      add(rr.skipped ? rr.skipped : `Test reports: ${rr.created} created, ${rr.existing} already existed.`);
      (rr.failed || []).forEach((f) => add(`Report failed: ${f}`));
      let offset = 0;
      let last = null;
      while (offset != null) {
        const b = await invoke('loadSampleData', { projectKey: project.value, phase: 'issues', offset });
        if (b?.error) throw new Error(b.error);
        last = b;
        offset = b.nextOffset;
        setProgress(offset == null ? 1 : offset / b.total);
        (b.batch.failed || []).forEach((f) => add(`Failed: ${f}`));
        (b.batch.notClosed || []).forEach((f) => add(`Created but not moved to Done: ${f}`));
      }
      const t = last.totals;
      add(`Anomalies: ${t.created} created, ${t.existing} already existed, ${t.failed.length} failed.`);
      setStatus(last.status);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setRunning(false);
    }
  };

  if (!projects) return <Spinner label="Loading projects" />;

  return (
    <Stack space="space.200">
      <Heading size="medium">Anomaly Closeout setup</Heading>
      <Text>Every anomaly goes through Detect → Root cause → Corrective action → Verification. The Anomaly Investigator agent in Rovo searches past anomalies and Confluence test reports to draft a root cause. An optional workflow validator stops the ticket from closing without verification evidence.</Text>

      <Heading size="small">Load sample CubeSat data</Heading>
      <Text>Creates 15 closed past anomalies and 1 open anomaly for the fictional "Demo CubeSat Team" (satellite DCS-1), plus 4 test report pages in Confluence. Safe to run twice: existing sample items are skipped.</Text>

      <Label labelFor="project">Jira project</Label>
      <Select inputId="project" options={projects.map((p) => ({ label: `${p.name} (${p.key})`, value: p.key }))} value={project} onChange={setProject} />
      <Label labelFor="space">Confluence space for test reports (optional)</Label>
      <Select inputId="space" isClearable options={spaces.map((s) => ({ label: `${s.name} (${s.key})`, value: s.key }))} value={space} onChange={setSpace} placeholder={spaces.length ? 'Choose a space' : 'No spaces found'} />
      {spaceWarning && <SectionMessage appearance="warning"><Text>{spaceWarning}</Text></SectionMessage>}

      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" onClick={run} isDisabled={!project || running}>{running ? 'Loading…' : 'Load sample CubeSat data'}</Button>
        {running && <Spinner size="small" />}
      </Inline>
      {(running || progress > 0) && <ProgressBar value={progress} ariaLabel="Loading sample data" />}

      {error && <SectionMessage appearance="error" title="Loading stopped"><Text>{error}</Text><Text>Fix the problem and press the button again; items already created are skipped.</Text></SectionMessage>}
      {log.length > 0 && <List type="unordered">{log.map((l, i) => <ListItem key={i}>{l}</ListItem>)}</List>}
      {status && !running && (
        <SectionMessage appearance="success" title="Sample data status for this project">
          <Text>{summarize(status)}</Text>
          <Text>Next: open the anomaly "EPS bus voltage drops to 6.1 V when UHF transmitter keys up" and ask the Anomaly Investigator in Rovo to investigate it.</Text>
        </SectionMessage>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
