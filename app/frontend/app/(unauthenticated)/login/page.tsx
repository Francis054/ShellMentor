import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router';
import { api, ApiError, ensureCsrf, messageOf } from '@/src/api/client';
import type { User } from '@/src/api/types';
import { safeNext } from '../../loaders/auth';
import StandalonePage from '../../StandalonePage';

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);

  useEffect(() => {
    document.title = 'Sign in · ShellMentor';
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await ensureCsrf();
      await api.post<User>('/api/auth/login/', { email: email.trim(), password });
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err : messageOf(err));
      setBusy(false);
    }
  };

  const fieldError = (name: string) => (error instanceof ApiError ? error.field(name) : undefined);
  const general = error instanceof ApiError ? (error.fieldErrors.email || error.fieldErrors.password ? null : error.detail) : error;

  return (
    <StandalonePage title="Sign in" lead="Akwaaba. Sign in to continue your training.">
      <Box component="form" onSubmit={onSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {general && <Alert severity="error">{general}</Alert>}
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={Boolean(fieldError('email'))}
          helperText={fieldError('email')}
          autoFocus
        />
        <TextField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={Boolean(fieldError('password'))}
          helperText={fieldError('password')}
        />
        <Button type="submit" color="primary" disabled={busy || !email || !password} sx={{ alignSelf: 'stretch', py: 1.25 }}>
          {busy && <CircularProgress size={16} color="inherit" />} Sign in
        </Button>
      </Box>
      <Typography variant="body2">
        New here? <RouterLink to="/signup">Create an account</RouterLink>
      </Typography>
    </StandalonePage>
  );
}
