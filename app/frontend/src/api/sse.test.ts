import { describe, expect, it } from 'vitest';
import { createSseParser, parseSseLine } from './sse';
import type { SseEvent } from './types';

describe('parseSseLine', () => {
  it('reads a data line as JSON', () => {
    expect(parseSseLine('data: {"delta":"hi"}')).toEqual({ delta: 'hi' });
    expect(parseSseLine('data:{"done":true,"message_id":7}')).toEqual({ done: true, message_id: 7 });
  });

  it('ignores blank lines, comments and other fields', () => {
    expect(parseSseLine('')).toBeNull();
    expect(parseSseLine(': keep-alive')).toBeNull();
    expect(parseSseLine('event: message')).toBeNull();
    expect(parseSseLine('data: ')).toBeNull();
  });

  it('strips a trailing carriage return', () => {
    expect(parseSseLine('data: {"delta":"a"}\r')).toEqual({ delta: 'a' });
  });

  it('turns unreadable JSON into an error event', () => {
    expect(parseSseLine('data: {nope')).toEqual({ error: expect.any(String) });
  });
});

describe('createSseParser', () => {
  it('handles events split across chunks', () => {
    const events: SseEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push('data: {"del');
    parser.push('ta":"Hel"}\n\nda');
    parser.push('ta: {"delta":"lo"}\n\n');
    parser.push('data: {"done":true}');
    expect(events).toEqual([{ delta: 'Hel' }, { delta: 'lo' }]);
    parser.flush();
    expect(events).toEqual([{ delta: 'Hel' }, { delta: 'lo' }, { done: true }]);
  });

  it('passes error events through', () => {
    const events: SseEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push('data: {"error":"model not found"}\n\n');
    expect(events).toEqual([{ error: 'model not found' }]);
  });

  it('handles CRLF line endings and several events in one chunk', () => {
    const events: SseEvent[] = [];
    const parser = createSseParser((e) => events.push(e));
    parser.push('data: {"delta":"a"}\r\n\r\ndata: {"delta":"b"}\r\n\r\n');
    expect(events.map((e) => e.delta)).toEqual(['a', 'b']);
  });
});
