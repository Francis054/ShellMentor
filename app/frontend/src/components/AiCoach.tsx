/* The AI coach beside the lab terminal. It reads the recent terminal screen and
 * helps: a hint, an explanation of the latest output, the next command to try,
 * or an answer to the learner's question. It never runs anything; the learner
 * types every command. Runs on the learner's own model when connected,
 * otherwise on the server's model over SSE. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import { useEffect, useRef, useState } from 'react';
import { api, messageOf, sse } from '../api/client';
import type { CoachMode, ModuleSlug, PromptMessages } from '../api/types';
import { localChat, LocalAiError, PROVIDERS, stripFences } from '../lib/localai';
import { useSession } from '../lib/session';
import type { StuckEvent } from '../lib/stuck';
import { BulbIcon, PlayIcon, SparkIcon } from './icons';
import Markdown from './Markdown';
import { GlassCard, GoldButton } from './ui';
import { PERSONAS } from './TutorPanel';

interface Turn {
  id: number;
  label: string;
  text: string;
  busy: boolean;
  error?: string;
}

/** Same cap as the server's labs.missions.COACH_MAX_TOKENS: small models ramble. */
const COACH_MAX_TOKENS = 450;

const LABELS: Record<CoachMode, string> = {
  hint: 'Give me a hint',
  explain: 'Explain this output',
  next: "What's my next step?",
  ask: 'Question',
};

/** At most one automatic nudge per this many milliseconds. */
const AUTO_COOLDOWN_MS = 4 * 60_000;
const AUTO_KEY = 'dhgh_autohelp';

export default function AiCoach({
  labId,
  module,
  getTerminal,
  stuck,
}: {
  labId: number;
  module: ModuleSlug;
  getTerminal: () => string;
  /** When this changes, the learner looks stuck: the coach offers a nudge on its own. */
  stuck?: StuckEvent | null;
}) {
  const { user } = useSession();
  const own = user.ai;
  const guide = !own && user.assistant === 'guide';
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const busy = turns.some((t) => t.busy);
  const abort = useRef<AbortController | null>(null);
  const seq = useRef(0);
  const [auto, setAuto] = useState(() => window.localStorage.getItem(AUTO_KEY) !== 'off');
  const lastAuto = useRef(0);

  const ask = async (mode: CoachMode, autoReason?: string) => {
    if (busy) return;
    const q = autoReason
      ? `I seem to be stuck (${autoReason}). Look at my terminal and give me one gentle nudge for the current step.`
      : mode === 'ask'
        ? question.trim()
        : '';
    if (mode === 'ask' && !q) return;
    const id = ++seq.current;
    const label = autoReason ? `You look stuck (${autoReason}), so here is a nudge` : mode === 'ask' ? q : LABELS[mode];
    setTurns((t) => [...t, { id, label, text: '', busy: true }]);
    if (!autoReason) setQuestion('');
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => all.map((t) => (t.id === id ? fn(t) : t)));
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const body = { mode, question: q, terminal: getTerminal(), auto_reason: autoReason ?? '' };
    try {
      if (own) {
        const { messages } = await api.post<PromptMessages>(`/api/labs/instances/${labId}/coach/prompt/`, body);
        await localChat(own, messages, (d) => patch((t) => ({ ...t, text: t.text + d })), ctrl.signal, 0.3, COACH_MAX_TOKENS);
      } else {
        await sse(
          `/api/labs/instances/${labId}/coach/`,
          body,
          (ev) => {
            if (typeof ev.delta === 'string') {
              const delta = ev.delta;
              patch((t) => ({ ...t, text: t.text + delta }));
            }
            if (ev.error) patch((t) => ({ ...t, error: String(ev.error) }));
          },
          ctrl.signal,
        );
      }
      patch((t) => ({ ...t, busy: false }));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof LocalAiError && own ? `${err.message} Is ${PROVIDERS[own.provider].label} running?` : messageOf(err);
      patch((t) => ({ ...t, busy: false, error: msg }));
    }
  };

  const askRef = useRef(ask);
  askRef.current = ask;
  useEffect(() => {
    if (!stuck || !auto) return;
    if (Date.now() - lastAuto.current < AUTO_COOLDOWN_MS) return;
    lastAuto.current = Date.now();
    void askRef.current('hint', stuck.reason);
  }, [stuck, auto]);

  return (
    <GlassCard
      title={`${guide ? 'Coach' : 'AI coach'} · ${PERSONAS[module]}`}
      titleId={`coach-${labId}`}
      subtitle={
        own
          ? `Reads your terminal · ${PROVIDERS[own.provider].label} · ${own.model} · ${user.level}`
          : user.api
            ? `Reads your terminal · ${user.api.label} · ${user.api.model} · your API key · ${user.level}`
            : guide
            ? `Reads your terminal · ShellMentor Guide · hints in 3 levels · ${user.level}`
            : `Reads your terminal · server model · ${user.level}`
      }
      bodySx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <GoldButton size="small" onClick={() => void ask('hint')} disabled={busy}>
          <BulbIcon /> Hint
        </GoldButton>
        <Button size="small" variant="outlined" onClick={() => void ask('explain')} disabled={busy}>
          <SparkIcon /> Explain output
        </Button>
        <Button size="small" variant="outlined" onClick={() => void ask('next')} disabled={busy}>
          <PlayIcon /> Next step
        </Button>
      </Box>
      <FormControlLabel
        sx={{ m: 0, '& .MuiFormControlLabel-label': { fontSize: 13 } }}
        control={
          <Switch
            size="small"
            checked={auto}
            onChange={(e) => {
              setAuto(e.target.checked);
              window.localStorage.setItem(AUTO_KEY, e.target.checked ? 'on' : 'off');
            }}
          />
        }
        label="Step in when I look stuck"
      />
      <Box
        className="tutor-messages"
        role="log"
        aria-live="polite"
        aria-busy={busy}
        sx={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}
      >
        {turns.length === 0 && (
          <Box sx={{ fontSize: 13, color: 'text.secondary' }}>
            Type your commands in the terminal. If you get stuck, the coach steps in with a nudge, or ask it any time. It sees the last ~120
            lines of your screen.
          </Box>
        )}
        {turns.map((t) => (
          <Box key={t.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <div className="tutor-msg is-user">
              <span className="tutor-who">You</span>
              {t.label}
            </div>
            <div className={`tutor-msg is-assistant${t.error ? ' is-error' : ''}`}>
              <span className="tutor-who">{guide ? 'Guide' : 'Coach'}</span>
              {t.text ? <Markdown source={stripFences(t.text)} headingOffset={3} className="is-compact" /> : null}
              {t.busy && !t.text && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 13, color: 'text.secondary' }}>
                  <CircularProgress size={14} /> Reading your terminal…
                </Box>
              )}
              {t.error && <Alert severity="error">{t.error}</Alert>}
            </div>
          </Box>
        ))}
      </Box>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask('ask');
        }}
        sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}
      >
        <TextField
          size="small"
          fullWidth
          label="Ask the coach"
          placeholder="Why did sqlmap say the parameter is not injectable?"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={busy}
        />
        <Button type="submit" color="primary" disabled={busy || !question.trim()}>
          Ask
        </Button>
      </Box>
    </GlassCard>
  );
}
