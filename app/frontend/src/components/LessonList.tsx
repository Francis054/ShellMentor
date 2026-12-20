/* A module's tracks and their lessons, linking to /learn/:lesson. */
import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import type { TrackDetail } from '../api/types';
import { percent } from '../lib/format';
import { CheckIcon, NyansapoIcon } from './icons';
import { EmptyState, GlassCard } from './ui';

export function TrackLessons({ track }: { track: TrackDetail }) {
  const pct = percent(track.completed_count, track.lesson_count);
  const lessons = [...(track.lessons ?? [])].sort((a, b) => a.order - b.order);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box>
        <Typography variant="h6" component="h3">
          {track.title}
        </Typography>
        {track.summary && <Typography variant="body2">{track.summary}</Typography>}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <LinearProgress
          variant="determinate"
          value={pct}
          sx={{ flex: 1 }}
          aria-label={`${track.title}: ${track.completed_count} of ${track.lesson_count} lessons done`}
        />
        <Typography variant="caption" sx={{ whiteSpace: 'nowrap' }}>
          {track.completed_count}/{track.lesson_count}
        </Typography>
      </Box>
      <ol className="lesson-list">
        {lessons.map((l, i) => (
          <li key={l.slug}>
            <RouterLink to={`/learn/${encodeURIComponent(l.slug)}`}>
              <span className={`lesson-dot${l.completed ? ' is-done' : ''}`} aria-hidden="true">
                {l.completed ? <CheckIcon /> : i + 1}
              </span>
              <span className="lesson-title">{l.title}</span>
              {l.completed && <span className="visually-hidden">(completed)</span>}
              <span className="lesson-mins">{l.minutes} min</span>
            </RouterLink>
          </li>
        ))}
      </ol>
    </Box>
  );
}

export default function LessonList({ tracks, title = 'Lessons' }: { tracks: TrackDetail[]; title?: string }) {
  return (
    <GlassCard title={title} titleId="module-lessons" bodySx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {tracks.length === 0 ? (
        <EmptyState icon={<NyansapoIcon />} title="No lessons yet">
          Lessons for this module will appear here once they are published.
        </EmptyState>
      ) : (
        tracks.map((t) => <TrackLessons key={t.slug} track={t} />)
      )}
    </GlassCard>
  );
}
