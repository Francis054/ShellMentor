/* The dashboard's "Your AI mentor" card: the plan the learner's own AI wrote
 * at setup, the lessons it recommends next (by level), and a button to have
 * the AI rewrite the plan from current progress. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import { useRef, useState } from 'react';
import { Link as RouterLink, useRevalidator } from 'react-router';
import { api, messageOf } from '../api/client';
import type { PromptMessages, RecommendedLesson, User } from '../api/types';
import { formatDate, MODULE_LABELS } from '../lib/format';
import { localChat, LocalAiError, PROVIDERS } from '../lib/localai';
import { CpuIcon, RefreshIcon } from './icons';
import Markdown from './Markdown';
import { Badge, EmptyState, GlassCard } from './ui';

export default function MentorPlan({ user, recommended }: { user: User; recommended: RecommendedLesson[] }) {
  const revalidator = useRevalidator();
  const [draft, setDraft] = useState<{ busy: boolean; text: string; error?: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const own = user.ai;
  const text = draft?.text || user.mentor_plan_md;

  const rewrite = async () => {
    if (!own) {
      // written on the server: the learner's API key, else the server model, else the built-in Guide
      setDraft({ busy: true, text: '' });
      try {
        const { plan_md } = await api.get<{ plan_md: string }>('/api/learning/plan/write/');
        await api.put<User>('/api/auth/plan/', { mentor_plan_md: plan_md });
        setDraft({ busy: false, text: plan_md });
        revalidator.revalidate();
      } catch (err) {
        setDraft({ busy: false, text: '', error: messageOf(err) });
      }
      return;
    }
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setDraft({ busy: true, text: '' });
    try {
      const { messages } = await api.get<PromptMessages>('/api/learning/plan/prompt/');
      const full = await localChat(own, messages, (d) => setDraft((x) => ({ busy: true, text: (x?.text ?? '') + d })), ctrl.signal);
      await api.put<User>('/api/auth/plan/', { mentor_plan_md: full });
      setDraft({ busy: false, text: full });
      revalidator.revalidate();
    } catch (err) {
      if (err instanceof DOMException) return;
      setDraft((x) => ({
        busy: false,
        text: x?.text ?? '',
        error: err instanceof LocalAiError ? `${err.message} Is ${PROVIDERS[own.provider].label} running?` : messageOf(err),
      }));
    }
  };

  return (
    <GlassCard
      title="Your AI mentor"
      titleId="dash-mentor"
      subtitle={
        own
          ? `${PROVIDERS[own.provider].label} · ${own.model} · level ${user.level}${user.mentor_plan_at ? ` · plan from ${formatDate(user.mentor_plan_at)}` : ''}`
          : user.api
            ? `${user.api.label} · ${user.api.model} · your API key · level ${user.level}`
            : `ShellMentor Guide · level ${user.level}`
      }
      actions={
        own ? (
          <Button size="small" variant="outlined" onClick={() => void rewrite()} disabled={draft?.busy}>
            {draft?.busy ? <CircularProgress size={12} color="inherit" /> : <RefreshIcon />} Update my plan
          </Button>
        ) : (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" variant="outlined" onClick={() => void rewrite()} disabled={draft?.busy}>
              {draft?.busy ? <CircularProgress size={12} color="inherit" /> : <RefreshIcon />} Update my plan
            </Button>
            <Button size="small" color="primary" component={RouterLink} to="/setup">
              Connect my AI
            </Button>
          </Box>
        )
      }
      bodySx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      {text ? (
        <Box sx={{ maxHeight: 360, overflowY: 'auto' }} aria-live="polite" aria-busy={draft?.busy}>
          <Markdown source={text} headingOffset={2} className="is-compact" />
        </Box>
      ) : draft?.busy ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', fontSize: 13 }}>
          <CircularProgress size={14} /> Your AI mentor is writing your plan…
        </Box>
      ) : (
        <EmptyState icon={<CpuIcon />} title="No plan yet">
          {own ? 'Ask your AI mentor to write a plan for your level.' : 'Press “Update my plan” and the built-in Guide plans your first week.'}
        </EmptyState>
      )}
      {draft?.error && <Alert severity="error">{draft.error}</Alert>}
      {recommended.length > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <strong>Next for you</strong>
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            {recommended.slice(0, 4).map((r) => (
              <Box component="li" key={r.slug} sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Badge tint="indigo" label={MODULE_LABELS[r.module] ?? r.module} />
                <RouterLink to={`/learn/${encodeURIComponent(r.slug)}`}>{r.title}</RouterLink>
                <Box component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
                  {r.minutes} min
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </GlassCard>
  );
}
