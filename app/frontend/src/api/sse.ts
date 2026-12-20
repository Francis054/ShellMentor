/* A line parser for the API's text/event-stream answers.
 *
 * Each event is one `data: <json>` line followed by a blank line. Chunks from
 * a ReadableStream split anywhere, so the parser keeps the unfinished tail of
 * the last line in a buffer until the next chunk (or flush) completes it. */
import type { SseEvent } from './types';

export interface SseParser {
  push(chunk: string): void;
  flush(): void;
}

export function parseSseLine(line: string): SseEvent | null {
  const trimmed = line.replace(/\r$/, '');
  if (!trimmed.startsWith('data:')) return null; // blank, comment (":"), event:, id:
  const payload = trimmed.slice(5).trim();
  if (!payload) return null;
  try {
    const parsed: unknown = JSON.parse(payload);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as SseEvent;
    return null;
  } catch {
    return { error: 'The server sent an event that could not be read.' };
  }
}

export function createSseParser(onEvent: (event: SseEvent) => void): SseParser {
  let buffer = '';
  const drain = (final: boolean) => {
    const lines = buffer.split('\n');
    buffer = final ? '' : (lines.pop() ?? '');
    for (const line of lines) {
      const event = parseSseLine(line);
      if (event) onEvent(event);
    }
  };
  return {
    push(chunk: string) {
      buffer += chunk;
      drain(false);
    },
    flush() {
      if (buffer) {
        buffer += '\n';
        drain(true);
      }
    },
  };
}
