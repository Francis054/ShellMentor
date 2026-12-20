import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLoaderData } from 'react-router';
import { MODULE_ICONS, RadarIcon, TerminalIcon } from '@/src/components/icons';
import { Badge, EmptyState, GlassCard, PageHeader } from '@/src/components/ui';
import { firstName, formatDate, headlineOf, minutesLeft, MODULE_LABELS, percent } from '@/src/lib/format';
import MentorPlan from '@/src/components/MentorPlan';
import { useSession } from '@/src/lib/session';
import type { dashboardLoader } from '../../loaders/data';

const MODULE_BLURBS: Record<string, string> = {
  pentest: 'Live attack console, kill chain, AI co-pilot',
  soc: 'Alert triage practice, playbooks, ATT&CK',
  intel: 'Real CVE, KEV and advisory feeds, AI digest',
  grc: 'Act 1038, Act 843, ISO 27001, risk practice',
  forensics: 'Chain of custody, timelines, IOCs',
  devsecops: 'Security gates in the CI pipeline',
};

export default function Dashboard() {
  const { user } = useSession();
  const { progress, digest, lab, recommended } = useLoaderData<typeof dashboardLoader>();
  const pct = progress ? percent(progress.lessons_completed, progress.lessons_total) : 0;
  const left = lab ? minutesLeft(lab.expires_at) : null;

  return (
    <div className="screen">
      <PageHeader
        eyebrow="Akwaaba · Welcome back"
        title={`Akwaaba, ${firstName(user.full_name, user.email)}`}
        lead="Pick up where you left off: a lesson, a lab, or a practice scenario."
        actions={
          <Button color="primary" component={RouterLink} to="/learn">
            Continue learning
          </Button>
        }
      />

      <MentorPlan user={user} recommended={recommended} />

      <div className="stat-grid">
        <Card sx={{ p: '18px', gap: 1 }}>
          <Badge tint="mint" label="Lessons" />
          <span className="stat-value">
            {progress ? `${progress.lessons_completed}/${progress.lessons_total}` : '—'}
          </span>
          <LinearProgress variant="determinate" value={pct} aria-label={`Lessons completed: ${pct}%`} />
          <span className="stat-caption">{pct}% of the curriculum</span>
        </Card>
        <Card sx={{ p: '18px', gap: 1 }}>
          <Badge tint="amber" label="Quiz average" />
          <span className="stat-value">{progress?.quiz_average != null ? `${Math.round(progress.quiz_average)}%` : '—'}</span>
          <span className="stat-caption">Across every quiz you have taken</span>
        </Card>
        <Card sx={{ p: '18px', gap: 1 }}>
          <Badge tint="red" label="Streak" />
          <span className="stat-value">{progress ? progress.streak_days : '—'}</span>
          <span className="stat-caption">{progress?.streak_days === 1 ? 'day in a row' : 'days in a row'}</span>
        </Card>
        <Card sx={{ p: '18px', gap: 1 }}>
          <Badge tint="indigo" label="Tracks" />
          <span className="stat-value">
            {progress ? progress.tracks.filter((t) => t.lesson_count && t.completed_count >= t.lesson_count).length : '—'}
          </span>
          <span className="stat-caption">tracks finished of {progress?.tracks.length ?? '—'}</span>
        </Card>
      </div>

      <div className="split">
        <GlassCard
          title="Your lab"
          titleId="dash-lab"
          actions={
            <Button size="small" variant="outlined" component={RouterLink} to="/pentest">
              Open console
            </Button>
          }
        >
          {lab ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
                <Typography sx={{ fontWeight: 700, color: 'text.primary' }}>{lab.template}</Typography>
                <Badge tint={lab.status === 'running' ? 'mint' : lab.status === 'failed' ? 'red' : 'amber'} label={lab.status} />
              </Box>
              <dl className="kv">
                <dt>Targets</dt>
                <dd>{lab.targets.map((t) => t.name).join(', ') || '—'}</dd>
                <dt>Time left</dt>
                <dd>{left == null ? '—' : `${left} min`}</dd>
                <dt>Started</dt>
                <dd>{formatDate(lab.created_at)}</dd>
              </dl>
            </Box>
          ) : (
            <EmptyState
              icon={<TerminalIcon />}
              title="No lab running"
              action={
                <Button color="primary" component={RouterLink} to="/pentest">
                  Start a lab
                </Button>
              }
            >
              Start an isolated target from the penetration testing console.
            </EmptyState>
          )}
        </GlassCard>

        <GlassCard
          title="Industry digest"
          titleId="dash-digest"
          subtitle={digest ? `${formatDate(digest.date)} · written by ${digest.model || 'the local model'}` : undefined}
          actions={
            <Button size="small" variant="outlined" component={RouterLink} to="/intel">
              Read it
            </Button>
          }
        >
          {digest ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="eyebrow">This week in security</Typography>
              <Typography variant="h5" component="p">
                {headlineOf(digest.body_md) || 'The latest digest is ready'}
              </Typography>
              <div className="ttp-list">
                {digest.radar.techniques.slice(0, 4).map((t) => (
                  <Badge key={t.name} tint="indigo" label={t.name} />
                ))}
              </div>
            </Box>
          ) : (
            <EmptyState icon={<RadarIcon />} title="No digest yet">
              The AI writes a digest of the week's threat feeds once they have been collected.
            </EmptyState>
          )}
        </GlassCard>
      </div>

      <Box>
        <Typography variant="eyebrow">Choose your arena</Typography>
        <Typography variant="h5" component="h2">
          Modules
        </Typography>
      </Box>
      <div className="module-grid">
        {Object.entries(MODULE_LABELS).map(([slug, label]) => {
          const Icon = MODULE_ICONS[slug];
          return (
            <Card
              key={slug}
              component={RouterLink}
              to={`/${slug}`}
              className={`module-card${slug === 'pentest' ? ' is-offense' : ''}`}
            >
              <Icon />
              <strong>{label}</strong>
              <span>{MODULE_BLURBS[slug]}</span>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
