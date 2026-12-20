/* The learner's own AI: Ollama or LM Studio running on *their* computer.
 *
 * The browser talks to it directly (the backend never does), so it works when
 * the app is hosted elsewhere. Browsers treat http://localhost as a secure
 * origin, so an HTTPS page may call it; the model server must allow this
 * site's origin (CORS): Ollama allows https://localhost by default, LM Studio
 * needs "Enable CORS". The backend builds every prompt, so the same rules
 * (ethics, fencing of untrusted text) apply whichever model answers. */

export type Provider = 'ollama' | 'lmstudio';

export interface LocalAi {
  provider: Provider;
  base_url: string;
  model: string;
}

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LocalModel {
  name: string;
  size?: number;
  detail?: string;
}

export const PROVIDERS: Record<Provider, { label: string; defaultUrl: string; install: string }> = {
  ollama: { label: 'Ollama', defaultUrl: 'http://localhost:11434', install: 'https://ollama.com/download' },
  lmstudio: { label: 'LM Studio', defaultUrl: 'http://localhost:1234', install: 'https://lmstudio.ai/download' },
};

/** Small models that run on an ordinary laptop, for the Ollama download button. */
export const STARTER_MODELS = [
  { name: 'qwen2.5:3b', note: '1.9 GB · fast on most laptops' },
  { name: 'llama3.2:3b', note: '2.0 GB · fast on most laptops' },
  { name: 'qwen2.5:7b', note: '4.7 GB · better answers, needs ~8 GB RAM' },
];

export class LocalAiError extends Error {
  readonly kind: 'unreachable' | 'http' | 'model';
  constructor(kind: 'unreachable' | 'http' | 'model', message: string) {
    super(message);
    this.name = 'LocalAiError';
    this.kind = kind;
  }
}

/** Server root without a trailing slash (and without /v1 for LM Studio). */
export function rootUrl(provider: Provider, base: string): string {
  let url = base.trim().replace(/\/+$/, '');
  if (provider === 'lmstudio') url = url.replace(/\/v1$/, '');
  return url;
}

async function call(url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, credentials: 'omit', cache: 'no-store' });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new LocalAiError('unreachable', 'Could not reach your model server.');
  }
  if (!res.ok) {
    let detail = '';
    try {
      const body: unknown = await res.json();
      if (body && typeof body === 'object') {
        const e = (body as { error?: unknown }).error;
        detail = typeof e === 'string' ? e : e && typeof e === 'object' ? String((e as { message?: unknown }).message ?? '') : '';
      }
    } catch {
      /* not JSON */
    }
    throw new LocalAiError(res.status === 404 ? 'model' : 'http', detail || `Your model server answered ${res.status}.`);
  }
  return res;
}

export async function listLocalModels(provider: Provider, base: string, signal?: AbortSignal): Promise<LocalModel[]> {
  const root = rootUrl(provider, base);
  if (provider === 'ollama') {
    const res = await call(`${root}/api/tags`, { signal });
    const body = (await res.json()) as { models?: { name: string; size?: number; details?: { parameter_size?: string; family?: string } }[] };
    return (body.models ?? []).map((m) => ({
      name: m.name,
      size: m.size,
      detail: [m.details?.parameter_size, m.details?.family].filter(Boolean).join(' · '),
    }));
  }
  const res = await call(`${root}/v1/models`, { signal });
  const body = (await res.json()) as { data?: { id: string }[] };
  return (body.data ?? []).filter((m) => m.id && !/embed/i.test(m.id)).map((m) => ({ name: m.id }));
}

/** Splits a byte stream into text lines, keeping a partial line for the next chunk. */
export async function readLines(body: ReadableStream<Uint8Array>, onLine: (line: string) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) onLine(line.replace(/\r$/, ''));
  }
  buffer += decoder.decode();
  if (buffer.trim()) onLine(buffer);
}

