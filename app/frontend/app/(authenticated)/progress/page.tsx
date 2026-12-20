import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import LinearProgress from '@mui/material/LinearProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLoaderData } from 'react-router';
import { Badge, EmptyState, GlassCard, PageHeader } from '@/src/components/ui';
import { formatDate, MODULE_LABELS, percent } from '@/src/lib/format';
import { ProgressIcon } from '@/src/components/icons';
import type { progressLoader } from '../../loaders/data';

export default function ProgressPage() {
  const { progress, submissions } = useLoaderData<typeof progressLoader>();
  const overall = percent(progress.lessons_completed, progress.lessons_total);

  return (
    <div className="screen">
      <PageHeader eyebrow="Your journey" title="Progress" lead="Every lesson, quiz and practice scenario you have completed." />
      <div className="stat-grid">
        <Card sx={{ p: '18px', gap: 1 }}>
          <span className="kpi-label">Lessons completed</span>
          <span className="stat-value">
            {progress.lessons_completed}/{progress.lessons_total}
          </span>
          <LinearProgress variant="determinate" value={overall} aria-label={`Overall: ${overall}%`} />
        </Card>
        <Card sx={{ p: '18px', gap: 1 }}>
          <span className="kpi-label">Quiz average</span>
          <span className="stat-value">{progress.quiz_average != null ? `${Math.round(progress.quiz_average)}%` : '—'}</span>
          <span className="stat-caption">Best score per lesson</span>
        </Card>
        <Card sx={{ p: '18px', gap: 1 }}>
          <span className="kpi-label">Streak</span>
          <span className="stat-value">{progress.streak_days}</span>
          <span className="stat-caption">{progress.streak_days === 1 ? 'day' : 'days'} in a row · keep it going</span>
        </Card>
      </div>

      <GlassCard title="Tracks" titleId="progress-tracks">
        {progress.tracks.length === 0 ? (
          <EmptyState icon={<ProgressIcon />} title="No tracks yet" />
        ) : (
          <ul className="bars">
            {progress.tracks.map((t) => {
              const pct = percent(t.completed_count, t.lesson_count);
              return (
                <li key={t.slug}>
                  <span>
                    <strong>{t.title}</strong>
                    <Box component="span" sx={{ display: 'block', fontSize: 12, color: 'text.secondary' }}>
                      {MODULE_LABELS[t.module] ?? t.module}
                    </Box>
                  </span>
                  <LinearProgress variant="determinate" value={pct} aria-label={`${t.title}: ${pct}%`} />
                  <b>
                    {t.completed_count}/{t.lesson_count}
                  </b>
                </li>
              );
            })}
          </ul>
        )}
      </GlassCard>

      <GlassCard title="Practice scenarios" titleId="progress-practice" flush>
        {submissions.length === 0 ? (
          <EmptyState title="No practice yet">
            Try a <RouterLink to="/soc">SOC</RouterLink> or <RouterLink to="/grc">GRC</RouterLink> scenario.
          </EmptyState>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Scenario</TableCell>
                  <TableCell>Kind</TableCell>
                  <TableCell>Score</TableCell>
                  <TableCell>Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {submissions.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>
                      <RouterLink to={`/practice/${encodeURIComponent(s.scenario)}`}>{s.title}</RouterLink>
                    </TableCell>
                    <TableCell>
                      <Badge tint={s.kind === 'soc' ? 'indigo' : 'purple'} label={s.kind.toUpperCase()} />
                    </TableCell>
                    <TableCell>
                      <Typography component="span" sx={{ fontWeight: 700 }}>
                        {s.score}/{s.max_score}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDate(s.created_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </GlassCard>
    </div>
  );
}
