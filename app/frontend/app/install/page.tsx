/* Local edition first run, like "Unlock Jenkins": the installer printed a
 * one-time unlock code; with it the person at this computer creates the admin
 * account, then picks (and if needed downloads) the AI model everyone here uses. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Step from '@mui/material/Step';
import StepLabel from '@mui/material/StepLabel';
import Stepper from '@mui/material/Stepper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { api, ApiError, ensureCsrf, messageOf, sse } from '@/src/api/client';
import type { Level, LlmStatus, LlmTestResult } from '@/src/api/types';
import { CheckIcon, CpuIcon, DownloadIcon, KeyIcon, PlayIcon, RefreshIcon } from '@/src/components/icons';
import FreeAiPanel from '@/src/components/FreeAiPanel';
import { GoldButton } from '@/src/components/ui';
import { formatGb } from '@/src/lib/format';
import { freeModelNote, freeSource, usesFreeLlmApi } from '@/src/lib/ollama';
import StandalonePage from '../StandalonePage';

import type { InstallState } from '../loaders/auth';

const STEPS = ['Unlock', 'Your account', 'Your AI'];
const LEVELS: { key: Level; label: string }[] = [
  { key: 'beginner', label: 'Beginner: new to cybersecurity' },
  { key: 'intermediate', label: 'Intermediate: I know networking, the web and logs' },
  { key: 'advanced', label: 'Advanced: I work or play CTFs in security' },
];

function first(err: unknown, ...fields: string[]): string {
  if (err instanceof ApiError) for (const f of fields) if (err.field(f)) return err.field(f) as string;
  return messageOf(err);
}

export default function InstallPage() {
  const state = useLoaderData() as InstallState;
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');
  const [form, setForm] = useState({ full_name: '', email: '', password: '', level: 'beginner' as Level });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [llm, setLlm] = useState<LlmStatus | null>(null);
  const [model, setModel] = useState('');
  const [pull, setPull] = useState<{ status: string; completed?: number; total?: number; busy: boolean } | null>(null);
  const [test, setTest] = useState<LlmTestResult | null>(null);

  const unlock = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/auth/install/', { unlock_code: code.trim() });
      setStep(1);
    } catch (err) {
      setError(first(err, 'unlock_code'));
    } finally {
      setBusy(false);
    }
  };

  const loadAi = async () => {
    const s = await api.get<LlmStatus>('/api/llm/status/');
    setLlm(s);
    const names = s.models.map((m) => m.name);
    const rec = state.recommended_model;
    setModel((cur) =>
      cur && names.includes(cur)
        ? cur
        : names.includes(s.settings.default_model)
          ? s.settings.default_model
          : names.includes(rec) || names.includes(`openai:${rec}`)
            ? (names.find((n) => n === rec || n === `openai:${rec}`) as string)
            : names[0] ?? '',
    );
    return s;
  };

  const createAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post('/api/auth/install/', { unlock_code: code.trim(), ...form });
      await ensureCsrf(); // a new session after sign-in
      setStep(2);
      await loadAi().catch(() => undefined);
    } catch (err) {
      setError(first(err, 'email', 'full_name', 'password', 'unlock_code'));
    } finally {
      setBusy(false);
    }
  };

  const download = async (name: string) => {
    setPull({ status: 'Starting…', busy: true });
    setError(null);
    try {
      await sse('/api/llm/pull/', { name }, (ev) => {
        if (ev.error) setError(String(ev.error));
        else if (!ev.done)
          setPull((p) => ({
            status: typeof ev.status === 'string' ? ev.status : p?.status ?? '',
            completed: typeof ev.completed === 'number' ? ev.completed : p?.completed,
            total: typeof ev.total === 'number' ? ev.total : p?.total,
            busy: true,
          }));
      });
      await loadAi();
      setModel(name);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setPull((p) => (p ? { ...p, busy: false } : p));
    }
  };

  const useModel = async () => {
    if (!llm) return;
    setBusy(true);
    setError(null);
    setTest(null);
    try {
      await api.put('/api/llm/settings/', { ...llm.settings, default_model: model });
      const t = await api.post<LlmTestResult>('/api/llm/test/', { model });
      setTest(t);
      if (!t.ok) setError(t.reply);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const saveFreeKey = async (key: string) => {
    if (!llm) return;
    try {
      await api.put('/api/llm/settings/', { ...llm.settings, openai_api_key: key });
    } catch (err) {
      throw new Error(first(err, 'openai_api_key'));
    }
    await loadAi();
  };

  const free = freeSource(llm?.openai_sources);
  const freeOn = Boolean(llm && usesFreeLlmApi(llm.settings.openai_base_url, llm.openai_sources));
  const rec = freeOn ? 'auto' : state.recommended_model;
  const hasRec = llm?.models.some((m) => m.name === rec || m.name === `openai:${rec}`);
  const pct = pull?.total ? Math.round(((pull.completed ?? 0) / pull.total) * 100) : null;

  return (
    <StandalonePage
      title="Welcome to ShellMentor"
      lead="ShellMentor is installed on this computer. Three short steps and you are in."
      wide
    >
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
        {STEPS.map((s) => (
          <Step key={s}>
            <StepLabel>{s}</StepLabel>
          </Step>
        ))}
      </Stepper>

      {step === 0 && (
        <Box component="form" onSubmit={unlock} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography>
            To make sure it is you setting up this computer, enter the <strong>unlock code</strong> the installer printed
            in your terminal.
          </Typography>
          <Alert severity="info" icon={<KeyIcon />}>
            Lost it? In a terminal, run <code>shellmentor unlock-code</code>.
          </Alert>
          <TextField
            label="Unlock code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
            required
            slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', style: { fontFamily: 'monospace', letterSpacing: 2 } } }}
          />
          {error && <Alert severity="error">{error}</Alert>}
          <Box>
            <GoldButton type="submit" disabled={busy || !code.trim()}>
              {busy ? <CircularProgress size={16} color="inherit" /> : <KeyIcon />} Unlock
            </GoldButton>
          </Box>
        </Box>
      )}

      {step === 1 && (
        <Box component="form" onSubmit={createAdmin} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography>
            Create your account. It is the <strong>admin</strong> of this ShellMentor: you can add an AI model, see
            everyone's progress, and still learn and practise like everyone else.
          </Typography>
          <TextField label="Your name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required autoFocus />
          <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="username" />
          <TextField
            label="Password"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
            autoComplete="new-password"
            helperText="At least 12 characters."
          />
          <TextField select label="Your level" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as Level })}>
            {LEVELS.map((l) => (
              <MenuItem key={l.key} value={l.key}>
                {l.label}
              </MenuItem>
            ))}
          </TextField>
          {error && <Alert severity="error">{error}</Alert>}
          <Box>
            <GoldButton type="submit" disabled={busy}>
              {busy ? <CircularProgress size={16} color="inherit" /> : <CheckIcon />} Create my account
            </GoldButton>
          </Box>
        </Box>
      )}

      {step === 2 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography>
            {freeOn
              ? 'Your AI mentor uses free cloud AI through FreeLLMAPI, which runs on this computer. Connect it, then pick the model.'
              : 'Your AI mentor runs on this computer, so your questions and terminal never leave it. Pick the model it uses.'}
          </Typography>
          {freeOn && free && llm && (
            <FreeAiPanel
              source={free}
              hasKey={Boolean(llm.settings.has_openai_key)}
              keyHint={llm.settings.openai_key_hint}
              onSaveKey={saveFreeKey}
            />
          )}
          {!llm ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={16} /> Looking for the AI on this computer…
            </Box>
          ) : freeOn && llm.models.length === 0 ? (
            <Alert severity="info">
              {llm.settings.has_openai_key
                ? llm.error || 'FreeLLMAPI has no free model ready yet.'
                : 'Save the FreeLLMAPI key above, then press Check again.'}{' '}
              After adding keys in FreeLLMAPI, press <em>Check again</em>.
            </Alert>
          ) : !llm.reachable ? (
            <Alert severity="warning">
              ShellMentor cannot reach Ollama or LM Studio on this computer. Start it, then press <em>Check again</em>.
              If you installed it after ShellMentor, run <code>shellmentor ai ollama</code> (or <code>lmstudio</code>) in a terminal.
              You can also skip: the built-in Guide teaches without a model.
            </Alert>
          ) : (
            <>
              {!freeOn && rec && !hasRec && (
                <Alert severity="info" icon={<DownloadIcon />}>
                  The installer picked <strong>{rec}</strong> for this computer, and it is not downloaded yet.{' '}
                  <Button size="small" onClick={() => void download(rec)} disabled={pull?.busy}>
                    Download {rec}
                  </Button>
                </Alert>
              )}
              {pull && (pull.busy || pct !== null) && (
                <Box>
                  <Typography variant="body2">
                    {pull.status}
                    {pull.total ? ` · ${formatGb(pull.completed ?? 0)} of ${formatGb(pull.total)}` : ''}
                  </Typography>
                  <LinearProgress variant={pct === null ? 'indeterminate' : 'determinate'} value={pct ?? 0} />
                </Box>
              )}
              {llm.models.length > 0 ? (
                <TextField select label="Model" value={model} onChange={(e) => setModel(e.target.value)} helperText={`${llm.models.length} models on this computer.`}>
                  {llm.models.map((m) => (
                    <MenuItem key={m.name} value={m.name}>
                      {m.name.replace(/^openai:/, '')}
                      {m.size_bytes ? ` · ${formatGb(m.size_bytes)}` : ''}
                      {freeOn && freeModelNote(m.name)
                        ? ` · ${freeModelNote(m.name)}`
                        : m.name === rec || m.name === `openai:${rec}`
                          ? ' · recommended'
                          : ''}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <Alert severity="info">No models on this computer yet. Download the recommended one above.</Alert>
              )}
            </>
          )}
          {test?.ok && (
            <Alert severity="success">
              {model} answered in {((test.latency_ms ?? 0) / 1000).toFixed(1)} s: “{test.reply}”
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {llm?.reachable && model && !test?.ok && (
              <GoldButton onClick={() => void useModel()} disabled={busy || pull?.busy}>
                {busy ? <CircularProgress size={16} color="inherit" /> : <PlayIcon />} Use and test {model.replace(/^openai:/, '')}
              </GoldButton>
            )}
            {test?.ok ? (
              <GoldButton onClick={() => navigate('/')}>
                <CheckIcon /> Start learning
              </GoldButton>
            ) : (
              <>
                <Button variant="outlined" onClick={() => void loadAi().catch((e) => setError(messageOf(e)))} disabled={pull?.busy}>
                  <RefreshIcon /> Check again
                </Button>
                <Button variant="text" onClick={() => navigate('/')} disabled={pull?.busy}>
                  <CpuIcon /> Skip: use the built-in Guide for now
                </Button>
              </>
            )}
          </Box>
        </Box>
      )}
    </StandalonePage>
  );
}
