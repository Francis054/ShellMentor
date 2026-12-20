import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, csrfToken, errorFromBody, getOrNull, readCookie, sse, toApiError } from './client';
import type { SseEvent } from './types';

const clearCookies = () => {
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim();
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
};

afterEach(() => {
  vi.restoreAllMocks();
  clearCookies();
});

describe('readCookie / csrfToken', () => {
  it('finds a cookie among others', () => {
    expect(readCookie('__Host-csrftoken', 'a=1; __Host-csrftoken=abc123; b=2')).toBe('abc123');
  });

  it('does not match on a prefix or suffix of another name', () => {
    expect(readCookie('csrftoken', 'x_csrftoken=no; csrftoken_old=no')).toBeNull();
  });

  it('decodes values and keeps "=" inside them', () => {
    expect(readCookie('t', 't=a%20b==')).toBe('a b==');
  });

  it('reads the CSRF token from document.cookie', () => {
    expect(csrfToken()).toBeNull();
    // jsdom refuses a __Host- cookie on its http test origin, so stub the jar
    vi.spyOn(document, 'cookie', 'get').mockReturnValue('other=1; __Host-csrftoken=tok42');
    expect(csrfToken()).toBe('tok42');
  });
});

describe('errorFromBody', () => {
  it('uses DRF detail', () => {
    const err = errorFromBody(403, { detail: 'Authentication credentials were not provided.' });
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(403);
    expect(err.detail).toBe('Authentication credentials were not provided.');
  });

  it('collects field errors and summarises them', () => {
    const err = errorFromBody(400, { email: ['Enter a valid email address.'], password: ['Too short.'] });
    expect(err.field('email')).toBe('Enter a valid email address.');
    expect(err.field('password')).toBe('Too short.');
    expect(err.detail).toContain('email: Enter a valid email address.');
  });

  it('prefers non_field_errors as the message', () => {
    const err = errorFromBody(400, { non_field_errors: ['Wrong email or password.'] });
    expect(err.detail).toBe('Wrong email or password.');
  });

  it('falls back to a status message for an HTML or empty body', () => {
    expect(errorFromBody(502, '<html>Bad gateway</html>').detail).toBe('The server is not reachable.');
    expect(errorFromBody(500, null).detail).toBe('The server hit an error.');
    expect(errorFromBody(418, null, "I'm a teapot").detail).toBe("I'm a teapot");
  });
});

describe('toApiError and request', () => {
  it('maps a JSON error response', async () => {
    const res = new Response(JSON.stringify({ detail: 'Not found.' }), { status: 404 });
    const err = await toApiError(res);
    expect(err.status).toBe(404);
    expect(err.detail).toBe('Not found.');
  });

  it('sends the CSRF header and same-origin credentials on writes', async () => {
    vi.spyOn(document, 'cookie', 'get').mockReturnValue('__Host-csrftoken=tok');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: 1 }), { status: 200 }));
    await api.post('/api/x/', { a: 1 });
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.credentials).toBe('same-origin');
    expect((init?.headers as Record<string, string>)['X-CSRFToken']).toBe('tok');
    expect(init?.body).toBe('{"a":1}');
  });

  it('does not send the CSRF header on GET', async () => {
    vi.spyOn(document, 'cookie', 'get').mockReturnValue('__Host-csrftoken=tok');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }));
    await api.get('/api/x/');
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-CSRFToken']).toBeUndefined();
  });

  it('throws ApiError on failure and maps a network error to status 0', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{"detail":"Nope"}', { status: 403 }));
    await expect(api.get('/api/x/')).rejects.toMatchObject({ status: 403, detail: 'Nope' });
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(api.get('/api/x/')).rejects.toMatchObject({ status: 0 });
  });

  it('getOrNull answers null on 404 only', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{"detail":"Not found."}', { status: 404 }));
    await expect(getOrNull('/api/x/')).resolves.toBeNull();
  });
});

describe('sse', () => {
  it('streams events from a ReadableStream', async () => {
    const encoder = new TextEncoder();
    const chunks = ['data: {"delta":"Ak', 'waaba"}\n\n', 'data: {"done":true}\n\n'];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
        controller.close();
      },
    });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    const events: SseEvent[] = [];
    await sse('/api/tutor/sessions/1/ask/', { content: 'hi', mode: 'hint' }, (e) => events.push(e));
    expect(events).toEqual([{ delta: 'Akwaaba' }, { done: true }]);
  });

  it('rejects with ApiError when the stream cannot start', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{"detail":"No model chosen."}', { status: 409 }));
    await expect(sse('/api/x/', {}, () => undefined)).rejects.toMatchObject({ status: 409, detail: 'No model chosen.' });
  });
});
