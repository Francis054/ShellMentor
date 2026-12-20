/* Notices when a learner seems stuck in a lab, so the AI coach can step in
 * with a nudge: several failing commands, two wrong answers to the same
 * objective, or a long stretch without progress. */
import { useCallback, useEffect, useRef, useState } from 'react';

export const ERROR_PATTERNS: RegExp[] = [
  /command not found/i,
  /no such file or directory/i,
  /connection refused/i,
  /permission denied/i,
  /could not resolve host/i,
  /failed to connect/i,
  /(unrecognized|invalid|unknown) option/i,
  /do(es)? not (appear to be|seem to be) injectable/i,
  /0 hosts up/i,
  /syntax error/i,
];

/** How many error messages a chunk of terminal output contains. */
export function countErrors(text: string): number {
  let n = 0;
  for (const line of text.split(/\r?\n/)) if (ERROR_PATTERNS.some((re) => re.test(line))) n++;
  return n;
}

export interface StuckEvent {
  seq: number;
  reason: string;
}

export const ERRORS_BEFORE_HELP = 3;
export const WRONG_BEFORE_HELP = 2;

export function useStuckDetector({ active, idleMs = 8 * 60_000 }: { active: boolean; idleMs?: number }) {
  const [event, setEvent] = useState<StuckEvent | null>(null);
  const errors = useRef(0);
  const wrong = useRef(new Map<string, number>());
  const lastProgress = useRef(Date.now());

  const fire = useCallback((reason: string) => {
    errors.current = 0;
    lastProgress.current = Date.now();
    setEvent((e) => ({ seq: (e?.seq ?? 0) + 1, reason }));
  }, []);

  const onOutput = useCallback(
    (text: string) => {
      errors.current += countErrors(text);
      if (errors.current >= ERRORS_BEFORE_HELP) fire('several commands in a row ended in errors');
    },
    [fire],
  );

  const onWrongAnswer = useCallback(
    (key: string, prompt: string) => {
      const n = (wrong.current.get(key) ?? 0) + 1;
      wrong.current.set(key, n);
      if (n === WRONG_BEFORE_HELP) fire(`two wrong answers to "${prompt}"`);
    },
    [fire],
  );

  const onProgress = useCallback(() => {
    errors.current = 0;
    lastProgress.current = Date.now();
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    lastProgress.current = Date.now();
    const t = window.setInterval(() => {
      if (Date.now() - lastProgress.current > idleMs) fire('no progress for a while');
    }, 30_000);
    return () => window.clearInterval(t);
  }, [active, idleMs, fire]);

  return { event, onOutput, onWrongAnswer, onProgress };
}
