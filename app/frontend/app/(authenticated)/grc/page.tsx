/* GRC: the real practice scenarios, plus the static compliance rings, risk
 * heat map and register from the approved design, labelled as examples. */
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { CSSProperties } from 'react';
import { useLoaderData } from 'react-router';
import LessonList from '@/src/components/LessonList';
import ScenarioList from '@/src/components/ScenarioList';
import TutorPanel from '@/src/components/TutorPanel';
import { Badge, ExampleBadge, GlassCard, PageHeader } from '@/src/components/ui';
import type { grcLoader } from '../../loaders/data';
import MissionList from '@/src/components/MissionList';

const RINGS = [
  { pct: 81, tone: '', title: 'Data Protection Act, 2012', sub: 'Act 843 · 26 of 32 controls' },
  { pct: 58, tone: 'is-amber', title: 'Cybersecurity Act, 2020', sub: 'Act 1038 · CII obligations' },
  { pct: 72, tone: '', title: 'ISO/IEC 27001:2022', sub: 'Annex A · 67 of 93 controls' },
  { pct: 44, tone: 'is-red', title: 'NIST CSF 2.0', sub: 'Respond & Recover lag' },
];

/* rows: likelihood 5 (top) to 1; columns: impact 1 to 5 */
const HEAT = [
  [3, 4, 4, 5, 5],
  [2, 3, 4, 4, 5],
  [2, 2, 3, 4, 4],
  [1, 2, 2, 3, 3],
  [1, 1, 2, 2, 3],
];
const COUNTS = [
  [0, 1, 0, 1, 0],
  [1, 2, 2, 0, 0],
  [2, 0, 1, 0, 0],
  [3, 1, 0, 1, 0],
  [2, 1, 0, 0, 0],
];

const REGISTER = [
  { risk: 'Customer data exposed through injectable API', owner: 'Head of Engineering', tint: 'critical' as const, score: '20 · Severe', treat: 'Mitigate · parameterised queries', due: '2027-01-10' },
  { risk: 'Ransomware on unpatched workstations', owner: 'IT Operations', tint: 'high' as const, score: '16 · High', treat: 'Mitigate · patch SLA 14 days', due: '2027-01-31' },
  { risk: 'Breach not reported to the regulator in time', owner: 'DPO', tint: 'medium' as const, score: '9 · Medium', treat: 'Mitigate · notification runbook', due: '2027-02-15' },
  { risk: 'Third-party payroll provider compromise', owner: 'Procurement', tint: 'low' as const, score: '6 · Low', treat: 'Transfer · contract clauses', due: '2027-03-01' },
];

export default function Grc() {
  const { scenarios, tracks } = useLoaderData<typeof grcLoader>();
  return (
    <div className="screen">
      <PageHeader
        eyebrow="Governance · risk · compliance"
        title="GRC & compliance"
        lead="Map findings to controls, score risks, and write the audit trail. Practise with Ghana's Act 1038 and Act 843 alongside ISO 27001."
      />

      <MissionList module="grc" />
      <ScenarioList title="GRC practice scenarios" scenarios={scenarios} empty="Your instructor has not published any GRC scenarios yet." />

      <Box component="section" aria-labelledby="grc-example" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div className="example-label">
          <h2 id="grc-example" className="visually-hidden">
            Example compliance view
          </h2>
          <ExampleBadge label="Example compliance view" />
          <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
            Sample organisation, to show what a GRC dashboard tracks.
          </Box>
        </div>
        <div className="ring-row">
          {RINGS.map((r) => (
            <Card key={r.title} sx={{ flexDirection: 'row', alignItems: 'center', gap: 2, p: 3 }}>
              <div className={`ring ${r.tone}`} style={{ '--pct': r.pct } as CSSProperties} role="img" aria-label={`${r.pct}% compliant`}>
                <span aria-hidden="true">{r.pct}%</span>
              </div>
              <div className="ring-text">
                <strong>{r.title}</strong>
                <small>{r.sub}</small>
              </div>
            </Card>
          ))}
        </div>
        <div className="split">
          <GlassCard title="Risk heat map" titleId="grc-heat">
            <div className="heat-wrap">
              <span className="heat-axis-y">Likelihood →</span>
              <div className="heat" role="img" aria-label="Risk heat map: 1 severe risk, 3 high, 4 medium, 6 low">
                {HEAT.flatMap((row, y) => row.map((level, x) => <div key={`${y}-${x}`} className={`h${level}`}>{COUNTS[y][x]}</div>))}
              </div>
              <span className="heat-axis-x">Impact →</span>
            </div>
          </GlassCard>
          <GlassCard title="Risk register" titleId="grc-register" flush>
            <Box sx={{ overflowX: 'auto' }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Risk</TableCell>
                    <TableCell>Owner</TableCell>
                    <TableCell>Score</TableCell>
                    <TableCell>Treatment</TableCell>
                    <TableCell>Due</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {REGISTER.map((r) => (
                    <TableRow key={r.risk}>
                      <TableCell>
                        <strong>{r.risk}</strong>
                      </TableCell>
                      <TableCell>{r.owner}</TableCell>
                      <TableCell>
                        <Badge tint={r.tint} label={r.score} />
                      </TableCell>
                      <TableCell>{r.treat}</TableCell>
                      <TableCell className="mono">{r.due}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </GlassCard>
        </div>
      </Box>

      <div className="split">
        <LessonList tracks={tracks} />
        <TutorPanel module="grc" />
      </div>
    </div>
  );
}
