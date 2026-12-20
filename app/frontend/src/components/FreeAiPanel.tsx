/* Free cloud AI (local edition): FreeLLMAPI runs next to ShellMentor on this
 * computer and passes questions to free AI services with the learner's own free
 * accounts. This panel explains the three steps, links to its dashboard and
 * saves its unified key. The key goes to the ShellMentor server only, is stored
 * encrypted and is never shown again (just its last four characters). */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState, type FormEvent } from 'react';
import type { OllamaSource } from '../api/types';
import { CheckIcon, ExternalIcon, KeyIcon } from './icons';

type Props = {
  source: OllamaSource;
  hasKey: boolean;
  keyHint?: string;
  /** Saves the key (PUT /api/llm/settings/); rejects with a message to show. */
  onSaveKey: (key: string) => Promise<void>;
};

export const FREE_AI_PRIVACY =
  'With free cloud AI, your questions and the lines in your terminal go over the internet to the free AI services ' +
  'you add (Groq, Google Gemini, Cerebras …), under their terms. To keep everything on this computer, use Ollama instead.';

export default function FreeAiPanel({ source, hasKey, keyHint, onSaveKey }: Props) {
  const [key, setKey] = useState('');
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const dashboard = source.dashboard || 'http://localhost:3001';
  const showField = !hasKey || replacing;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await onSaveKey(key.trim());
      setKey('');
      setReplacing(false);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      component="section"
      aria-labelledby="free-ai-title"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: 2, borderRadius: 2, border: '1px solid var(--color-border)' }}
    >
      <Typography id="free-ai-title" variant="subtitle1" component="h3" sx={{ fontWeight: 700 }}>
        Free cloud AI with FreeLLMAPI
      </Typography>
      <Box component="ol" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <li>
          Open FreeLLMAPI on this computer and create its account (it stays on this computer).{' '}
          <Button size="small" variant="outlined" component="a" href={dashboard} target="_blank" rel="noopener noreferrer">
            <ExternalIcon /> Open FreeLLMAPI
          </Button>
        </li>
        <li>
          On its <strong>Keys</strong> page, add at least one free key. Groq, Google AI Studio (Gemini) and Cerebras give
          free keys after a quick sign-up; FreeLLMAPI links to each.
        </li>
        <li>Copy the <strong>unified key</strong> shown at the top of its Keys page and paste it here.</li>
      </Box>

      {showField ? (
        <Box component="form" onSubmit={save} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField
            label="FreeLLMAPI unified key"
            type="password"
            size="small"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            required
            sx={{ flex: '1 1 18rem' }}
            slotProps={{ htmlInput: { spellCheck: false, autoComplete: 'off' } }}
          />
          <Button type="submit" variant="outlined" disabled={busy || !key.trim()}>
            {busy ? <CircularProgress size={16} color="inherit" /> : <KeyIcon />} Save key
          </Button>
          {hasKey && (
            <Button variant="text" onClick={() => setReplacing(false)} disabled={busy}>
              Cancel
            </Button>
          )}
        </Box>
      ) : (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2">
            <CheckIcon /> Key saved <span className="mono">{keyHint}</span>
          </Typography>
          <Button size="small" variant="text" onClick={() => setReplacing(true)}>
            Replace key
          </Button>
        </Box>
      )}
      {saved && <Alert severity="success">Key saved. ShellMentor now asks FreeLLMAPI which free models are ready.</Alert>}
      {error && <Alert severity="error">{error}</Alert>}
      <Alert severity="info">{FREE_AI_PRIVACY}</Alert>
    </Box>
  );
}
