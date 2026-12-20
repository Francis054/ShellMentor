import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
import { api, ApiError, ensureCsrf, messageOf } from '@/src/api/client';
import type { Level, SignupBody, User } from '@/src/api/types';
import StandalonePage from '../../StandalonePage';

const LEVELS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Beginner: new to security' },
  { value: 'intermediate', label: 'Intermediate: I know the basics' },
  { value: 'advanced', label: 'Advanced: I work in the field' },
];

export default function SignupPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [level, setLevel] = useState<Level>('beginner');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | string | null>(null);

  useEffect(() => {
    document.title = 'Create an account · ShellMentor';
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accepted) {
      setError('Please confirm you will only test systems you own or are authorised to test.');
      return;
    }
    setBusy(true);
    setError(null);
    const body: SignupBody = { email: email.trim(), full_name: fullName.trim(), password, level, accepted_terms: true };
    try {
      await ensureCsrf();
      await api.post<User>('/api/auth/signup/', body);
      navigate('/setup', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err : messageOf(err));
      setBusy(false);
    }
  };

  const fieldError = (name: string) => (error instanceof ApiError ? error.field(name) : undefined);
  const known = ['email', 'full_name', 'password', 'level', 'accepted_terms'];
  const general =
    error instanceof ApiError ? (Object.keys(error.fieldErrors).some((k) => known.includes(k)) ? null : error.detail) : error;

  return (
    <StandalonePage title="Create your account" lead="Learn to attack, defend and govern, with a local AI tutor at your side." wide>
      <Box component="form" onSubmit={onSubmit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {general && <Alert severity="error">{general}</Alert>}
        <TextField
          label="Full name"
          name="full_name"
          autoComplete="name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={Boolean(fieldError('full_name'))}
          helperText={fieldError('full_name')}
          autoFocus
        />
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
        />
        <TextField
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={Boolean(fieldError('password'))}
          helperText={fieldError('password') ?? 'At least 10 characters. A passphrase is easier to remember.'}
        />
        <TextField
          select
          label="Your level"
          name="level"
          value={level}
          onChange={(e) => setLevel(e.target.value as Level)}
          error={Boolean(fieldError('level'))}
          helperText={fieldError('level') ?? 'The tutor pitches its answers at this level.'}
        >
          {LEVELS.map((l) => (
            <MenuItem key={l.value} value={l.value}>
              {l.label}
            </MenuItem>
          ))}
        </TextField>

        <Alert severity="warning" icon={false}>
          <strong>Ethics first.</strong> Breaking into a system without permission is a crime under Ghana's Cybersecurity
          Act, 2020 (Act 1038) and the Electronic Transactions Act, 2008 (Act 772). Everything you practise here runs in
          an isolated lab. Use these skills only where you have written permission.
        </Alert>
        <Box>
          <FormControlLabel
            control={
              <Checkbox
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                name="accepted_terms"
                required
                slotProps={{ input: { 'aria-describedby': 'terms-help' } }}
              />
            }
            label="I will use these skills only on systems I own or am authorised to test"
          />
          <FormHelperText id="terms-help" error={Boolean(fieldError('accepted_terms'))}>
            {fieldError('accepted_terms') ?? 'Required.'}
          </FormHelperText>
        </Box>
        <Button
          type="submit"
          color="primary"
          disabled={busy || !accepted || !email || !password || !fullName}
          sx={{ alignSelf: 'stretch', py: 1.25 }}
        >
          {busy && <CircularProgress size={16} color="inherit" />} Create account
        </Button>
      </Box>
      <Typography variant="body2">
        Already have an account? <RouterLink to="/login">Sign in</RouterLink>
      </Typography>
    </StandalonePage>
  );
}
