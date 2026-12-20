/* SOC: the real practice scenarios, plus the static "example operations view"
 * from the approved design. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { useEffect, useState } from 'react';
import { useLoaderData } from 'react-router';
import LessonList from '@/src/components/LessonList';
import ScenarioList from '@/src/components/ScenarioList';
import TutorPanel from '@/src/components/TutorPanel';
import { Badge, ExampleBadge, GlassCard, GoldButton, PageHeader, SeverityBadge } from '@/src/components/ui';
import type { socLoader } from '../../loaders/data';
import MissionList from '@/src/components/MissionList';

const SAMPLE_ALERTS = [
  {
    time: '10:44:09',
    severity: 'critical',
    title: 'Brute force then successful login',
    source: '10.66.0.31',
    attack: 'T1110',
    score: 91,
    verdict: 'Likely true positive',
    why: '212 failed SSH logins from 10.66.0.31 in 3 minutes, then one success as admin. The pattern matches password spraying.',
    mitre: 'T1110 · Brute Force',
  },
  {
    time: '10:41:52',
    severity: 'high',
    title: 'PowerShell with encoded command',
    source: 'WS-ACCRA-07',
    attack: 'T1059.001',
    score: 84,
    verdict: 'Likely true positive',
    why: 'powershell.exe launched by msedge.exe with -EncodedCommand. Browsers rarely start PowerShell; decode the command first.',
    mitre: 'T1059.001 · PowerShell',
  },
  {
    time: '10:39:15',
    severity: 'medium',
    title: 'DNS query to newly registered domain',
    source: 'WS-KUMASI-02',
    attack: 'T1071.004',
    score: 57,
    verdict: 'Needs investigation',
    why: 'The domain is four days old and resembles an invoicing portal. Check the proxy logs for a download that followed.',
    mitre: 'T1071.004 · DNS',
  },
  {
    time: '10:35:40',
    severity: 'low',
    title: 'USB storage device mounted',
    source: 'WS-TAMALE-11',
    attack: 'T1052',
    score: 22,
    verdict: 'Likely benign',
    why: 'A registered company USB key on a finance workstation, during working hours. Note it and move on.',
    mitre: 'T1052 · Exfiltration over physical medium',
  },
];

function Spark() {
  const [bars, setBars] = useState(() => Array.from({ length: 24 }, (_, i) => 30 + ((i * 37) % 60)));
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = window.setInterval(() => setBars((b) => [...b.slice(1), 20 + Math.round(Math.random() * 80)]), 1500);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="spark" aria-hidden="true">
      {bars.map((h, i) => (
        <span key={i} className={h > 85 ? 'hot' : undefined} style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

function ExampleOpsView() {
  const [selected, setSelected] = useState(0);
  const [played, setPlayed] = useState<string | null>(null);
  const alert = SAMPLE_ALERTS[selected];
  return (
    <Box component="section" aria-labelledby="soc-example" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div className="example-label">
        <h2 id="soc-example" className="visually-hidden">
          Example operations view
        </h2>
        <ExampleBadge label="Example operations view" />
        <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
          Sample data showing what a live SOC console looks like. The practice scenarios below are real.
        </Box>
        <span className="live" style={{ marginLeft: 'auto' }}>
          Demo feed
        </span>
      </div>
      <div className="kpi-row">
        <Card sx={{ p: '18px', gap: 0.5 }}>
          <span className="kpi-label">Open alerts</span>
          <span className="kpi-value">14</span>
          <span className="kpi-delta up">+3 in the last hour</span>
        </Card>
        <Card sx={{ p: '18px', gap: 0.5 }}>
          <span className="kpi-label">Events / second</span>
          <span className="kpi-value">1,284</span>
          <Spark />
        </Card>
        <Card sx={{ p: '18px', gap: 0.5 }}>
          <span className="kpi-label">Mean time to detect</span>
          <span className="kpi-value">4m 12s</span>
          <span className="kpi-delta good">−38s this week</span>
        </Card>
        <Card sx={{ p: '18px', gap: 0.5 }}>
          <span className="kpi-label">Mean time to respond</span>
          <span className="kpi-value">22m</span>
          <span className="kpi-delta good">−6m this week</span>
        </Card>
      </div>
      <div className="ops">
        <GlassCard title="Alert queue" titleId="soc-queue" actions={<Badge tint="slate" label="Newest first" />} flush>
          <Box sx={{ overflowX: 'auto' }}>
            <Table className="alert-queue" aria-label="Sample alert queue">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>Severity</TableCell>
                  <TableCell>Alert</TableCell>
                  <TableCell>Source</TableCell>
                  <TableCell>ATT&amp;CK</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {SAMPLE_ALERTS.map((a, i) => (
                  <TableRow
                    key={a.time}
                    className={i === selected ? 'selected' : undefined}
                    onClick={() => {
                      setSelected(i);
                      setPlayed(null);
                    }}
                    hover
                  >
                    <TableCell className="mono">{a.time}</TableCell>
                    <TableCell>
                      <SeverityBadge severity={a.severity} />
                    </TableCell>
                    <TableCell>
                      <Box
                        component="button"
                        type="button"
                        aria-pressed={i === selected}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(i);
                          setPlayed(null);
                        }}
                        sx={{ all: 'unset', cursor: 'pointer', fontWeight: 700, color: 'text.primary', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.light' } }}
                      >
                        {a.title}
                      </Box>
                    </TableCell>
                    <TableCell className="mono">{a.source}</TableCell>
                    <TableCell className="mono">{a.attack}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        </GlassCard>
        <GlassCard title="AI triage" titleId="soc-triage">
          <div className="triage" aria-live="polite">
            <h3>{alert.title}</h3>
            <div className="verdict">
              <span className="verdict-score">{alert.score}%</span>
              <span>{alert.verdict}</span>
            </div>
            <p>{alert.why}</p>
            <div>
              <Badge tint="indigo" label={alert.mitre} />
            </div>
            <span className="kpi-label">Playbook</span>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button size="small" color="error" onClick={() => setPlayed('Host isolated (demo)')}>
                Isolate host
              </Button>
              <GoldButton size="small" onClick={() => setPlayed('IP blocked at the firewall (demo)')}>
                Block IP
              </GoldButton>
              <Button size="small" variant="outlined" onClick={() => setPlayed('Escalated to tier 2 (demo)')}>
                Escalate
              </Button>
            </Box>
            {played && <Badge tint="mint" label={played} />}
          </div>
        </GlassCard>
      </div>
    </Box>
  );
}

export default function Soc() {
  const { scenarios, tracks } = useLoaderData<typeof socLoader>();
  return (
    <div className="screen">
      <PageHeader
        eyebrow="Defensive · security operations centre"
        title="SOC monitoring"
        lead="Triage alerts the way an analyst does: read the log, judge true or false positive, map it to ATT&CK, choose the response."
      />

      <MissionList module="soc" />
      <ScenarioList title="SOC practice scenarios" scenarios={scenarios} empty="Your instructor has not published any SOC scenarios yet." />
      <ExampleOpsView />
      <div className="split">
        <LessonList tracks={tracks} />
        <TutorPanel module="soc" />
      </div>
    </div>
  );
}
