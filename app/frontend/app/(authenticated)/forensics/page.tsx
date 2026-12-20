/* Digital forensics: the evidence-lab showcase from the approved design
 * (labelled as an example), the module's lessons, and the tutor. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useState } from 'react';
import { useLoaderData } from 'react-router';
import LessonList from '@/src/components/LessonList';
import TutorPanel from '@/src/components/TutorPanel';
import { Badge, ExampleBadge, GlassCard, PageHeader } from '@/src/components/ui';
import type { forensicsLoader } from '../../loaders/data';
import MissionList from '@/src/components/MissionList';

const IOCS = [
  { kind: 'Domain', tint: 'red' as const, value: 'invoice-gh-secure[.]top' },
  { kind: 'IP', tint: 'red' as const, value: '185.220.101[.]47' },
  { kind: 'File', tint: 'amber' as const, value: 'updater.exe · 5e1f…a90c' },
  { kind: 'Registry', tint: 'amber' as const, value: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run\\Updater' },
];

function CopyButton({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      size="small"
      variant="outlined"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          window.setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: nothing to do */
        }
      }}
      aria-label={`Copy ${value}`}
    >
      {done ? 'Copied' : 'Copy'}
    </Button>
  );
}

export default function Forensics() {
  const { tracks } = useLoaderData<typeof forensicsLoader>();
  return (
    <div className="screen">
      <PageHeader
        eyebrow="Evidence lab · hash first, then analyse"
        title="Digital forensics"
        lead="Acquire, hash, analyse, report. Every step is logged against the chain of custody so it would stand up in court."
      />

      <MissionList module="forensics" />
      <div className="example-label">
        <ExampleBadge label="Example case DH-2026-014" />
        <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
          A sample phishing-to-C2 investigation, to show the workflow the lessons teach.
        </Box>
      </div>
      <div className="split">
        <GlassCard title="Chain of custody" titleId="fx-custody">
          <ul className="custody">
            <li>
              <strong>Memory image · WS-ACCRA-07</strong>
              <Badge tint="mint" label="Sealed" />
              <span className="hash">SHA-256 4f2a9c1e7b0d3a58e6c2f19b7d4e0a3c5b8f1d2e6a9c0b7e4d3f2a1c9b8e7d6f</span>
            </li>
            <li>
              <strong>Disk image · WS-ACCRA-07 (E01)</strong>
              <Badge tint="mint" label="Sealed" />
              <span className="hash">SHA-256 9b1c3e5a7d2f4b6c8e0a1d3f5b7c9e2a4d6f8b0c1e3a5d7f9b2c4e6a8d0f1b3c</span>
            </li>
            <li>
              <strong>Mailbox export · finance@</strong>
              <Badge tint="amber" label="Analysing" />
              <span className="hash">SHA-256 c7e9a1b3d5f7092e4c6a8b0d2f4e6a8c0b2d4f6e8a0c2e4b6d8f0a2c4e6b8d0f</span>
            </li>
          </ul>
        </GlassCard>
        <GlassCard title="Reconstructed timeline" titleId="fx-timeline">
          <ol className="timeline">
            <li>
              <time>02:14:07</time>
              <strong>Phishing email opened</strong>
              <span>"Invoice_Dec.html" from a look-alike domain</span>
            </li>
            <li className="bad">
              <time>02:14:51</time>
              <strong>Encoded PowerShell launched</strong>
              <span>Parent: msedge.exe · T1059.001</span>
            </li>
            <li className="bad">
              <time>02:15:30</time>
              <strong>Persistence via Run key</strong>
              <span>HKCU\…\Run\Updater · T1547.001</span>
            </li>
            <li className="bad">
              <time>02:17:02</time>
              <strong>C2 beacon every 60 s</strong>
              <span>HTTPS to 185.220.x.x · T1071.001</span>
            </li>
            <li>
              <time>09:03:44</time>
              <strong>Host isolated by SOC</strong>
              <span>Playbook "Isolate host"</span>
            </li>
          </ol>
        </GlassCard>
      </div>
      <div className="split">
        <div className="terminal" role="region" aria-label="Example memory analysis output">
          <div className="terminal-bar">
            <i />
            <i />
            <i />
            <span>volatility3 · windows.pslist</span>
          </div>
          <pre className="terminal-body is-short">
            <span className="t-prompt">$</span>
            {' vol -f WS-ACCRA-07.mem windows.pslist\n'}
            <span className="t-dim">{'PID   PPID  ImageFileName    CreateTime\n'}</span>
            {'4     0     System           2026-12-18 07:58:02\n'}
            {'2248  1180  msedge.exe       2026-12-18 02:13:55\n'}
            <span className="t-crit">{'3912  2248  powershell.exe   2026-12-18 02:14:51   ← encoded command\n'}</span>
            <span className="t-crit">{'4120  3912  updater.exe      2026-12-18 02:15:29   ← unsigned, %APPDATA%\n'}</span>
            <span className="t-ai">
              {'▸ AI: powershell.exe spawned by a browser is unusual.\n  updater.exe is unsigned and runs from %APPDATA%. Dump it\n  with windows.dumpfiles and hash it before anything else.'}
            </span>
          </pre>
        </div>
        <GlassCard title="Indicators of compromise" titleId="fx-ioc">
          <ul className="ioc">
            {IOCS.map((i) => (
              <li key={i.value}>
                <Badge tint={i.tint} label={i.kind} />
                <code title={i.value}>{i.value}</code>
                <CopyButton value={i.value} />
              </li>
            ))}
          </ul>
        </GlassCard>
      </div>
      <div className="split">
        <LessonList tracks={tracks} />
        <TutorPanel module="forensics" />
      </div>
    </div>
  );
}
