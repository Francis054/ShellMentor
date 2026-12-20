/* The AI tutor, reused by every module page and the lesson page.
 *
 * It picks up the learner's latest conversation for the module (or lesson),
 * creates one on the first question, and streams each answer. With the
 * learner's own AI (Ollama / LM Studio on their computer) the browser asks the
 * backend for the prompt, runs it on that model, and saves the answer back;
 * otherwise the backend streams it from the server's model over SSE. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import { api, messageOf, sse } from '../api/client';
import type { ModuleSlug, PromptMessages, TutorMessage, TutorMode, TutorSession, TutorSessionDetail } from '../api/types';
import { formatDateTime } from '../lib/format';
import { localChat, LocalAiError, PROVIDERS, stripFences } from '../lib/localai';
import { modelChosen, useSession } from '../lib/session';
import { BulbIcon, PlusIcon, SparkIcon } from './icons';
import Markdown from './Markdown';
import { GlassCard, GoldButton } from './ui';

export const PERSONAS: Record<ModuleSlug, string> = {
  pentest: 'Pentest mentor',
  soc: 'SOC lead',
  intel: 'Threat intel analyst',
  grc: 'GRC auditor',
  forensics: 'Forensic examiner',
  devsecops: 'DevSecOps engineer',
};

interface ChatMessage extends TutorMessage {
  pending?: boolean;
  failed?: boolean;
}

interface TutorPanelProps {
  module: ModuleSlug;
  lesson?: string;
}

export default function TutorPanel({ module, lesson }: TutorPanelProps) {
  const { user, llm } = useSession();
  const own = user.ai;
  const ready = Boolean(own) || Boolean(user.api) || modelChosen(llm) || user.assistant === 'guide';
  const persona = PERSONAS[module];
  const uid = useId();

  const [sessions, setSessions] = useState<TutorSession[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const openSession = useCallback(async (id: number) => {
    setSessionId(id);
    const detail = await api.get<TutorSessionDetail>(`/api/tutor/sessions/${id}/`);
    setMessages(detail.messages);
  }, []);

  /* the latest conversation for this module, and for this lesson if given */
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    setMessages([]);
    setSessionId(null);
    api
      .get<TutorSession[]>(`/api/tutor/sessions/?module=${encodeURIComponent(module)}`)
      .then(async (list) => {
        if (!alive) return;
        const mine = lesson ? list.filter((s) => s.lesson === lesson) : list.filter((s) => !s.lesson);
        const sorted = [...mine].sort((a, b) => b.created_at.localeCompare(a.created_at));
        setSessions(sorted);
        if (sorted[0]) await openSession(sorted[0].id);
      })
      .catch((err) => alive && setError(messageOf(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, [module, lesson, openSession]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const createSession = async (): Promise<number> => {
    const created = await api.post<TutorSession>('/api/tutor/sessions/', lesson ? { module, lesson } : { module });
    setSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
    setSessionId(created.id);
    return created.id;
  };

  const newChat = async () => {
    abortRef.current?.abort();
    setError(null);
    try {
      await createSession();
      setMessages([]);
    } catch (err) {
      setError(messageOf(err));
    }
  };

  const ask = async (mode: TutorMode) => {
    if (busy) return;
    const content = text.trim() || (mode === 'hint' ? 'Give me a hint.' : 'Explain this to me.');
    setError(null);
    setBusy(true);
    setText('');
    const stamp = new Date().toISOString();
    const userMsg: ChatMessage = { id: `u-${stamp}`, role: 'user', content, created_at: stamp };
    const replyId = `a-${stamp}`;
    setMessages((prev) => [...prev, userMsg, { id: replyId, role: 'assistant', content: '', created_at: stamp, pending: true }]);
    const patchReply = (fn: (m: ChatMessage) => ChatMessage) =>
      setMessages((prev) => prev.map((m) => (m.id === replyId ? fn(m) : m)));

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const id = sessionId ?? (await createSession());
      if (own) {
        const { messages: prompt } = await api.post<PromptMessages>(`/api/tutor/sessions/${id}/prepare/`, { content, mode });
        const full = await localChat(
          own,
          prompt,
          (delta) => patchReply((m) => ({ ...m, content: m.content + delta })),
          controller.signal,
        );
        const saved = await api.post<TutorMessage>(`/api/tutor/sessions/${id}/reply/`, { content: full, model: own.model });
        patchReply((m) => ({ ...m, pending: false, id: saved.id }));
        return;
      }
      await sse(
        `/api/tutor/sessions/${id}/ask/`,
        { content, mode },
        (event) => {
          if (typeof event.delta === 'string') {
            const delta = event.delta;
            patchReply((m) => ({ ...m, content: m.content + delta }));
          }
          if (event.error) patchReply((m) => ({ ...m, pending: false, failed: true, content: m.content || event.error || '' }));
          if (event.done) {
            const messageId = event.message_id;
            patchReply((m) => ({
              ...m,
              pending: false,
              id: typeof messageId === 'number' || typeof messageId === 'string' ? messageId : m.id,
            }));
          }
        },
        controller.signal,
      );
      patchReply((m) => ({ ...m, pending: false }));
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        const text =
          err instanceof LocalAiError && own
            ? `${err.message} Is ${PROVIDERS[own.provider].label} running at ${own.base_url}? Reconnect it under “My AI mentor”.`
            : messageOf(err);
        patchReply((m) => ({ ...m, pending: false, failed: true, content: m.content || text }));
      }
    } finally {
      setBusy(false);
    }
  };

  const notReady = !ready && (
    <Alert severity="warning">
      {user.is_instructor ? (
        <>
          No AI model is chosen yet. <RouterLink to="/settings">Choose an AI model in Settings</RouterLink>.
        </>
      ) : (
        <>
          Your AI tutor is not connected. <RouterLink to="/setup">Connect your Ollama or LM Studio</RouterLink>.
        </>
      )}
    </Alert>
  );

  return (
    <GlassCard
      title={persona}
      titleId={`${uid}-title`}
      subtitle={
        own
          ? `Your AI tutor · ${PROVIDERS[own.provider].label} · ${own.model} · ${user.level}`
          : user.api
            ? `Your AI tutor · ${user.api.label} · ${user.api.model} · your API key · ${user.level}`
            : user.assistant === 'guide'
            ? `ShellMentor Guide · answers from the lessons · ${user.level}`
            : `Your AI tutor · server model · ${user.level}`
      }
      actions={
        <Button size="small" variant="outlined" onClick={newChat} disabled={busy || !ready}>
          <PlusIcon /> New chat
        </Button>
      }
      bodySx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      {notReady}
      {sessions.length > 1 && (
        <TextField
          select
          size="small"
          label="Conversation"
          value={sessionId ?? ''}
          onChange={(e) => {
            const id = Number(e.target.value);
            openSession(id).catch((err) => setError(messageOf(err)));
          }}
          disabled={busy}
        >
          {sessions.map((s) => (
            <MenuItem key={s.id} value={s.id}>
              {s.title || 'Conversation'} · {formatDateTime(s.created_at)}
            </MenuItem>
          ))}
        </TextField>
      )}

      <div className="tutor-messages" ref={scrollRef} aria-live="polite" aria-busy={busy} aria-label={`Conversation with the ${persona}`} role="log">
        {loading && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', fontSize: 13 }}>
            <CircularProgress size={16} /> Loading your conversation…
          </Box>
        )}
        {!loading && messages.length === 0 && (
          <Box sx={{ fontSize: 13, color: 'text.secondary' }}>
            Ask the {persona.toLowerCase()} anything about this {lesson ? 'lesson' : 'module'}. Use <strong>Give me a hint</strong> when
            you are stuck and want a nudge, or <strong>Explain</strong> for the full reasoning.
          </Box>
        )}
        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="tutor-msg is-user">
              <span className="tutor-who">You</span>
              {m.content}
            </div>
          ) : (
            <div key={m.id} className={`tutor-msg is-assistant${m.failed ? ' is-error' : ''}`}>
              <span className="tutor-who">{persona}</span>
              {m.content ? <Markdown source={stripFences(m.content)} headingOffset={2} className="is-compact" /> : null}
              {m.pending && !m.content && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 13, color: 'text.secondary' }}>
                  <CircularProgress size={14} /> Thinking…
                </Box>
              )}
            </div>
          ),
        )}
      </div>

      {error && <Alert severity="error">{error}</Alert>}

      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask('explain');
        }}
        sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
      >
        <TextField
          label="Your question"
          multiline
          minRows={2}
          maxRows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={!ready || busy}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void ask('explain');
            }
          }}
          helperText="Ctrl + Enter sends as Explain"
        />
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <GoldButton type="button" onClick={() => void ask('hint')} disabled={!ready || busy}>
            <BulbIcon /> Give me a hint
          </GoldButton>
          <Button type="submit" color="primary" disabled={!ready || busy}>
            {busy ? <CircularProgress size={16} color="inherit" /> : <SparkIcon />} Explain
          </Button>
        </Box>
      </Box>
    </GlassCard>
  );
}