/** Text delta from one streamed line, for either wire format. */
export function deltaFromLine(provider: Provider, line: string): { delta?: string; done?: boolean; error?: string } {
  const text = line.trim();
  if (!text) return {};
  if (provider === 'ollama') {
    try {
      const chunk = JSON.parse(text) as { message?: { content?: string }; done?: boolean; error?: string };
      if (chunk.error) return { error: chunk.error };
      return { delta: chunk.message?.content || undefined, done: chunk.done };
    } catch {
      return {};
    }
  }
  if (!text.startsWith('data:')) return {};
  const data = text.slice(5).trim();
  if (data === '[DONE]') return { done: true };
  try {
    const chunk = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; error?: { message?: string } | string };
    if (chunk.error) return { error: typeof chunk.error === 'string' ? chunk.error : chunk.error.message ?? 'Model error' };
    return { delta: chunk.choices?.[0]?.delta?.content || undefined };
  } catch {
    return {};
  }
}

/** Streams an answer from the learner's model. Resolves with the full text. */
export async function localChat(
  ai: LocalAi,
  messages: ChatTurn[],
  onDelta: (delta: string) => void,
  signal?: AbortSignal,
  temperature = 0.4,
  maxTokens?: number,
): Promise<string> {
  const root = rootUrl(ai.provider, ai.base_url);
  const [url, payload] =
    ai.provider === 'ollama'
      ? [`${root}/api/chat`, { model: ai.model, messages, stream: true, options: { temperature, ...(maxTokens ? { num_predict: maxTokens } : {}) } }]
      : [`${root}/v1/chat/completions`, { model: ai.model, messages, stream: true, temperature, ...(maxTokens ? { max_tokens: maxTokens } : {}) }];
  const res = await call(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.body) throw new LocalAiError('http', 'Your model server sent no answer.');
  let full = '';
  let failure: string | undefined;
  await readLines(res.body, (line) => {
    const { delta, error } = deltaFromLine(ai.provider, line);
    if (error) failure = error;
    if (delta) {
      full += delta;
      onDelta(delta);
    }
  });
  if (failure) throw new LocalAiError('model', failure);
  return full;
}

export interface PullProgress {
  status: string;
  completed?: number;
  total?: number;
}

/** Downloads a model into the learner's Ollama. */
export async function pullOllamaModel(base: string, name: string, onProgress: (p: PullProgress) => void, signal?: AbortSignal) {
  const res = await call(`${rootUrl('ollama', base)}/api/pull`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: name, stream: true }),
    signal,
  });
  if (!res.body) return;
  let failure: string | undefined;
  await readLines(res.body, (line) => {
    if (!line.trim()) return;
    try {
      const msg = JSON.parse(line) as PullProgress & { error?: string };
      if (msg.error) failure = msg.error;
      else onProgress(msg);
    } catch {
      /* ignore */
    }
  });
  if (failure) throw new LocalAiError('model', failure);
}

/** What to tell the learner when their model server cannot be used. */
export function troubleshoot(provider: Provider, origin: string): string[] {
  if (provider === 'ollama') {
    return [
      'Is Ollama installed and running? Start it with: ollama serve',
      `If it is running, allow this site to use it: OLLAMA_ORIGINS=${origin} ollama serve`,
      'On Linux with the system service: sudo systemctl edit ollama, add Environment="OLLAMA_ORIGINS=' +
        origin +
        '", then sudo systemctl restart ollama',
    ];
  }
  return [
    'Is LM Studio open with its server started? Developer tab → Start server, or run: lms server start --cors',
    'In the Developer tab server settings, turn on "Enable CORS" so this site can use it.',
    'Load or download at least one chat model in LM Studio.',
  ];
}

/** Small models sometimes echo the prompt's data fences (`<<<UNTRUSTED x id=…>>>`);
 * drop those markers before showing a reply. */
export function stripFences(text: string): string {
  return text.replace(/<<<\s*(UNTRUSTED|END)\b[^>]*>>>\s*/g, '');
}
