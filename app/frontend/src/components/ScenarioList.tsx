/* The practice scenarios of one kind (SOC or GRC), as cards. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import type { ScenarioSummary } from '../api/types';
import { PlayIcon } from './icons';
import { Badge, EmptyState, GlassCard, type Tint } from './ui';

const DIFFICULTY_TINT: Record<string, Tint> = { beginner: 'mint', easy: 'mint', intermediate: 'amber', medium: 'amber', advanced: 'red', hard: 'red' };

export default function ScenarioList({ scenarios, title, empty }: { scenarios: ScenarioSummary[]; title: string; empty: string }) {
  return (
    <GlassCard title={title} titleId={`scenarios-${title.replace(/\W+/g, '-').toLowerCase()}`} subtitle="Real practice, marked by rules and the AI">
      {scenarios.length === 0 ? (
        <EmptyState title="No scenarios yet">{empty}</EmptyState>
      ) : (
        <div className="card-grid">
          {scenarios.map((s) => (
            <Box
              key={s.slug}
              component="article"
              sx={(theme) => ({
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                p: 2,
                borderRadius: '8px',
                border: `1px solid ${theme.palette.crystalline['color-border']}`,
              })}
            >
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Badge tint={DIFFICULTY_TINT[s.difficulty?.toLowerCase()] ?? 'slate'} label={s.difficulty || 'practice'} />
                <Badge tint="slate" label={`${s.task_count} task${s.task_count === 1 ? '' : 's'}`} />
                {s.best_score != null && <Badge tint="indigo" label={`Best ${s.best_score}`} />}
              </Box>
              <Typography variant="h6" component="h3">
                {s.title}
              </Typography>
              <Typography variant="body2" sx={{ flex: 1 }}>
                {s.summary}
              </Typography>
              <Box>
                <Button size="small" color="primary" component={RouterLink} to={`/practice/${encodeURIComponent(s.slug)}`}>
                  <PlayIcon /> {s.best_score != null ? 'Try again' : 'Start'}
                </Button>
              </Box>
            </Box>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
