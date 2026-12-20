/* "Use an AI service with your own API key": pick the service, paste the key,
 * check it (the server lists the models that key can use), pick a model and
 * save. The key goes to the ShellMentor server only, is stored encrypted and is
 * never shown again (just its last four characters). */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useState } from 'react';
import { api, ApiError, messageOf } from '../api/client';
import type { ApiProvider, User } from '../api/types';
import { API_PROVIDERS } from '../lib/apikeys';
import { CheckIcon, KeyIcon, RefreshIcon } from './icons';
import { GoldButton } from './ui';

function fieldError(err: unknown): string {
  if (err instanceof ApiError) {
    for (const k of ['api_key', 'base_url', 'model', 'provider', 'non_field_errors']) {
      const m = err.field(k);
      if (m) return m;
    }
  }
  return messageOf(err);
}

export default function ApiKeyPanel({ user, onSaved }: { user: User; onSaved: (u: User) => void }) {
  const saved = user.api;
  const [provider, setProvider] = useState<ApiProvider>(saved?.provider ?? 'openai');
  const [baseUrl, setBaseUrl] = useState(saved?.base_url ?? '');
  const [key, setKey] = useState('');
  const [models, setModels] = useState<string[] | null>(null);
  const [model, setModel] = useState(saved?.model ?? '');
  const [busy, setBusy] = useState<'check' | 'save' | 'test' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<{ text: string; ms: number } | null>(null);
  const p = API_PROVIDERS[provider];
  const sameAsSaved = saved != null && saved.provider === provider && (provider !== 'custom' || saved.base_url === baseUrl.trim().replace(/\/+$/, ''));
  const body = () => ({ provider, base_url: provider === 'custom' ? baseUrl.trim() : '', api_key: key.trim(), model: model.trim() });

  const choose = (next: ApiProvider) => {
    setProvider(next);
    setModels(null);
    setModel(saved?.provider === next ? saved.model : '');
    setError(null);
    setTest(null);
  };

  const check = async () => {
    setBusy('check');
    setError(null);
    try {
      const res = await api.post<{ models: string[] }>('/api/auth/apikey/models/', body());
      setModels(res.models);
      if (!res.models.includes(model)) setModel(res.models[0] ?? '');
    } catch (err) {
      setError(fieldError(err));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    setBusy('save');
    setError(null);
    try {
      const u = await api.put<User>('/api/auth/apikey/', body());
      setKey('');
      setBusy('test');
      try {
        setTest(await api.post<{ text: string; ms: number }>('/api/auth/apikey/test/'));
      } catch (err) {
        setError(`Saved, but the test answer failed: ${fieldError(err)}`);
      }
      onSaved(u);
    } catch (err) {
      setError(fieldError(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('remove');
    setError(null);
    try {
      onSaved(await api.del<User>('/api/auth/apikey/'));
      setModels(null);
      setModel('');
      setTest(null);
    } catch (err) {
      setError(fieldError(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    // a section, not a <form>: it sits inside the setup page's own form, and forms must not nest
    <Box role="group" aria-label="Your API key" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {saved && (
        <Alert severity="success" icon={<CheckIcon />}>
          Using your <strong>{saved.label}</strong> key ({saved.key_hint}) with <code>{saved.model}</code>.{' '}
          <Button size="small" variant="text" onClick={() => void remove()} disabled={busy != null}>
            Remove my key
          </Button>
        </Alert>
      )}
      <TextField select label="AI service" value={provider} onChange={(e) => choose(e.target.value as ApiProvider)}>
        {(Object.keys(API_PROVIDERS) as ApiProvider[]).map((k) => (
          <MenuItem key={k} value={k}>
            {API_PROVIDERS[k].label}
          </MenuItem>
        ))}
      </TextField>
      {provider === 'custom' && (
        <TextField
          label="Service address (OpenAI-compatible)"
          placeholder="https://api.example.com/v1"
          value={baseUrl}
          onChange={(e) => setBaseUrl(e.target.value)}
          helperText="https only, on the public internet."
          slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', inputMode: 'url' } }}
        />
      )}
      <TextField
        label={sameAsSaved ? 'API key (leave empty to keep your saved key)' : 'API key'}
        type="password"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault(); // not the page's own form
            void check();
          }
        }}
        helperText={
          p.keysUrl ? (
            <>
              Get one from{' '}
              <a href={p.keysUrl} target="_blank" rel="noreferrer noopener">
                {p.label}
              </a>
              . {p.note}
            </>
          ) : (
            p.note
          )
        }
        slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off', 'data-lpignore': 'true' } }}
      />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button type="button" onClick={() => void check()} color="primary" disabled={busy != null || (!key.trim() && !sameAsSaved) || (provider === 'custom' && !baseUrl.trim())}>
          {busy === 'check' ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />} Check key and list models
        </Button>
      </Box>
      {models && (
        <>
          <TextField
            select={models.length > 0}
            label="Model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            helperText={models.length ? `${models.length} models available to this key. ${p.modelTip}` : 'Type the model name.'}
          >
            {models.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
              </MenuItem>
            ))}
          </TextField>
          <Alert severity="info">
            Your questions, lesson text and recent terminal lines go to <strong>{p.label}</strong> under your account, and
            their charges apply. ShellMentor stores your key encrypted and only ever shows its last four characters.
          </Alert>
          <Box>
            <GoldButton onClick={() => void save()} disabled={busy != null || !model.trim()}>
              {busy === 'save' || busy === 'test' ? <CircularProgress size={16} color="inherit" /> : <KeyIcon />} Save and use this
            </GoldButton>
          </Box>
        </>
      )}
      {test && (
        <Alert severity="success">
          {p.label} answered in {(test.ms / 1000).toFixed(1)} s: “{test.text}”
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Box>
  );
}
