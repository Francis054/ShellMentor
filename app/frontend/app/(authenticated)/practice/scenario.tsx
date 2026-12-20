/* A SOC or GRC practice scenario: brief, then each task with its alert or
 * context and a form built from its fields; submit marks every task. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useLoaderData } from 'react-router';
import { api, messageOf } from '@/src/api/client';
import type { ScenarioAnswers, ScenarioField, ScenarioResult, ScenarioTask } from '@/src/api/types';
import { ArrowLeftIcon } from '@/src/components/icons';
import Markdown from '@/src/components/Markdown';
import TutorPanel from '@/src/components/TutorPanel';
import { Badge, GlassCard, PageHeader } from '@/src/components/ui';
import type { scenarioLoader } from '../../loaders/data';

function Field({ field, value, onChange, disabled, id }: { field: ScenarioField; value: string | number | undefined; onChange: (v: string | number) => void; disabled: boolean; id: string }) {
  if (field.type === 'choice') {
    return (
      <TextField select id={id} label={field.label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        {(field.options ?? []).map((o) => (
          <MenuItem key={o} value={o}>
            {o}
          </MenuItem>
        ))}
      </TextField>
    );
  }
  if (field.type === 'number') {
    return (
      <TextField
        id={id}
        type="number"
        label={field.label}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        disabled={disabled}
        slotProps={{ htmlInput: { min: field.min, max: field.max } }}
        helperText={field.min != null && field.max != null ? `${field.min} to ${field.max}` : undefined}
      />
    );
  }
  return <TextField id={id} label={field.label} multiline minRows={2} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} />;
}

function formatExpected(value: unknown): string {
  if (value == null) return '—';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function TaskData({ task }: { task: ScenarioTask }) {
  const alert = task.data?.alert;
  if (alert) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          <Badge tint="red" label="Alert" />
          <Typography sx={{ fontWeight: 700, color: 'text.primary' }}>{alert.title}</Typography>
        </Box>
        <dl className="kv">
          <dt>Time</dt>
          <dd>{alert.time}</dd>
          <dt>Source</dt>
          <dd>{alert.source}</dd>
        </dl>
        <pre className="raw-log" tabIndex={0} aria-label="Raw log">
          {alert.raw_log}
        </pre>
      </Box>
    );
  }
  if (task.data?.context) {
    return (
      <Box sx={(theme) => ({ p: 2, borderRadius: '4px', backgroundColor: theme.palette.crystalline['color-surface-subtle'], borderLeft: `4px solid ${theme.palette.dhgh.gh.gold}` })}>
        <Typography variant="eyebrow">Context</Typography>
        <Markdown source={task.data.context} className="is-compact" />
      </Box>
    );
  }
  return null;
}

export default function ScenarioPage() {
  const { scenario } = useLoaderData<typeof scenarioLoader>();
  const [answers, setAnswers] = useState<ScenarioAnswers>({});
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const back = scenario.kind === 'grc' ? '/grc' : '/soc';
  const hasText = scenario.tasks.some((t) => t.fields.some((f) => f.type === 'text'));

  const setValue = (task: string, field: string, value: string | number) =>
    setAnswers((a) => ({ ...a, [task]: { ...(a[task] ?? {}), [field]: value } }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<ScenarioResult>(`/api/practice/scenarios/${encodeURIComponent(scenario.slug)}/submit/`, { answers });
      setResult(r);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <PageHeader
        eyebrow={scenario.kind === 'grc' ? 'GRC practice scenario' : 'SOC practice scenario'}
        title={scenario.title}
        lead={scenario.summary}
        actions={
          <Button variant="outlined" component={RouterLink} to={back}>
            <ArrowLeftIcon /> Back to {scenario.kind.toUpperCase()}
          </Button>
        }
      />
      <div className="with-tutor">
        <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          <GlassCard title="Brief" titleId="scenario-brief">
            <Markdown source={scenario.brief_md} />
          </GlassCard>
          {scenario.tasks.map((task, n) => {
            const key = String(task.id);
            const r = result?.results.find((x) => String(x.task) === key);
            return (
              <GlassCard
                key={key}
                title={`Task ${n + 1}: ${task.title}`}
                titleId={`task-${key}`}
                actions={r ? <Badge tint={r.score >= r.max ? 'mint' : r.score > 0 ? 'amber' : 'red'} label={`${r.score}/${r.max}`} /> : null}
                bodySx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
              >
                {task.prompt && <Markdown source={task.prompt} className="is-compact" />}
                <TaskData task={task} />
                {task.fields.map((f) => (
                  <Field
                    key={f.name}
                    id={`f-${key}-${f.name}`}
                    field={f}
                    value={answers[key]?.[f.name]}
                    onChange={(v) => setValue(key, f.name, v)}
                    disabled={busy || Boolean(result)}
                  />
                ))}
                {r && (
                  <Alert severity={r.score >= r.max ? 'success' : r.score > 0 ? 'warning' : 'error'}>
                    {r.feedback && <Box sx={{ mb: 1 }}>{r.feedback}</Box>}
                    {Object.keys(r.expected ?? {}).length > 0 && (
                      <>
                        <strong>Expected answers</strong>
                        <dl className="kv" style={{ marginTop: 4 }}>
                          {Object.entries(r.expected).map(([k, v]) => (
                            <Box key={k} sx={{ display: 'contents' }}>
                              <dt>{task.fields.find((f) => f.name === k)?.label ?? k}</dt>
                              <dd>{formatExpected(v)}</dd>
                            </Box>
                          ))}
                        </dl>
                      </>
                    )}
                  </Alert>
                )}
              </GlassCard>
            );
          })}
          {error && <Alert severity="error">{error}</Alert>}
          {busy && (
            <Alert severity="info" icon={<CircularProgress size={18} />}>
              {hasText ? 'The AI is marking your written answers. This can take up to a minute.' : 'Marking…'}
            </Alert>
          )}
          {result && (
            <Alert severity={result.score >= result.max_score * 0.7 ? 'success' : 'warning'}>
              <strong>
                Score: {result.score} of {result.max_score}
              </strong>
              . Compare your answers with the expected ones, then ask the tutor about anything that surprised you.
            </Alert>
          )}
          <Box sx={{ display: 'flex', gap: 1 }}>
            {result ? (
              <Button
                variant="outlined"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                }}
              >
                Try again
              </Button>
            ) : (
              <Button type="submit" color="primary" disabled={busy}>
                {busy && <CircularProgress size={16} color="inherit" />} Submit for marking
              </Button>
            )}
          </Box>
        </Box>
        <div className="tutor-col">
          <TutorPanel module={scenario.kind === 'grc' ? 'grc' : 'soc'} />
        </div>
      </div>
    </div>
  );
}
