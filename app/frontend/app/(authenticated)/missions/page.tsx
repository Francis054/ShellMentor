/* One hands-on mission: the brief, the learner's lab (start / stop / time
 * left), a real terminal on the workbench, the objectives (answers checked by
 * the server) and the AI coach that reads the terminal. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import TextField from '@mui/material/TextField';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLoaderData } from 'react-router';
import { api, ApiError, messageOf } from '@/src/api/client';
import type { LabInstance, MissionCard, MissionDetail, MissionObjective } from '@/src/api/types';
import AiCoach from '@/src/components/AiCoach';
import { CheckIcon, PlayIcon, StopIcon, TerminalIcon } from '@/src/components/icons';
import LabTerminal, { type TerminalHandle } from '@/src/components/LabTerminal';
import Markdown from '@/src/components/Markdown';
import { Badge, GlassCard, PageHeader } from '@/src/components/ui';
import { minutesLeft, MODULE_LABELS } from '@/src/lib/format';
import { useStuckDetector } from '@/src/lib/stuck';
import type { missionLoader } from '../../loaders/data';

function Objective({
  slug,
  o,
  onSolved,
  onWrong,
}: {
  slug: string;
  o: MissionObjective;
  onSolved: (m: MissionCard) => void;
  onWrong: (key: string, prompt: string) => void;
}) {
  const [answer, setAnswer] = useState('');
  const [state, setState] = useState<{ busy: boolean; wrong?: boolean; error?: string }>({ busy: false });
  const [showHint, setShowHint] = useState(false);

  const check = async () => {
    setState({ busy: true });
    try {
      const r = await api.post<{ correct: boolean; mission: MissionCard }>(`/api/labs/missions/${slug}/check/`, { key: o.key, answer });
      setState({ busy: false, wrong: !r.correct });
      if (r.correct) onSolved(r.mission);
      else onWrong(o.key, o.prompt);
    } catch (err) {
      setState({ busy: false, error: messageOf(err) });
    }
  };

  return (
    <Box
      component="li"
      sx={(theme) => ({
        listStyle: 'none',
        border: `1px solid ${o.solved ? theme.palette.success.main : theme.palette.crystalline['color-border-subtle']}`,
        borderRadius: '6px',
        p: 1.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      })}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, alignItems: 'flex-start' }}>
        <Box sx={{ fontWeight: 600 }}>{o.prompt}</Box>
        <Badge tint={o.solved ? 'mint' : 'slate'} label={o.solved ? `✓ ${o.points} pts` : `${o.points} pts`} />
      </Box>
      {!o.solved && (
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
          sx={{ display: 'flex', gap: 1 }}
        >
          <TextField
            size="small"
            fullWidth
            label="Your answer"
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              setState({ busy: false });
            }}
            error={state.wrong}
            helperText={state.wrong ? 'Not quite — check your terminal output and try again.' : state.error}
            slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', className: 'mono' } }}
          />
          <Button type="submit" variant="outlined" disabled={state.busy || !answer.trim()}>
            {state.busy ? <CircularProgress size={14} color="inherit" /> : <CheckIcon />} Check
          </Button>
        </Box>
      )}
      {!o.solved && o.hint && (
        <Box sx={{ fontSize: 13 }}>
          {showHint ? (
            <Box sx={{ color: 'text.secondary' }}>💡 {o.hint}</Box>
          ) : (
            <Button size="small" onClick={() => setShowHint(true)} sx={{ p: 0, minWidth: 0 }}>
              Show the hint
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}

export default function MissionPage() {
  const data = useLoaderData<typeof missionLoader>();
  const [mission, setMission] = useState<MissionDetail>(data.mission);
  const [lab, setLab] = useState<LabInstance | null>(data.lab);
  const [busy, setBusy] = useState<'start' | 'stop' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<LabInstance | null>(null);
  const termRef = useRef<TerminalHandle>(null);

  const mine = lab && lab.mission === mission.slug ? lab : null;
  const other = lab && lab.mission !== mission.slug && (lab.status === 'starting' || lab.status === 'running') ? lab : null;

  useEffect(() => setMission(data.mission), [data.mission]);

  /* follow the lab while it boots */
  useEffect(() => {
    if (lab?.status !== 'starting') return;
    const t = window.setInterval(async () => {
      try {
        setLab(await api.get<LabInstance>('/api/labs/instances/current/'));
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) setLab(null);
      }
    }, 3000);
    return () => window.clearInterval(t);
  }, [lab?.status]);

  const start = async () => {
    setBusy('start');
    setError(null);
    setConflict(null);
    try {
      setLab(await api.post<LabInstance>(`/api/labs/missions/${mission.slug}/start/`));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) setConflict(lab);
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const stop = async (target: LabInstance) => {
    setBusy('stop');
    setError(null);
    try {
      await api.del(`/api/labs/instances/${target.id}/`);
      setLab(null);
      setConflict(null);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const stuck = useStuckDetector({ active: mine?.status === 'running' });
  const { onProgress } = stuck;

  const solved = useCallback((card: MissionCard) => {
    onProgress();
    setMission((m) => ({ ...m, ...card, objectives: m.objectives }));
    api
      .get<MissionDetail>(`/api/labs/missions/${mission.slug}/`)
      .then(setMission)
      .catch(() => undefined);
  }, [mission.slug, onProgress]);

  const left = mine?.expires_at ? minutesLeft(mine.expires_at) : null;
  const pct = mission.points ? Math.round((mission.points_earned / mission.points) * 100) : 0;
  const done = mission.solved_count === mission.objective_count && mission.objective_count > 0;

  return (
    <div className="screen">
      <PageHeader
        eyebrow={`${MODULE_LABELS[mission.module] ?? mission.module} · hands-on mission · ${mission.level}`}
        title={mission.title}
        lead={mission.summary}
        actions={
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            {mine && <Badge tint={mine.status === 'running' ? 'mint' : mine.status === 'failed' ? 'red' : 'amber'} label={`lab ${mine.status}`} />}
            {left != null && mine?.status === 'running' && <Badge tint="slate" label={`${left} min left`} />}
            {mine && (mine.status === 'running' || mine.status === 'starting') ? (
              <Button color="error" onClick={() => void stop(mine)} disabled={busy !== null}>
                <StopIcon /> Stop lab
              </Button>
            ) : (
              <Button color="primary" onClick={() => void start()} disabled={busy !== null || Boolean(other)}>
                {busy === 'start' ? <CircularProgress size={16} color="inherit" /> : <PlayIcon />} Start lab
              </Button>
            )}
          </Box>
        }
      />

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <LinearProgress variant="determinate" value={pct} sx={{ flex: 1 }} aria-label={`Mission progress ${pct}%`} />
        <Box sx={{ fontSize: 13, whiteSpace: 'nowrap' }}>
          {mission.points_earned}/{mission.points} pts · {mission.solved_count}/{mission.objective_count}
        </Box>
      </Box>
      {done && (
        <Alert severity="success" icon={<CheckIcon />}>
          <strong>Mission complete.</strong> Ayekoo! Stop the lab when you are finished, or try another mission from the{' '}
          <RouterLink to={`/${mission.module}`}>module page</RouterLink>.
        </Alert>
      )}
      {error && (
        <Alert severity="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {(other || conflict) && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={() => void stop((other ?? conflict) as LabInstance)} disabled={busy !== null}>
              Stop it
            </Button>
          }
        >
          You already have another lab running{(other ?? conflict)?.mission ? ` (${(other ?? conflict)?.mission})` : ''}. One lab at a time — stop it to
          start this mission.
        </Alert>
      )}

      <GlassCard title="Mission brief" titleId="mission-brief">
        <Markdown source={mission.brief_md} headingOffset={2} />
      </GlassCard>

      {mine?.status === 'starting' && (
        <GlassCard title="Starting your lab" titleId="mission-starting">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <LinearProgress />
            <Box sx={{ fontSize: 13, color: 'text.secondary' }}>
              Building your isolated network{mission.targets.length ? ` and starting ${mission.targets.map((t) => t.name).join(', ')}` : ''}. Web
              targets can take a minute to boot.
            </Box>
          </Box>
        </GlassCard>
      )}
      {mine?.status === 'failed' && <Alert severity="error">The lab failed to start: {mine.error || 'unknown error'}. Stop it and try again.</Alert>}

      {mine?.status === 'running' && mine.has_terminal && (
        <GlassCard
          title="Terminal"
          titleId="mission-terminal"
          subtitle={
            mission.targets.length
              ? `Targets on your lab network: ${mission.targets.map((t) => `${t.name}:${t.port}`).join(', ')} · no internet`
              : 'Your files are in ~/missions · no internet'
          }
          flush
        >
          <Box sx={{ p: 2 }}>
            <LabTerminal ref={termRef} labId={mine.id} onOutput={stuck.onOutput} />
          </Box>
        </GlassCard>
      )}
      {!mine && !other && (
        <GlassCard title="Your lab is not running" titleId="mission-idle">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <TerminalIcon />
            <Box sx={{ flex: 1, minWidth: 220, fontSize: 14 }}>
              Start the lab to get your own Linux terminal{mission.targets.length ? ' and the target machines' : ' with the mission files'}. It runs
              for 60 minutes on an isolated network.
            </Box>
            <Button color="primary" onClick={() => void start()} disabled={busy !== null}>
              <PlayIcon /> Start lab
            </Button>
          </Box>
        </GlassCard>
      )}

      <div className="split">
        <GlassCard title="Objectives" titleId="mission-objectives" subtitle="Find each answer in your terminal, then check it here.">
          <Box component="ol" sx={{ m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {mission.objectives.map((o) => (
              <Objective key={o.key} slug={mission.slug} o={o} onSolved={solved} onWrong={stuck.onWrongAnswer} />
            ))}
          </Box>
        </GlassCard>
        {mine?.status === 'running' ? (
          <AiCoach labId={mine.id} module={mission.module} stuck={stuck.event} getTerminal={() => termRef.current?.recentText(120) ?? ''} />
        ) : (
          <GlassCard title="AI coach" titleId="mission-coach-idle">
            <Box sx={{ fontSize: 14, color: 'text.secondary' }}>Start the lab and your AI coach will read your terminal and help you through the mission.</Box>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
