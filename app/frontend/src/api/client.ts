/* The fetch wrapper every page uses.
 *
 * Session cookie auth on the same origin; every non-GET request carries
 * X-CSRFToken from the __Host-csrftoken cookie (GET /api/auth/csrf/ sets it).
 * Errors come back as a typed ApiError built from DRF's {"detail"} or field
 * error bodies. */
import { createSseParser } from './sse';
import type { SseEvent } from './types';

export const CSRF_COOKIE = '__Host-csrftoken';

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly fieldErrors: Record<string, string[]>;

  constructor(status: number, detail: string, fieldErrors: Record<string, string[]> = {}) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
  }

  /** First message for one field, for helper text under an input. */
  field(name: string): string | undefined {
    return this.fieldErrors[name]?.[0];
  }
}

export function readCookie(name: string, cookieString: string = document.cookie): string | null {
  for (const part of cookieString.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) {
      const value = part.slice(eq + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export const csrfToken = (): string | null => readCookie(CSRF_COOKIE);

const STATUS_TEXT: Record<number, string> = {
  400: 'The request was not valid.',
  401: 'Please sign in.',
  403: 'You do not have permission to do that.',
  404: 'Not found.',
  409: 'That conflicts with something that already exists.',
  429: 'Too many requests. Wait a moment and try again.',
  500: 'The server hit an error.',
  502: 'The server is not reachable.',
  503: 'The service is unavailable right now.',
  504: 'The server took too long to answer.',
};

const asMessages = (value: unknown): string[] => {
  if (Array.isArray(value)) return value.map((v) => (typeof v === 'string' ? v : JSON.stringify(v)));
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') return [JSON.stringify(value)];
  return [];
};

/** Map a parsed error body (or nothing) to an ApiError. Exported for tests. */
export function errorFromBody(status: number, body: unknown, statusText = ''): ApiError {
  const fallback = STATUS_TEXT[status] || statusText || `Request failed (${status}).`;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    if (typeof record.detail === 'string') return new ApiError(status, record.detail);
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, value] of Object.entries(record)) {
      const messages = asMessages(value);
      if (messages.length) fieldErrors[key] = messages;
    }
    const general = fieldErrors.non_field_errors ?? fieldErrors.error;
    const keys = Object.keys(fieldErrors);
    if (general) return new ApiError(status, general.join(' '), fieldErrors);
    if (keys.length) {
      const summary = keys.map((k) => `${k.replace(/_/g, ' ')}: ${fieldErrors[k].join(' ')}`).join(' ');
      return new ApiError(status, summary, fieldErrors);
    }
  }
  if (Array.isArray(body) && body.length) return new ApiError(status, asMessages(body).join(' '));
  if (typeof body === 'string' && body.trim() && body.length < 300 && !body.trim().startsWith('<')) {
    return new ApiError(status, body.trim());
  }
  return new ApiError(status, fallback);
}

export async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  const text = await res.text().catch(() => '');
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return errorFromBody(res.status, body, res.statusText);
}

/** A network failure (backend down, offline) as an ApiError with status 0. */
const networkError = (err: unknown): ApiError => {
  if (err instanceof DOMException && err.name === 'AbortError') throw err;
  return new ApiError(0, 'Could not reach the server. Check that the backend is running.');
};

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
  accept?: string;
}

function buildInit(method: Method, { body, signal, accept }: RequestOptions): RequestInit {
  const h: Record<string, string> = { Accept: accept ?? 'application/json' };
  if (method !== 'GET') {
    const token = csrfToken();
    if (token) h['X-CSRFToken'] = token;
  }
  if (body !== undefined) h['Content-Type'] = 'application/json';
  return {
    method,
    credentials: 'same-origin',
    headers: h,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  };
}

export async function request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, buildInit(method, options));
  } catch (err) {
    throw networkError(err);
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(res.status, 'The server sent an answer that is not JSON. Is the API running behind nginx?');
  }
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, { signal }),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) => request<T>('POST', path, { body, signal }),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, { body }),
  del: <T = void>(path: string) => request<T>('DELETE', path),
};

/** GET that answers null on 404, for "the latest X, if there is one". */
export async function getOrNull<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  try {
    return await api.get<T>(path, signal);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

let csrfPromise: Promise<void> | null = null;

/** Make sure the CSRF cookie exists; called once at start-up by the loaders. */
export function ensureCsrf(): Promise<void> {
  if (csrfToken()) return Promise.resolve();
  if (!csrfPromise) {
    csrfPromise = request<void>('GET', '/api/auth/csrf/').catch((err) => {
      csrfPromise = null;
      throw err;
    });
  }
  return csrfPromise;
}

/**
 * POST to a streaming endpoint and hand every `data:` event to onEvent.
 * Resolves when the stream ends; rejects with ApiError on a non-2xx answer.
 * An `{"error"}` event is passed through to onEvent, not thrown.
 */
export async function sse(
  url: string,
  body: unknown,
  onEvent: (event: SseEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, buildInit('POST', { body: body ?? {}, signal, accept: 'text/event-stream' }));
  } catch (err) {
    throw networkError(err);
  }
  if (!res.ok) throw await toApiError(res);
  const parser = createSseParser(onEvent);
  if (!res.body) {
    parser.push(await res.text());
    parser.flush();
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.flush();
  } finally {
    reader.releaseLock();
  }
}

/** A message for any thrown value, for an Alert. */
export function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.detail;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}
