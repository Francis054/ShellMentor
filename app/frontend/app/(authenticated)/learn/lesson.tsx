import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useLoaderData, useRevalidator } from 'react-router';
import { api, messageOf } from '@/src/api/client';
import type { QuizAnswers, QuizQuestion, QuizResult } from '@/src/api/types';
import { ArrowLeftIcon, CheckIcon, ClockIcon, PlayIcon } from '@/src/components/icons';
import Markdown from '@/src/components/Markdown';
import TutorPanel from '@/src/components/TutorPanel';
import { Badge, GlassCard, GoldButton, PageHeader } from '@/src/components/ui';
import { MODULE_LABELS, MODULE_ROUTES } from '@/src/lib/format';
import type { lessonLoader } from '../../loaders/data';

function Quiz({ slug, questions, onDone }: { slug: string; questions: QuizQuestion[]; onDone: () => void }) {
  const [answers, setAnswers] = useState<QuizAnswers>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasShort = questions.some((q) => q.kind === 'short');

  useEffect(() => {
    setAnswers({});
    setResult(null);
    setError(null);
  }, [slug]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<QuizResult>(`/api/learning/lessons/${encodeURIComponent(slug)}/quiz/`, { answers });
      setResult(r);
      onDone();
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const resultFor = (q: QuizQuestion) => result?.results.find((r) => String(r.question) === String(q.id));
  const unanswered = questions.filter((q) => answers[String(q.id)] === undefined || answers[String(q.id)] === '').length;

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {questions.map((q, n) => {
        const key = String(q.id);
        const r = resultFor(q);
        return (
          <Box key={key} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {q.kind === 'mcq' ? (
              <FormControl component="fieldset" disabled={busy || Boolean(result)}>
                <FormLabel component="legend" sx={{ mb: 1, textTransform: 'none', letterSpacing: 0, fontSize: 15, fontWeight: 700 }}>
                  {n + 1}. {q.prompt}
                </FormLabel>
                <RadioGroup
                  name={`q-${key}`}
                  value={answers[key] === undefined ? '' : String(answers[key])}
                  onChange={(e) => setAnswers((a) => ({ ...a, [key]: Number(e.target.value) }))}
                >
                  {(q.choices ?? []).map((choice, i) => (
                    <FormControlLabel key={i} value={String(i)} control={<Radio />} label={choice} />
                  ))}
                </RadioGroup>
              </FormControl>
            ) : (
              <TextField
                label={`${n + 1}. ${q.prompt}`}
                multiline
                minRows={3}
                value={(answers[key] as string | undefined) ?? ''}
                onChange={(e) => setAnswers((a) => ({ ...a, [key]: e.target.value }))}
                disabled={busy || Boolean(result)}
                slotProps={{ inputLabel: { sx: { textTransform: 'none', letterSpacing: 0, fontSize: 15 } } }}
              />
            )}
            {r && (
              <Alert severity={r.correct ? 'success' : r.score > 0 ? 'warning' : 'error'}>
                <strong>
                  {r.correct ? 'Correct' : r.score > 0 ? 'Partly right' : 'Not quite'} · {r.score}/{r.max}
                </strong>
                {r.feedback && <Box sx={{ mt: 0.5 }}>{r.feedback}</Box>}
                {r.explanation && (
                  <Box sx={{ mt: 0.5 }}>
                    <Markdown source={r.explanation} className="is-compact" />
                  </Box>
                )}
              </Alert>
            )}
          </Box>
        );
      })}

      {error && <Alert severity="error">{error}</Alert>}
      {busy && (
        <Alert severity="info" icon={<CircularProgress size={18} />}>
          {hasShort ? 'The AI is marking your short answers. This can take up to a minute.' : 'Marking your answers…'}
        </Alert>
      )}
      {result && (
        <Alert severity={result.passed ? 'success' : 'warning'}>
          <strong>
            {result.passed ? 'Passed' : 'Not passed yet'}: {result.score} of {result.max_score}
          </strong>
          {result.passed ? ' Well done. This lesson now counts as complete.' : ' Read the feedback, ask the tutor, and try again.'}
        </Alert>
      )}
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        {result ? (
          <Button variant="outlined" onClick={() => { setResult(null); setAnswers({}); }}>
            Try the quiz again
          </Button>
        ) : (
          <Button type="submit" color="primary" disabled={busy || unanswered > 0}>
            {busy && <CircularProgress size={16} color="inherit" />} Submit answers
          </Button>
        )}
        {!result && unanswered > 0 && (
          <Typography variant="caption">{unanswered} question{unanswered === 1 ? '' : 's'} left to answer</Typography>
        )}
      </Box>
    </Box>
  );
}

export default function LessonPage() {
  const { lesson, track } = useLoaderData<typeof lessonLoader>();
  const revalidator = useRevalidator();
  const lessons = [...(track?.lessons ?? [])].sort((a, b) => a.order - b.order);
  const index = lessons.findIndex((l) => l.slug === lesson.slug);
  const next = index >= 0 ? lessons[index + 1] : undefined;

  return (
    <div className="screen">
      <PageHeader
        eyebrow={`${MODULE_LABELS[lesson.module] ?? lesson.module}${track ? ` · ${track.title}` : ''}`}
        title={lesson.title}
        lead={
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, '& svg': { width: 16, height: 16 } }}>
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <ClockIcon /> {lesson.minutes} min
            </Box>
            {lesson.completed && <Badge tint="mint" label="Completed" />}
            {lesson.best_score != null && <Badge tint="indigo" label={`Best score ${lesson.best_score}`} />}
          </Box>
        }
        actions={
          <Button variant="outlined" component={RouterLink} to={MODULE_ROUTES[lesson.module] ?? '/learn'}>
            <ArrowLeftIcon /> {MODULE_LABELS[lesson.module] ?? 'Back'}
          </Button>
        }
      />

      <div className="with-tutor">
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          {lesson.objectives.length > 0 && (
            <GlassCard title="What you will learn" titleId="lesson-objectives">
              <ul className="objectives">
                {lesson.objectives.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </GlassCard>
          )}
          <GlassCard component="article">
            <Markdown source={lesson.body_md} />
          </GlassCard>
          {lesson.try_it && (
            <Alert
              severity="success"
              icon={<PlayIcon />}
              action={
                <GoldButton component={RouterLink} to={lesson.try_it.route}>
                  {lesson.try_it.label || 'Try it'}
                </GoldButton>
              }
              sx={{ alignItems: 'center' }}
            >
              <strong>Try it.</strong> Practise this lesson hands-on in the lab.
            </Alert>
          )}
          {lesson.quiz.length > 0 && (
            <GlassCard title="Check your understanding" titleId="lesson-quiz" subtitle={`${lesson.quiz.length} questions`}>
              <Quiz slug={lesson.slug} questions={lesson.quiz} onDone={() => revalidator.revalidate()} />
            </GlassCard>
          )}
          {next && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button color="primary" component={RouterLink} to={`/learn/${encodeURIComponent(next.slug)}`}>
                Next lesson: {next.title} {next.completed && <CheckIcon />}
              </Button>
            </Box>
          )}
        </Box>
        <div className="tutor-col">
          <TutorPanel module={lesson.module} lesson={lesson.slug} />
        </div>
      </div>
    </div>
  );
}
