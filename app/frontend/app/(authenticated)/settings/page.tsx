/* Instructor: the local AI models. Which Ollama server (this computer's or the
 * bundled one), syncing its installed models, reachability, the default
 * and per-task models, an OpenAI-compatible base URL, pulling a new model with
 * streamed progress, and a latency test per model. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { MaterialReactTable, useMaterialReactTable, type MRT_ColumnDef } from 'material-react-table';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { api, ApiError, messageOf, sse } from '@/src/api/client';
import { LLM_TASKS, type LlmModel, type LlmSettings, type LlmStatus, type LlmTask, type LlmTestResult } from '@/src/api/types';
import FreeAiPanel from '@/src/components/FreeAiPanel';
import { CpuIcon, DownloadIcon, PlayIcon, RefreshIcon } from '@/src/components/icons';
import { Badge, EmptyState, GlassCard, PageHeader } from '@/src/components/ui';
import { formatDate, formatGb } from '@/src/lib/format';
import { CUSTOM, FREELLMAPI, modelLabel, OFF, openaiKeyFor, sourceKeyFor } from '@/src/lib/ollama';
import type { settingsLoader } from '../../loaders/data';

const TASK_LABELS: Record<LlmTask, { label: string; help: string }> = {
  tutor: { label: 'Tutor', help: 'Hints and explanations in every module' },
  grading: { label: 'Grading', help: 'Marks short answers and practice tasks' },
  copilot: { label: 'Pentest co-pilot', help: 'Explains tool output in the lab console' },
  digest: { label: 'Intel digest', help: 'Writes the daily industry digest' },
};

const SUGGESTED = ['qwen2.5:3b', 'qwen2.5:7b', 'llama3.1:8b', 'mistral:7b', 'gemma2:9b'];

const EMPTY_TASKS: Record<LlmTask, string> = { tutor: '', grading: '', copilot: '', digest: '' };
const withTasks = (tm: Partial<Record<LlmTask, string>> | undefined): Record<LlmTask, string> => ({ ...EMPTY_TASKS, ...(tm ?? {}) });

type TestState = { busy: boolean; result?: LlmTestResult; error?: string };

export default function Settings() {
  const { status: loaded } = useLoaderData<typeof settingsLoader>();
  const revalidator = useRevalidator();
  const [status, setStatus] = useState<LlmStatus>(loaded);
  const [form, setForm] = useState<LlmSettings>(() => ({
    default_model: loaded.settings.default_model ?? '',
    task_models: withTasks(loaded.settings.task_models),
    openai_base_url: loaded.settings.openai_base_url ?? '',
    ollama_url: loaded.settings.ollama_url ?? '',
  }));
  const sources = status.ollama_sources ?? [];
  const [sourceKey, setSourceKey] = useState(() => sourceKeyFor(loaded.settings.ollama_url ?? '', loaded.ollama_sources ?? []));
  const openaiSources = status.openai_sources ?? [];
  const [openaiKey, setOpenaiKey] = useState(() =>
    openaiKeyFor(loaded.settings.openai_base_url ?? '', loaded.openai_sources ?? []),
  );
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pullName, setPullName] = useState('');
  const [pull, setPull] = useState<{ status: string; completed?: number; total?: number; busy: boolean; error?: string; done?: boolean } | null>(null);
  const [tests, setTests] = useState<Record<string, TestState>>({});
  const pullAbort = useRef<AbortController | null>(null);

  const modelNames = status.models.map((m) => m.name);
  const familyOf = (name: string) => status.models.find((m) => m.name === name)?.family;
  const options = (current: string) => (current && !modelNames.includes(current) ? [current, ...modelNames] : modelNames);

  const reloadStatus = async () => {
    const next = await api.get<LlmStatus>('/api/llm/status/');
    setStatus(next);
    revalidator.revalidate(); // the shell's model card and banner read the same status
  };

  const sync = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const next = await api.get<LlmStatus>('/api/llm/status/');
      setStatus(next);
      revalidator.revalidate();
      const where = [next.ollama_effective ?? 'Ollama', next.settings.openai_base_url].filter(Boolean).join(' and ');
      setSyncMsg(
        next.reachable
          ? { ok: true, text: `Synced ${next.models.length} model${next.models.length === 1 ? '' : 's'} from ${where}.` }
          : { ok: false, text: next.error || `Could not reach ${where}.` },
      );
    } catch (err) {
      setSyncMsg({ ok: false, text: messageOf(err) });
    } finally {
      setSyncing(false);
    }
  };

  const chooseSource = (key: string) => {
    setSourceKey(key);
    if (key === CUSTOM) return;
    const src = sources.find((s) => s.key === key);
    // The bundled server is the backend's default, stored as an empty value.
    setForm((f) => ({ ...f, ollama_url: key === 'bundled' ? '' : src?.url ?? '' }));
  };

  const chooseOpenai = (key: string) => {
    setOpenaiKey(key);
    if (key === CUSTOM) return;
    setForm((f) => ({ ...f, openai_base_url: key === OFF ? '' : openaiSources.find((s) => s.key === key)?.url ?? '' }));
  };

  // FreeLLMAPI's unified key: saved with the chosen server, never sent back (only its last 4).
  const saveFreeKey = async (key: string) => {
    try {
      const saved = await api.put<LlmSettings>('/api/llm/settings/', { ...form, openai_api_key: key });
      setForm({ ...saved, task_models: withTasks(saved.task_models) });
    } catch (err) {
      throw new Error(err instanceof ApiError && err.field('openai_api_key') ? (err.field('openai_api_key') as string) : messageOf(err));
    }
    await sync().catch(() => undefined);
  };
  const freeSrc = openaiSources.find((s) => s.key === FREELLMAPI);

  const missingDefault = Boolean(status.reachable && form.default_model && !modelNames.includes(form.default_model));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      const saved = await api.put<LlmSettings>('/api/llm/settings/', form);
      setForm({ ...saved, task_models: withTasks(saved.task_models) });
      setSaveMsg({ ok: true, text: 'Saved. New requests use these models.' });
      await sync().catch(() => undefined);
    } catch (err) {
      setSaveMsg({ ok: false, text: messageOf(err) });
    } finally {
      setSaving(false);
    }
  };

  const startPull = async (e: FormEvent) => {
    e.preventDefault();
    const name = pullName.trim();
    if (!name) return;
    pullAbort.current?.abort();
    const controller = new AbortController();
    pullAbort.current = controller;
    setPull({ status: 'Starting…', busy: true });
    try {
      await sse(
        '/api/llm/pull/',
        { name },
        (ev) => {
          if (ev.error) setPull((p) => ({ ...(p ?? { status: '' }), busy: false, error: String(ev.error) }));
          else if (ev.done) setPull((p) => ({ ...(p ?? { status: '' }), status: 'Downloaded', busy: false, done: true }));
          else
            setPull((p) => ({
              status: typeof ev.status === 'string' ? ev.status : p?.status ?? '',
              completed: typeof ev.completed === 'number' ? ev.completed : p?.completed,
              total: typeof ev.total === 'number' ? ev.total : p?.total,
              busy: true,
            }));
        },
        controller.signal,
      );
      setPull((p) => (p ? { ...p, busy: false } : p));
      await reloadStatus().catch(() => undefined);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPull((p) => (p ? { ...p, busy: false, error: 'Cancelled.' } : p));
      } else {
        setPull((p) => ({ ...(p ?? { status: '' }), busy: false, error: messageOf(err) }));
      }
    }
  };

  const testModel = async (model: string) => {
    setTests((t) => ({ ...t, [model]: { busy: true } }));
    try {
      const result = await api.post<LlmTestResult>('/api/llm/test/', { model });
      setTests((t) => ({ ...t, [model]: { busy: false, result } }));
    } catch (err) {
      setTests((t) => ({ ...t, [model]: { busy: false, error: messageOf(err) } }));
    }
  };

  const columns = useMemo<MRT_ColumnDef<LlmModel>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        Cell: ({ cell }) => <span className="mono">{cell.getValue<string>().replace(/^openai:/, '')}</span>,
      },
      { accessorKey: 'size_bytes', header: 'Size', size: 90, Cell: ({ cell }) => (cell.getValue<number>() ? formatGb(cell.getValue<number>()) : '—') },
      { accessorKey: 'parameter_size', header: 'Params', size: 90 },
      {
        accessorKey: 'family',
        header: 'Server · family',
        size: 130,
        Cell: ({ row }) => (row.original.source === 'openai' ? <Badge tint="mint" label={row.original.family} /> : `Ollama · ${row.original.family}`),
      },
      { accessorKey: 'modified_at', header: 'Updated', size: 110, Cell: ({ cell }) => formatDate(cell.getValue<string>()) },
    ],
    [],
  );

  const table = useMaterialReactTable({
    columns,
    data: status.models,
    enableRowActions: true,
    positionActionsColumn: 'last',
    enableDensityToggle: false,
    enableFullScreenToggle: false,
    enablePagination: status.models.length > 10,
    muiTablePaperProps: { elevation: 0, sx: { backgroundColor: 'transparent' } },
    displayColumnDefOptions: { 'mrt-row-actions': { header: 'Test', size: 260 } },
    renderRowActions: ({ row }) => {
      const name = row.original.name;
      const t = tests[name];
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, alignItems: 'flex-start' }}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <Button size="small" variant="outlined" onClick={() => void testModel(name)} disabled={t?.busy} aria-label={`Test ${name}`}>
              {t?.busy ? <CircularProgress size={12} color="inherit" /> : <PlayIcon />} Test
            </Button>
            {name === form.default_model && <Badge tint="mint" label="Default" />}
            {t?.result && <Badge tint={t.result.ok ? 'mint' : 'red'} label={`${t.result.ok ? 'OK' : 'Failed'} · ${t.result.latency_ms} ms`} />}
          </Box>
          {t?.result?.reply && (
            <Typography variant="caption" sx={{ maxWidth: 320, whiteSpace: 'normal' }}>
              “{t.result.reply.length > 160 ? `${t.result.reply.slice(0, 160)}…` : t.result.reply}”
            </Typography>
          )}
          {t?.error && (
            <Typography variant="caption" sx={{ color: 'error.main' }}>
              {t.error}
            </Typography>
          )}
        </Box>
      );
    },
    renderEmptyRowsFallback: () => (
      <EmptyState icon={<CpuIcon />} title="No models installed">
        Download one below, for example <code>qwen2.5:7b</code>.
      </EmptyState>
    ),
  });

  const pct = pull?.total ? Math.min(100, Math.round(((pull.completed ?? 0) / pull.total) * 100)) : null;

  return (
    <div className="screen">
      <PageHeader
        eyebrow="Instructor · local AI"
        title="AI models"
        lead="Everything runs on this machine, with Ollama, LM Studio or both. Pick the models the tutor, the marker, the co-pilot and the digest use."
        actions={<Badge tint={status.reachable ? 'mint' : 'red'} label={status.reachable ? 'Model server reachable' : 'Model server offline'} />}
      />
      {!status.reachable && (
        <Alert severity="error">
          The model server is not answering{status.error ? `: ${status.error}` : '.'} Check that Ollama (or your
          OpenAI-compatible server) is running and reachable from the backend.
        </Alert>
      )}
      {status.reachable && status.error && (
        <Alert severity="warning">
          {status.error} If you use LM Studio, start its server (Developer tab, or <code>lms server start</code>), then Sync models.
        </Alert>
      )}
      {missingDefault && (
        <Alert severity="warning">
          The default model <code>{form.default_model}</code> is not installed on {status.ollama_effective ?? 'this server'}.
          Pick one of the synced models below, or download it.
        </Alert>
      )}
      {!form.default_model && (
        <Alert severity="warning">
          <strong>No default model is chosen.</strong> Learners see “The instructor hasn't chosen an AI model yet” until you
          pick one and save.
        </Alert>
      )}

      <GlassCard
        title="Model server"
        titleId="llm-server"
        subtitle={`Ollama: ${status.ollama_effective ?? 'bundled'}${status.settings.openai_base_url ? ` · LM Studio / OpenAI-compatible: ${status.settings.openai_base_url}` : ''}`}
        actions={
          <Button size="small" variant="outlined" onClick={() => void sync()} disabled={syncing}>
            {syncing ? <CircularProgress size={12} color="inherit" /> : <RefreshIcon />} Sync models
          </Button>
        }
      >
        <Box component="form" onSubmit={save} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            select
            label="Ollama server"
            value={sourceKey}
            onChange={(e) => chooseSource(e.target.value)}
            helperText="Use the Ollama already on this computer to share its models and memory, or the bundled one."
          >
            {sources.map((s) => (
              <MenuItem key={s.key} value={s.key}>
                {s.label} · <span className="mono">{s.url}</span>
              </MenuItem>
            ))}
            <MenuItem value={CUSTOM}>Another Ollama server…</MenuItem>
          </TextField>
          {sourceKey === CUSTOM && (
            <TextField
              label="Ollama URL"
              type="url"
              value={form.ollama_url}
              onChange={(e) => setForm((f) => ({ ...f, ollama_url: e.target.value }))}
              placeholder="http://192.168.1.20:11434"
              helperText="Scheme, host and port only. It must be reachable from the backend container."
              slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
            />
          )}
          <TextField
            select
            label="LM Studio / OpenAI-compatible server"
            value={openaiKey}
            onChange={(e) => chooseOpenai(e.target.value)}
            helperText="Optional, alongside Ollama. In LM Studio, open the Developer tab and start the server (or run: lms server start)."
          >
            <MenuItem value={OFF}>
              <em>Off</em>
            </MenuItem>
            {openaiSources.map((s) => (
              <MenuItem key={s.key} value={s.key}>
                {s.label} · <span className="mono">{s.url}</span>
              </MenuItem>
            ))}
            <MenuItem value={CUSTOM}>Another server (llama.cpp, vLLM…)</MenuItem>
          </TextField>
          {openaiKey === CUSTOM && (
            <TextField
              label="Base URL"
              type="url"
              value={form.openai_base_url}
              onChange={(e) => setForm((f) => ({ ...f, openai_base_url: e.target.value }))}
              placeholder="http://192.168.1.20:8080/v1"
              helperText="Up to /v1. It must be reachable from the backend container."
              slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
            />
          )}
          {syncMsg && <Alert severity={syncMsg.ok ? 'success' : 'error'}>{syncMsg.text}</Alert>}
          <Box>
            <Button type="submit" color="primary" disabled={saving}>
              {saving && <CircularProgress size={16} color="inherit" />} Connect and sync
            </Button>
          </Box>
        </Box>
        {openaiKey === FREELLMAPI && freeSrc && (
          <Box sx={{ mt: 2 }}>
            <FreeAiPanel
              source={freeSrc}
              hasKey={Boolean(status.settings.has_openai_key)}
              keyHint={status.settings.openai_key_hint}
              onSaveKey={saveFreeKey}
            />
          </Box>
        )}
      </GlassCard>

      <GlassCard title="Installed models" titleId="llm-models" subtitle={`${status.models.length} on the server`} flush>
        <MaterialReactTable table={table} />
      </GlassCard>

      <div className="split">
        <GlassCard title="Model choices" titleId="llm-choices">
          <Box component="form" onSubmit={save} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <TextField
              select
              label="Default model"
              value={form.default_model}
              onChange={(e) => setForm((f) => ({ ...f, default_model: e.target.value }))}
              helperText="Used for every task that has no model of its own"
              slotProps={{ select: { displayEmpty: true } }}
            >
              <MenuItem value="">
                <em>None chosen</em>
              </MenuItem>
              {options(form.default_model).map((m) => (
                <MenuItem key={m} value={m}>
                  {modelLabel(m, familyOf(m))}
                </MenuItem>
              ))}
            </TextField>
            {LLM_TASKS.map((task) => (
              <TextField
                key={task}
                select
                label={TASK_LABELS[task].label}
                value={form.task_models[task] ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, task_models: { ...f.task_models, [task]: e.target.value } }))}
                helperText={TASK_LABELS[task].help}
                slotProps={{ select: { displayEmpty: true } }}
              >
                <MenuItem value="">
                  <em>Use the default</em>
                </MenuItem>
                {options(form.task_models[task] ?? '').map((m) => (
                  <MenuItem key={m} value={m}>
                    {modelLabel(m, familyOf(m))}
                  </MenuItem>
                ))}
              </TextField>
            ))}
            {saveMsg && <Alert severity={saveMsg.ok ? 'success' : 'error'}>{saveMsg.text}</Alert>}
            <Box>
              <Button type="submit" color="primary" disabled={saving}>
                {saving && <CircularProgress size={16} color="inherit" />} Save
              </Button>
            </Box>
          </Box>
        </GlassCard>

        <GlassCard title="Download a model" titleId="llm-pull" subtitle="Into Ollama, from its registry. For LM Studio, download in the LM Studio app, then Sync models.">
          <Box component="form" onSubmit={startPull} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              label="Model name"
              value={pullName}
              onChange={(e) => setPullName(e.target.value)}
              placeholder="qwen2.5:7b"
              helperText="For example qwen2.5:7b or llama3.1:8b. 7–8B models want about 8 GB of free RAM."
              slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
            />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {SUGGESTED.map((s) => (
                <Button key={s} size="small" variant="outlined" onClick={() => setPullName(s)}>
                  {s}
                </Button>
              ))}
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button type="submit" color="primary" disabled={!pullName.trim() || pull?.busy}>
                <DownloadIcon /> Download
              </Button>
              {pull?.busy && (
                <Button variant="outlined" onClick={() => pullAbort.current?.abort()}>
                  Cancel
                </Button>
              )}
            </Box>
            {pull && (
              <Box aria-live="polite" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Typography variant="body2">
                  {pull.status}
                  {pct != null && ` · ${pct}%`}
                  {pull.total ? ` · ${formatGb(pull.completed ?? 0)} of ${formatGb(pull.total)}` : ''}
                </Typography>
                <LinearProgress
                  variant={pct == null && pull.busy ? 'indeterminate' : 'determinate'}
                  value={pull.done ? 100 : pct ?? 0}
                  aria-label="Download progress"
                />
                {pull.error && <Alert severity="error">{pull.error}</Alert>}
                {pull.done && <Alert severity="success">Downloaded. It now appears in the installed models.</Alert>}
              </Box>
            )}
          </Box>
        </GlassCard>
      </div>
    </div>
  );
}
