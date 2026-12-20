/* DevSecOps: the pipeline showcase from the approved design (labelled as an
 * example), the module's lessons, and the tutor. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { useLoaderData } from 'react-router';
import LessonList from '@/src/components/LessonList';
import TutorPanel from '@/src/components/TutorPanel';
import { ExampleBadge, GlassCard, PageHeader } from '@/src/components/ui';
import type { devsecopsLoader } from '../../loaders/data';
import MissionList from '@/src/components/MissionList';

const STAGES = [
  { cls: 'pass', name: 'Commit', tool: 'a41f9c2', state: 'Passed' },
  { cls: 'pass', name: 'SAST', tool: 'semgrep', state: 'Passed · 0 high' },
  { cls: 'fail', name: 'Secrets', tool: 'gitleaks', state: 'Blocked · 1 key' },
  { cls: 'wait', name: 'SCA', tool: 'trivy fs', state: 'Waiting' },
  { cls: 'wait', name: 'Build', tool: 'docker', state: 'Waiting' },
  { cls: 'wait', name: 'DAST', tool: 'zap-baseline', state: 'Waiting' },
  { cls: 'wait', name: 'Deploy', tool: 'staging', state: 'Waiting' },
];

export default function DevSecOps() {
  const { tracks } = useLoaderData<typeof devsecopsLoader>();
  return (
    <div className="screen">
      <PageHeader
        eyebrow="Shift left · security in the pipeline"
        title="DevSecOps"
        lead="Security gates that run on every commit: static analysis, secret scanning, dependencies, containers and a dynamic scan."
      />

      <MissionList module="devsecops" />
      <div className="example-label">
        <ExampleBadge label="Example pipeline" />
        <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
          Pull request #482 on <code>payments-api</code>, a sample, to show what the gates catch.
        </Box>
      </div>
      <ol className="pipeline" aria-label="Example CI pipeline stages">
        {STAGES.map((s) => (
          <li key={s.name} className={s.cls}>
            <strong>{s.name}</strong>
            <span>{s.tool}</span>
            <em>{s.state}</em>
          </li>
        ))}
      </ol>
      <Alert severity="error">
        <strong>Merge blocked.</strong> gitleaks found a live API key in <code>config/settings.py</code> line 42. Remove it,
        rotate the key, and load it from the environment instead.
      </Alert>
      <div className="split">
        <div className="terminal" role="region" aria-label="Example secrets scan output">
          <div className="terminal-bar">
            <i />
            <i />
            <i />
            <span>gitleaks detect --source . -v</span>
          </div>
          <pre className="terminal-body is-short">
            <span className="t-dim">{'○ scanning 1,284 commits…\n'}</span>
            <span className="t-crit">
              {'Finding:     PAYSTACK_SECRET = "sk_live_****************3f9a"\nRuleID:      generic-api-key\nFile:        config/settings.py\nLine:        42\nCommit:      a41f9c2  (author: k.mensah)\n'}
            </span>
            <span className="t-ok">{'✓ 0 other leaks in history\n'}</span>
            <span className="t-ai">
              {'▸ AI: this is a live payment key. Rotating it matters\n  more than deleting the line: it is already in git\n  history. Then move it to the environment (python-decouple).'}
            </span>
          </pre>
        </div>
        <GlassCard title="Software bill of materials" titleId="dso-sbom">
          <dl className="kv">
            <dt>Packages</dt>
            <dd>214</dd>
            <dt>Direct dependencies</dt>
            <dd>31</dd>
            <dt>Known CVEs</dt>
            <dd>3 (1 high)</dd>
            <dt>Licences flagged</dt>
            <dd>0</dd>
            <dt>Image base</dt>
            <dd>python:3.12-slim</dd>
          </dl>
          <Box sx={{ mt: 3 }}>
            <span className="kpi-label">Policy as code</span>
            <pre className="code-block">{'gates:\n  secrets:   block\n  sast_high: block\n  cve_high:  warn   # until 2027-01-31'}</pre>
          </Box>
        </GlassCard>
      </div>
      <div className="split">
        <LessonList tracks={tracks} />
        <TutorPanel module="devsecops" />
      </div>
    </div>
  );
}
