/* First-run setup (and "change my AI" later): the learner connects the Ollama or
 * LM Studio on their own computer, picks a model, sets their level, takes a
 * five-question skills check marked by their own AI, and gets a personal plan
 * written by it. From then on the tutor and the lab co-pilot run on that model
 * and adapt to that level. Marking of quizzes and practice stays on the server. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link as RouterLink, useLoaderData, useNavigate } from 'react-router';
import { api, messageOf } from '@/src/api/client';
import type { Level, PlacementQuestion, PlacementResult, PromptMessages, RecommendedLesson, User } from '@/src/api/types';
import { CheckIcon, CpuIcon, DownloadIcon, KeyIcon, PlayIcon, RefreshIcon, SparkIcon } from '@/src/components/icons';
import ApiKeyPanel from '@/src/components/ApiKeyPanel';
import Markdown from '@/src/components/Markdown';
import { Badge, GoldButton } from '@/src/components/ui';
import { formatGb } from '@/src/lib/format';
import {
  listLocalModels,
  localChat,
  LocalAiError,
  PROVIDERS,
  pullOllamaModel,
  STARTER_MODELS,
  troubleshoot,
  type LocalAi,
  type LocalModel,
  type Provider,
} from '@/src/lib/localai';
import StandalonePage from '../StandalonePage';
import type { setupLoader } from '../loaders/auth';

const STEPS = ['Your AI', 'Model', 'Level', 'Skills check', 'Your plan'];

const LEVELS: { key: Level; title: string; body: string }[] = [
  { key: 'beginner', title: 'Beginner', body: 'New to cybersecurity. Plain language, analogies, small steps and plenty of hints.' },
  { key: 'intermediate', title: 'Intermediate', body: 'You know networking, the web and logs. Concise answers, real commands, ATT&CK and OWASP.' },
  { key: 'advanced', title: 'Advanced', body: 'You work or play CTFs in security. Technical depth, edge cases, harder challenges.' },
];

function Choice({ selected, onClick, title, children, icon }: { selected: boolean; onClick: () => void; title: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      sx={(theme) => ({
        textAlign: 'left',
        font: 'inherit',
        cursor: 'pointer',
        p: 2,
        borderRadius: '6px',
        border: `2px solid ${selected ? theme.palette.primary.main : theme.palette.crystalline['color-border-subtle']}`,
        backgroundColor: selected ? theme.palette.action.selected : 'transparent',
        color: 'text.primary',
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        '&:focus-visible': { outline: `3px solid ${theme.palette.dhgh.gh.gold}`, outlineOffset: 2 },
      })}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800, '& svg': { width: 22, height: 22, flex: 'none' } }}>
        {icon}
        {title}
        {selected && <CheckIcon />}
      </Box>
      <Box sx={{ fontSize: 13, color: 'text.secondary' }}>{children}</Box>
    </Box>
  );
}

function Troubleshoot({ provider, error }: { provider: Provider; error: string }) {
  return (
    <Alert severity="error">
      <strong>{error}</strong>
      <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5, fontSize: 13 }}>
        {troubleshoot(provider, window.location.origin).map((t) => (
          <li key={t}>
            <code style={{ whiteSpace: 'pre-wrap' }}>{t}</code>
          </li>
        ))}
        <li>
          Not installed yet?{' '}
          <a href={PROVIDERS[provider].install} target="_blank" rel="noreferrer noopener">
            Download {PROVIDERS[provider].label}
          </a>
          .
        </li>
      </Box>
    </Alert>
  );
}

const errText = (err: unknown) => (err instanceof LocalAiError ? err.message : messageOf(err));

export default function SetupPage() {
  const { user: initial } = useLoaderData<typeof setupLoader>() as { user: User };
  const navigate = useNavigate();
  const firstRun = initial.needs_setup;
  const [step, setStep] = useState(0);
  // no AI on this computer: the built-in ShellMentor Guide marks the check and writes the plan
  const [useGuide, setUseGuide] = useState(false);
  const [guideBusy, setGuideBusy] = useState(false);
  // the learner's own API key at an AI service: the server marks the check and writes the plan with it
  const [useApi, setUseApi] = useState(false);
  const [showApi, setShowApi] = useState(Boolean(initial.api));
  const [me, setMe] = useState<User>(initial);

  // step 0 / 1 — the learner's own model server and model
  const [provider, setProvider] = useState<Provider>(initial.ai?.provider ?? 'ollama');
  const [baseUrl, setBaseUrl] = useState(initial.ai?.base_url ?? PROVIDERS[initial.ai?.provider ?? 'ollama'].defaultUrl);
  const [models, setModels] = useState<LocalModel[] | null>(null);
  const [model, setModel] = useState(initial.ai?.model ?? '');
  const [syncing, setSyncing] = useState(false);
  const [connError, setConnError] = useState<string | null>(null);
  const [pull, setPull] = useState<{ name: string; status: string; pct: number | null; busy: boolean; error?: string } | null>(null);
  const [test, setTest] = useState<{ busy: boolean; text: string; ms?: number; error?: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // step 2 / 3 — level and skills check
  const [level, setLevel] = useState<Level>(initial.level);
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marking, setMarking] = useState<{ busy: boolean; text: string; error?: string } | null>(null);
  const [result, setResult] = useState<PlacementResult | null>(null);

  // step 4 — plan
  const [plan, setPlan] = useState<{ busy: boolean; text: string; error?: string } | null>(null);
  const [recs, setRecs] = useState<RecommendedLesson[]>([]);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const ai: LocalAi = { provider, base_url: baseUrl, model };

  useEffect(() => {
    document.title = 'Set up your AI · ShellMentor';
    return () => abort.current?.abort();
  }, []);

  const fresh = () => {
    abort.current?.abort();
    abort.current = new AbortController();
    return abort.current.signal;
  };

  /* ---------- step 0: connect and sync ---------- */
  const chooseProvider = (p: Provider) => {
    setProvider(p);
    setBaseUrl(PROVIDERS[p].defaultUrl);
    setModels(null);
    setModel('');
    setConnError(null);
  };

  const sync = async (e?: FormEvent) => {
    e?.preventDefault();
    setSyncing(true);
    setConnError(null);
    try {
      const list = await listLocalModels(provider, baseUrl, fresh());
      setModels(list);
      if (!list.some((m) => m.name === model)) setModel(list[0]?.name ?? '');
      setStep((s) => (s === 0 ? 1 : s));
    } catch (err) {
      if (!(err instanceof DOMException)) setConnError(errText(err));
    } finally {
      setSyncing(false);
    }
  };

  /* ---------- step 1: model ---------- */
  const download = async (name: string) => {
    setPull({ name, status: 'Starting…', pct: null, busy: true });
    try {
      await pullOllamaModel(
        baseUrl,
        name,
        (p) => setPull({ name, status: p.status, pct: p.total ? Math.round(((p.completed ?? 0) / p.total) * 100) : null, busy: true }),
        fresh(),
      );
      setPull({ name, status: 'Downloaded', pct: 100, busy: false });
      const list = await listLocalModels(provider, baseUrl);
      setModels(list);
      setModel(name);
    } catch (err) {
      setPull((p) => ({ ...(p ?? { name, status: '', pct: null }), busy: false, error: errText(err) }));
    }
  };

  const runTest = async () => {
    setTest({ busy: true, text: '' });
    const t0 = performance.now();
    try {
      await localChat(
        ai,
        [
          { role: 'system', content: 'Answer in one short, friendly sentence.' },
          { role: 'user', content: 'Greet a new cybersecurity learner in Ghana.' },
        ],
        (d) => setTest((x) => ({ busy: true, text: (x?.text ?? '') + d })),
        fresh(),
      );
      setTest((x) => ({ busy: false, text: x?.text ?? '', ms: Math.round(performance.now() - t0) }));
    } catch (err) {
      if (!(err instanceof DOMException)) setTest((x) => ({ busy: false, text: x?.text ?? '', error: errText(err) }));
    }
  };

  const saveModel = async () => {
    setSaving(true);
    setConnError(null);
    try {
      await api.put<User>('/api/auth/ai/', ai);
      if (!questions.length) {
        const q = await api.get<{ questions: PlacementQuestion[] }>('/api/learning/placement/');
        setQuestions(q.questions);
      }
      setStep(2);
    } catch (err) {
      setConnError(messageOf(err));
    } finally {
      setSaving(false);
    }
  };

  // useServer: the AI an admin set up for everyone (the local edition's installer does this);
  // marking and the plan then run on the server, like with an API key.
  const chooseGuide = async (useServer = false) => {
    setGuideBusy(true);
    setConnError(null);
    try {
      if (initial.ai) await api.del('/api/auth/ai/');
      if (!questions.length) {
        const q = await api.get<{ questions: PlacementQuestion[] }>('/api/learning/placement/');
        setQuestions(q.questions);
      }
      setUseGuide(!useServer);
      setUseApi(useServer);
      setStep(2);
    } catch (err) {
      setConnError(messageOf(err));
    } finally {
      setGuideBusy(false);
    }
  };

  const apiSaved = async (u: User) => {
    setMe(u);
    if (!u.api) return;
    setConnError(null);
    try {
      if (initial.ai) setMe(await api.del<User>('/api/auth/ai/'));
      if (!questions.length) {
        const q = await api.get<{ questions: PlacementQuestion[] }>('/api/learning/placement/');
        setQuestions(q.questions);
      }
      setUseGuide(false);
      setUseApi(true);
    } catch (err) {
      setConnError(messageOf(err));
    }
  };

  /* ---------- step 3: skills check, marked by the learner's AI or the Guide ---------- */
  const markCheck = async () => {
    setMarking({ busy: true, text: '' });
    setResult(null);
    if (useGuide || useApi) {
      try {
        setResult(await api.post<PlacementResult>(useApi ? '/api/learning/placement/mark/' : '/api/learning/placement/guide/', { answers }));
        setMarking({ busy: false, text: '' });
      } catch (err) {
        setMarking({ busy: false, text: '', error: messageOf(err) });
      }
      return;
    }
    try {
      const { messages } = await api.post<PromptMessages>('/api/learning/placement/prompt/', { answers });
      const raw = await localChat(ai, messages, (d) => setMarking((m) => ({ busy: true, text: (m?.text ?? '') + d })), fresh(), 0.1);
      const res = await api.post<PlacementResult>('/api/learning/placement/result/', { raw, answers });
      setResult(res);
      setMarking((m) => ({ busy: false, text: m?.text ?? raw }));
    } catch (err) {
      if (!(err instanceof DOMException)) setMarking((m) => ({ busy: false, text: m?.text ?? '', error: errText(err) }));
    }
  };

  /* ---------- step 4: the plan, written by the learner's AI ---------- */
  const writePlan = async (lvl: Level) => {
    setPlan({ busy: true, text: '' });
    if (useGuide || useApi) {
      try {
        await api.patch<User>('/api/auth/me/', { level: lvl });
        const res = await api.get<{ plan_md: string; recommended: RecommendedLesson[] }>(useApi ? '/api/learning/plan/write/' : '/api/learning/plan/guide/');
        setRecs(res.recommended);
        setPlan({ busy: false, text: res.plan_md });
      } catch (err) {
        setPlan({ busy: false, text: '', error: messageOf(err) });
      }
      return;
    }
    try {
      await api.patch<User>('/api/auth/me/', { level: lvl });
      const res = await api.get<PromptMessages & { recommended: RecommendedLesson[] }>('/api/learning/plan/prompt/');
      setRecs(res.recommended);
      await localChat(ai, res.messages, (d) => setPlan((p) => ({ busy: true, text: (p?.text ?? '') + d })), fresh());
      setPlan((p) => ({ busy: false, text: p?.text ?? '' }));
    } catch (err) {
      if (!(err instanceof DOMException)) setPlan((p) => ({ busy: false, text: p?.text ?? '', error: errText(err) }));
    }
  };

  const goToPlan = (lvl: Level) => {
    setLevel(lvl);
    setStep(4);
    void writePlan(lvl);
  };

  const finish = async () => {
    setFinishing(true);
    setFinishError(null);
    try {
      await api.post<User>('/api/auth/setup/complete/', { level, mentor_plan_md: plan?.text ?? '' });
      navigate('/', { replace: true });
    } catch (err) {
      setFinishError(messageOf(err));
      setFinishing(false);
    }
  };

  const answered = questions.filter((q) => (answers[q.key] ?? '').trim()).length;

  return (
    <StandalonePage
      xwide
      title={firstRun ? 'Set up your AI mentor' : 'Your AI mentor'}
      lead={
        firstRun
          ? 'Choose what teaches you: the AI on your computer, an AI service with your own API key, or the built-in Guide. It becomes your tutor and lab coach, pitched at your level.'
          : 'Change the model your tutor and co-pilot run on, or retake the skills check.'
      }
    >
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 1 }}>
        {STEPS.map((s) => (
          <Step key={s}>
            <StepLabel>{s}</StepLabel>
          </Step>
        ))}
      </Stepper>

      {step === 0 && initial.assistant === 'server' && !initial.ai && !initial.api && (
        <Alert severity="success" icon={<CpuIcon />} sx={{ mb: 2 }}>
          <strong>ShellMentor already has an AI ready for you.</strong> It was set up when ShellMentor was installed, or by
          your instructor, so there is nothing to connect.
          <Box sx={{ mt: 1 }}>
            <GoldButton onClick={() => void chooseGuide(true)} disabled={guideBusy}>
              <CheckIcon /> Use it and continue
            </GoldButton>
          </Box>
        </Alert>
      )}
      {step === 0 && (
        <Box component="form" onSubmit={sync} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Your AI runs on <strong>your</strong> computer, so your questions stay with you. Which one do you use?
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }}>
            <Choice selected={provider === 'ollama'} onClick={() => chooseProvider('ollama')} title="Ollama" icon={<CpuIcon />}>
              Free, runs in the background. Can download models from this page.
            </Choice>
            <Choice selected={provider === 'lmstudio'} onClick={() => chooseProvider('lmstudio')} title="LM Studio" icon={<CpuIcon />}>
              Desktop app. Download models in LM Studio, then start its server with CORS on.
            </Choice>
          </Box>
          <TextField
            label={`${PROVIDERS[provider].label} address on your computer`}
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            helperText={`Usually ${PROVIDERS[provider].defaultUrl}`}
            slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', inputMode: 'url' } }}
          />
          {connError && <Troubleshoot provider={provider} error={connError} />}
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button type="submit" color="primary" disabled={syncing || !baseUrl.trim()}>
              {syncing ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />} Connect and sync models
            </Button>
            {!firstRun && (
              <Button variant="outlined" component={RouterLink} to="/">
                Back to the app
              </Button>
            )}
          </Box>
          <Alert severity="info" icon={<KeyIcon />}>
            <strong>Have an account with an AI service?</strong> Use your own API key from OpenAI, Anthropic Claude,
            Google Gemini, Groq, OpenRouter or Mistral. Nothing to install; the ShellMentor server calls the service for you.
            <Box sx={{ mt: 1 }}>
              {!showApi ? (
                <Button size="small" variant="outlined" onClick={() => setShowApi(true)}>
                  Use my API key
                </Button>
              ) : (
                <Box sx={{ mt: 1, color: 'text.primary' }}>
                  <ApiKeyPanel user={me} onSaved={(u) => void apiSaved(u)} />
                  {useApi && me.api && (
                    <Box sx={{ mt: 2 }}>
                      <Button color="primary" onClick={() => setStep(2)}>
                        Next: your level
                      </Button>
                    </Box>
                  )}
                </Box>
              )}
            </Box>
          </Alert>
          <Alert severity="info" icon={<SparkIcon />}>
            <strong>No AI on this computer yet?</strong> Start now with the built-in <strong>ShellMentor Guide</strong>.
            It gives hints in three levels, shows you how to solve each mission step by step, explains what your
            terminal prints and answers questions from the lessons. No install needed. You can connect your own AI
            here any time later.
            <Box sx={{ mt: 1 }}>
              <Button size="small" variant="outlined" onClick={() => void chooseGuide()} disabled={guideBusy || syncing}>
                {guideBusy && <CircularProgress size={14} color="inherit" />} Continue with the built-in Guide
              </Button>
            </Box>
          </Alert>
        </Box>
      )}

      {step === 1 && models && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert severity="success" icon={<CheckIcon />}>
            Connected to {PROVIDERS[provider].label} at <code>{baseUrl}</code> · {models.length} model{models.length === 1 ? '' : 's'} found.
          </Alert>
          {models.length > 0 ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.5 }} role="group" aria-label="Your models">
              {models.map((m) => (
                <Choice key={m.name} selected={model === m.name} onClick={() => setModel(m.name)} title={m.name}>
                  {[m.detail, m.size ? formatGb(m.size) : ''].filter(Boolean).join(' · ') || PROVIDERS[provider].label}
                </Choice>
              ))}
            </Box>
          ) : (
            <Alert severity="warning">
              No chat models yet.{' '}
              {provider === 'ollama' ? 'Download one below.' : 'Download one in LM Studio (Discover tab), then sync again.'}
            </Alert>
          )}
          {provider === 'ollama' && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography variant="eyebrow" component="div">
                Download a model into your Ollama
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {STARTER_MODELS.filter((s) => !models.some((m) => m.name === s.name)).map((s) => (
                  <Button key={s.name} size="small" variant="outlined" disabled={pull?.busy} onClick={() => void download(s.name)} title={s.note}>
                    <DownloadIcon /> {s.name}
                  </Button>
                ))}
              </Box>
              {pull && (
                <Box aria-live="polite">
                  <Typography variant="body2">
                    {pull.name}: {pull.status}
                    {pull.pct != null && ` · ${pull.pct}%`}
                  </Typography>
                  <LinearProgress variant={pull.pct == null && pull.busy ? 'indeterminate' : 'determinate'} value={pull.pct ?? 0} aria-label="Download progress" />
                  {pull.error && <Alert severity="error">{pull.error}</Alert>}
                </Box>
              )}
            </Box>
          )}
          {test && (
            <Alert severity={test.error ? 'error' : test.busy ? 'info' : 'success'}>
              {test.error ?? (test.text || 'Waiting for the first words… (the first answer loads the model and can take a while)')}
              {test.ms != null && ` · ${(test.ms / 1000).toFixed(1)} s`}
            </Alert>
          )}
          {connError && <Alert severity="error">{connError}</Alert>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={() => void sync()} disabled={syncing}>
              <RefreshIcon /> Sync again
            </Button>
            <Button variant="outlined" onClick={() => void runTest()} disabled={!model || test?.busy}>
              {test?.busy ? <CircularProgress size={14} color="inherit" /> : <PlayIcon />} Test this model
            </Button>
            <Button variant="outlined" onClick={() => setStep(0)}>
              Back
            </Button>
            <Button color="primary" onClick={() => void saveModel()} disabled={!model || saving}>
              {saving && <CircularProgress size={16} color="inherit" />} Use {model || 'this model'}
            </Button>
          </Box>
        </Box>
      )}

      {step === 2 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="body2" color="text.secondary">
            How much cybersecurity experience do you have? {useGuide ? 'Your Guide' : 'Your AI'} pitches every hint, explanation and lab suggestion at this level.
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
            {LEVELS.map((l) => (
              <Choice key={l.key} selected={level === l.key} onClick={() => setLevel(l.key)} title={l.title}>
                {l.body}
              </Choice>
            ))}
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" onClick={() => setStep(useGuide || useApi ? 0 : 1)}>
              Back
            </Button>
            <Button color="primary" onClick={() => setStep(3)}>
              Next: quick skills check
            </Button>
          </Box>
        </Box>
      )}

      {step === 3 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Five short questions, easy to hard. Answer in your own words; “I don't know” is fine. {useGuide ? 'The Guide checks them for the key ideas' : 'Your AI marks them'} and suggests a level.
          </Typography>
          {questions.map((q, i) => (
            <TextField
              key={q.key}
              label={`Question ${i + 1}`}
              helperText={q.prompt}
              multiline
              minRows={2}
              value={answers[q.key] ?? ''}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
              disabled={marking?.busy}
              slotProps={{ formHelperText: { sx: { order: -1, mb: 0.5, mx: 0, fontSize: 14, color: 'text.primary' } } }}
              sx={{ display: 'flex', flexDirection: 'column' }}
            />
          ))}
          {marking && (
            <Alert severity={marking.error ? 'error' : 'info'}>
              {marking.error ? (
                marking.error
              ) : marking.busy ? (
                <>
                  <CircularProgress size={12} /> Your AI is marking… {marking.text.length > 0 && `(${marking.text.length} characters)`}
                </>
              ) : (
                'Marked.'
              )}
            </Alert>
          )}
          {result && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }} aria-live="polite">
              <Typography sx={{ fontWeight: 800 }}>
                You scored {result.score} / {result.max}. Suggested level: <Badge tint="mint" label={result.suggested_level} />
              </Typography>
              <Box component="ol" sx={{ m: 0, pl: 2.5, fontSize: 13 }}>
                {result.grades.map((g, i) => (
                  <li key={questions[i]?.key ?? i}>
                    <strong>
                      {g.points}/{questions[i]?.points ?? 2}
                    </strong>{' '}
                    {g.feedback}
                  </li>
                ))}
              </Box>
            </Box>
          )}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={() => setStep(2)} disabled={marking?.busy}>
              Back
            </Button>
            {!result && (
              <>
                <GoldButton onClick={() => void markCheck()} disabled={marking?.busy || answered === 0}>
                  {marking?.busy ? <CircularProgress size={16} color="inherit" /> : <SparkIcon />} {useGuide ? 'Check my answers' : 'Mark with my AI'}
                </GoldButton>
                <Button variant="outlined" onClick={() => goToPlan(level)} disabled={marking?.busy}>
                  Skip the check
                </Button>
              </>
            )}
            {result && (
              <>
                <Button color="primary" onClick={() => goToPlan(result.suggested_level)}>
                  Use {result.suggested_level}
                </Button>
                {result.suggested_level !== level && (
                  <Button variant="outlined" onClick={() => goToPlan(level)}>
                    Keep {level}
                  </Button>
                )}
              </>
            )}
          </Box>
        </Box>
      )}

      {step === 4 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Badge tint="mint" label={`Level: ${level}`} />
            <Badge
              tint="amber"
              label={useGuide ? 'ShellMentor Guide' : useApi && me.api ? `${me.api.label} · ${me.api.model}` : useApi ? 'ShellMentor AI on this computer' : `${PROVIDERS[provider].label} · ${model}`}
            />
          </Box>
          <Box
            sx={(theme) => ({
              border: `1px solid ${theme.palette.crystalline['color-border-subtle']}`,
              borderRadius: '6px',
              p: 2,
              minHeight: 120,
              maxHeight: 420,
              overflowY: 'auto',
            })}
            aria-live="polite"
            aria-busy={plan?.busy}
          >
            {plan?.text ? (
              <Markdown source={plan.text} headingOffset={1} className="is-compact" />
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', fontSize: 13 }}>
                <CircularProgress size={14} /> Your AI mentor is writing your plan… the first answer can take a minute while the model loads.
              </Box>
            )}
          </Box>
          {plan?.error && <Alert severity="error">{plan.error} You can still continue; write the plan later from the dashboard.</Alert>}
          {recs.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              Starting with: {recs.slice(0, 3).map((r) => r.title).join(' · ')}
            </Typography>
          )}
          {finishError && <Alert severity="error">{finishError}</Alert>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="outlined" onClick={() => setStep(3)} disabled={plan?.busy || finishing}>
              Back
            </Button>
            {!useGuide && (
              <Button variant="outlined" onClick={() => void writePlan(level)} disabled={plan?.busy || finishing}>
                <RefreshIcon /> Rewrite
              </Button>
            )}
            <Button color="primary" onClick={() => void finish()} disabled={plan?.busy || finishing}>
              {finishing && <CircularProgress size={16} color="inherit" />} Start learning
            </Button>
          </Box>
        </Box>
      )}
    </StandalonePage>
  );
}
