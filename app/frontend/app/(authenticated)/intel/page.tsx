/* Threat intelligence: the real feed (KEV, CVE, advisories, news), the AI's
 * weekly digest and its radar. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { useLoaderData } from 'react-router';
import { api, messageOf } from '@/src/api/client';
import { INTEL_KINDS, type IntelItem, type RadarEntry } from '@/src/api/types';
import { ExternalIcon, RadarIcon, RefreshIcon } from '@/src/components/icons';
import LessonList from '@/src/components/LessonList';
import Markdown from '@/src/components/Markdown';
import TutorPanel from '@/src/components/TutorPanel';
import { Badge, EmptyState, GlassCard, KindBadge, PageHeader, SeverityBadge } from '@/src/components/ui';
import { formatDate } from '@/src/lib/format';
import { useSession } from '@/src/lib/session';
import type { intelLoader } from '../../loaders/data';
import MissionList from '@/src/components/MissionList';

const KIND_LABELS: Record<string, string> = { kev: 'Known exploited (KEV)', cve: 'CVE', advisory: 'Advisory', news: 'News' };

function Radar({ title, entries }: { title: string; entries: RadarEntry[] }) {
  const max = Math.max(1, ...entries.map((e) => e.count));
  return (
    <Box>
      <Typography variant="eyebrow">{title}</Typography>
      {entries.length === 0 ? (
        <Typography variant="body2">Nothing yet.</Typography>
      ) : (
        <ul className="bars">
          {entries.slice(0, 6).map((e) => (
            <li key={e.name}>
              <span>{e.name}</span>
              <LinearProgress
                variant="determinate"
                value={Math.round((e.count / max) * 100)}
                aria-label={`${e.name}: ${e.count}`}
              />
              <b>{e.count}</b>
            </li>
          ))}
        </ul>
      )}
    </Box>
  );
}

const severityOf = (s: string | null) => {
  const v = (s || '').toLowerCase();
  return ['critical', 'high', 'medium', 'low'].includes(v) ? v : null;
};

export default function Intel() {
  const { user } = useSession();
  const loaded = useLoaderData<typeof intelLoader>();
  const { digest, tracks } = loaded;
  const [items, setItems] = useState<IntelItem[]>(loaded.items);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const first = useRef(true);

  /* search: debounced, cancels the previous request */
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (kind) params.set('kind', kind);
      try {
        setItems(await api.get<IntelItem[]>(`/api/intel/items/?${params.toString()}`, controller.signal));
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) setError(messageOf(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [q, kind]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await api.post('/api/intel/refresh/');
      setToast('Feeds queued for refresh. New items appear in a few minutes.');
    } catch (err) {
      setToast(messageOf(err));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="screen">
      <PageHeader
        eyebrow="Threat intelligence · how the industry is moving"
        title="Threat intelligence"
        lead="Real feeds: known exploited vulnerabilities, new CVEs, advisories and news. The local model writes the weekly digest."
        actions={
          user.is_instructor ? (
            <Button color="primary" onClick={refresh} disabled={refreshing}>
              {refreshing ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />} Refresh feeds
            </Button>
          ) : null
        }
      />

      <MissionList module="intel" />

      <div className="split">
        <GlassCard
          title="Industry digest"
          titleId="intel-digest"
          subtitle={digest ? `${formatDate(digest.date)} · ${digest.model || 'local model'}` : undefined}
        >
          {digest ? (
            <Markdown source={digest.body_md} headingOffset={2} />
          ) : (
            <EmptyState icon={<RadarIcon />} title="No digest yet">
              The AI writes one once the feeds have been collected.
            </EmptyState>
          )}
        </GlassCard>
        <GlassCard title="Radar" titleId="intel-radar" subtitle="What the feeds mention most this week" bodySx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {digest ? (
            <>
              <Radar title="Techniques" entries={digest.radar.techniques} />
              <Radar title="Vendors" entries={digest.radar.vendors} />
              <Radar title="Kinds" entries={digest.radar.kinds.map((k) => ({ ...k, name: KIND_LABELS[k.name] ?? k.name }))} />
            </>
          ) : (
            <Typography variant="body2">The radar is drawn from the latest digest.</Typography>
          )}
        </GlassCard>
      </div>

      <GlassCard
        title="Intel wire"
        titleId="intel-wire"
        actions={<Badge tint="slate" label={`${items.length} item${items.length === 1 ? '' : 's'}`} />}
      >
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }} role="search">
          <TextField
            label="Search"
            type="search"
            placeholder="A CVE, vendor, product or word…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            sx={{ flex: '1 1 280px' }}
          />
          <TextField select label="Kind" value={kind} onChange={(e) => setKind(e.target.value)} sx={{ flex: '0 1 220px' }} slotProps={{ select: { displayEmpty: true } }}>
            <MenuItem value="">All kinds</MenuItem>
            {INTEL_KINDS.map((k) => (
              <MenuItem key={k} value={k}>
                {KIND_LABELS[k]}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <Box aria-busy={loading} aria-live="polite">
          {loading && <LinearProgress aria-label="Searching" sx={{ mb: 2 }} />}
          {items.length === 0 && !loading ? (
            <EmptyState icon={<RadarIcon />} title="No items match">
              Try another word, or clear the kind filter.
            </EmptyState>
          ) : (
            <ol className="wire">
              {items.map((it) => {
                const sev = severityOf(it.severity);
                return (
                  <li key={it.id}>
                    <time dateTime={it.published_at ?? undefined}>{formatDate(it.published_at)}</time>
                    <div className="wire-body">
                      <div className="wire-meta">
                        <KindBadge kind={it.kind} />
                        {it.cve_id && <span className="tlp tlp-clear">{it.cve_id}</span>}
                        {sev && <SeverityBadge severity={sev} />}
                        <Typography variant="caption">{it.source}</Typography>
                      </div>
                      <strong>
                        {it.url ? (
                          <a href={it.url} target="_blank" rel="noopener noreferrer">
                            {it.title}{' '}
                            <Box component="span" sx={{ display: 'inline-flex', verticalAlign: 'middle', '& svg': { width: 14, height: 14 } }}>
                              <ExternalIcon />
                            </Box>
                            <span className="visually-hidden">(opens in a new tab)</span>
                          </a>
                        ) : (
                          it.title
                        )}
                      </strong>
                      {it.summary && <p>{it.summary.length > 360 ? `${it.summary.slice(0, 360)}…` : it.summary}</p>}
                      {it.tags.length > 0 && (
                        <div className="ttp-list">
                          {it.tags.slice(0, 6).map((t) => (
                            <Badge key={t} tint="indigo" label={t} />
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </Box>
      </GlassCard>

      <div className="split">
        <LessonList tracks={tracks} />
        <TutorPanel module="intel" />
      </div>

      <Snackbar open={Boolean(toast)} autoHideDuration={6000} onClose={() => setToast(null)} message={toast} />
    </div>
  );
}
