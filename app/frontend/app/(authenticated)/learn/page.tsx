import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLoaderData } from 'react-router';
import type { TrackDetail } from '@/src/api/types';
import { MODULE_ICONS, NyansapoIcon } from '@/src/components/icons';
import { TrackLessons } from '@/src/components/LessonList';
import { EmptyState, GlassCard, PageHeader } from '@/src/components/ui';
import { MODULE_LABELS, MODULE_ROUTES } from '@/src/lib/format';
import type { learnLoader } from '../../loaders/data';

export default function Learn() {
  const { tracks } = useLoaderData<typeof learnLoader>();
  const byModule = new Map<string, TrackDetail[]>();
  for (const t of tracks) byModule.set(t.module, [...(byModule.get(t.module) ?? []), t]);
  const order = Object.keys(MODULE_LABELS).filter((m) => byModule.has(m));
  for (const m of byModule.keys()) if (!order.includes(m)) order.push(m);

  return (
    <div className="screen">
      <PageHeader
        eyebrow="Nyansapo · only the wise untie the knot"
        title="Learn"
        lead="Short lessons, each with a quiz and a hands-on “Try it”. Ask the tutor whenever you are stuck."
      />
      {order.length === 0 && (
        <GlassCard>
          <EmptyState icon={<NyansapoIcon />} title="No tracks published yet">
            Your instructor has not published any lessons.
          </EmptyState>
        </GlassCard>
      )}
      {order.map((module) => {
        const Icon = MODULE_ICONS[module] ?? NyansapoIcon;
        return (
          <Box component="section" key={module} aria-labelledby={`mod-${module}`} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, '& svg': { width: 24, height: 24, color: 'primary.main' } }}>
              <Icon />
              <Typography variant="h4" component="h2" id={`mod-${module}`}>
                {MODULE_LABELS[module] ?? module}
              </Typography>
              {MODULE_ROUTES[module] && (
                <Box component={RouterLink} to={MODULE_ROUTES[module]} sx={{ ml: 'auto', fontSize: 13, fontWeight: 600 }}>
                  Open the module
                </Box>
              )}
            </Box>
            <div className="card-grid">
              {(byModule.get(module) ?? []).map((t) => (
                <GlassCard key={t.slug} component="article">
                  <TrackLessons track={t} />
                </GlassCard>
              ))}
            </div>
          </Box>
        );
      })}
    </div>
  );
}
