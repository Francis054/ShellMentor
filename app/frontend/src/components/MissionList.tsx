/* Hands-on missions for one module, shown on its page. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { api, messageOf } from '../api/client';
import type { MissionCard, ModuleSlug } from '../api/types';
import { TerminalIcon } from './icons';
import { Badge, EmptyState, GlassCard, Loading } from './ui';

const LEVEL_TINT = { beginner: 'mint', intermediate: 'amber', advanced: 'red' } as const;

export default function MissionList({ module }: { module: ModuleSlug }) {
  const [missions, setMissions] = useState<MissionCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get<MissionCard[]>(`/api/labs/missions/?module=${module}`, ctrl.signal)
      .then(setMissions)
      .catch((err: unknown) => {
        if (!(err instanceof DOMException)) setError(messageOf(err));
      });
    return () => ctrl.abort();
  }, [module]);

  return (
    <GlassCard
      title="Hands-on missions"
      titleId={`missions-${module}`}
      subtitle="A real Linux terminal on an isolated lab. You type the commands; your AI coach helps."
    >
      {error && <Alert severity="error">{error}</Alert>}
      {!missions && !error && <Loading label="Loading missions…" />}
      {missions && missions.length === 0 && (
        <EmptyState icon={<TerminalIcon />} title="No missions yet">
          Missions for this module are on their way.
        </EmptyState>
      )}
      {missions && missions.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          {missions.map((m) => {
            const pct = m.points ? Math.round((m.points_earned / m.points) * 100) : 0;
            return (
              <Box
                key={m.slug}
                sx={(theme) => ({
                  border: `1px solid ${theme.palette.crystalline['color-border-subtle']}`,
                  borderRadius: '6px',
                  p: 2,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 1,
                })}
              >
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Badge tint={LEVEL_TINT[m.level] ?? 'mint'} label={m.level} />
                  <Badge tint="slate" label={`${m.minutes} min`} />
                  <Badge tint="indigo" label={m.lab === 'workbench' ? 'terminal' : `terminal + ${m.lab}`} />
                </Box>
                <strong>{m.title}</strong>
                <Box sx={{ fontSize: 13, color: 'text.secondary' }}>{m.summary}</Box>
                <LinearProgress variant="determinate" value={pct} aria-label={`${m.title}: ${pct}% complete`} />
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Box sx={{ fontSize: 12, color: 'text.secondary' }}>
                    {m.solved_count}/{m.objective_count} objectives · {m.points_earned}/{m.points} pts
                  </Box>
                  <Button size="small" color="primary" component={RouterLink} to={`/missions/${m.slug}`}>
                    <TerminalIcon /> {m.solved_count ? 'Continue' : 'Open'}
                  </Button>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}
    </GlassCard>
  );
}
