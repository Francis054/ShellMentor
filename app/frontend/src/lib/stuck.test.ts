import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { countErrors, useStuckDetector } from './stuck';

describe('countErrors', () => {
  it('counts lines with common failure messages', () => {
    const out = 'bash: sqlmapp: command not found\ncurl: (7) Failed to connect to dvwa port 8080\nok\ncat: x: No such file or directory';
    expect(countErrors(out)).toBe(3);
    expect(countErrors('PORT     STATE SERVICE\n3000/tcp open  ppp')).toBe(0);
  });
});

describe('useStuckDetector', () => {
  it('fires after repeated errors and after two wrong answers, and progress resets errors', () => {
    const { result } = renderHook(() => useStuckDetector({ active: false }));
    act(() => result.current.onOutput('x: command not found\ny: command not found'));
    expect(result.current.event).toBeNull();
    act(() => result.current.onProgress());
    act(() => result.current.onOutput('z: command not found'));
    expect(result.current.event).toBeNull();
    act(() => result.current.onOutput('a: command not found\nb: Permission denied'));
    expect(result.current.event?.seq).toBe(1);
    act(() => result.current.onWrongAnswer('ip', 'Which IP?'));
    act(() => result.current.onWrongAnswer('ip', 'Which IP?'));
    expect(result.current.event).toEqual({ seq: 2, reason: 'two wrong answers to "Which IP?"' });
  });
});
