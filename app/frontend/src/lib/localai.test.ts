import { afterEach, describe, expect, it, vi } from 'vitest';
import { deltaFromLine, listLocalModels, localChat, LocalAiError, rootUrl, troubleshoot } from './localai';

const stream = (chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch));
      c.close();
    },
  });

afterEach(() => vi.unstubAllGlobals());

describe('rootUrl', () => {
  it('trims slashes and the LM Studio /v1 suffix', () => {
    expect(rootUrl('ollama', 'http://localhost:11434/')).toBe('http://localhost:11434');
    expect(rootUrl('lmstudio', 'http://localhost:1234/v1/')).toBe('http://localhost:1234');
  });
});

describe('deltaFromLine', () => {
  it('reads Ollama NDJSON', () => {
    expect(deltaFromLine('ollama', '{"message":{"content":"Hi"},"done":false}')).toEqual({ delta: 'Hi', done: false });
    expect(deltaFromLine('ollama', '{"error":"model not found"}')).toEqual({ error: 'model not found' });
  });
  it('reads OpenAI-style SSE from LM Studio', () => {
    expect(deltaFromLine('lmstudio', 'data: {"choices":[{"delta":{"content":"Akwaaba"}}]}')).toEqual({ delta: 'Akwaaba' });
    expect(deltaFromLine('lmstudio', 'data: [DONE]')).toEqual({ done: true });
    expect(deltaFromLine('lmstudio', ': keep-alive')).toEqual({});
  });
});

describe('localChat', () => {
  it('streams an Ollama answer split across chunks', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(stream(['{"message":{"content":"Ak"}}\n{"message":{"con', 'tent":"waaba"}}\n{"done":true}\n'])),
    );
    vi.stubGlobal('fetch', fetchMock);
    const deltas: string[] = [];
    const text = await localChat({ provider: 'ollama', base_url: 'http://localhost:11434', model: 'qwen2.5:3b' }, [], (d) => deltas.push(d));
    expect(text).toBe('Akwaaba');
    expect(deltas).toEqual(['Ak', 'waaba']);
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:11434/api/chat');
    expect(fetchMock.mock.calls[0][1].credentials).toBe('omit');
  });

  it('calls LM Studio chat completions', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(stream(['data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: [DONE]\n'])));
    vi.stubGlobal('fetch', fetchMock);
    const text = await localChat({ provider: 'lmstudio', base_url: 'http://localhost:1234/v1', model: 'qwen2.5-7b-instruct' }, [], () => undefined);
    expect(text).toBe('Hi');
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:1234/v1/chat/completions');
  });

  it('reports an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(listLocalModels('ollama', 'http://localhost:11434')).rejects.toMatchObject({ kind: 'unreachable' });
  });

  it('surfaces a model error from the stream', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(stream(['{"error":"model \\"x\\" not found"}\n']))));
    await expect(localChat({ provider: 'ollama', base_url: 'http://localhost:11434', model: 'x' }, [], () => undefined)).rejects.toBeInstanceOf(
      LocalAiError,
    );
  });
});

describe('listLocalModels', () => {
  it('hides LM Studio embedding models', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ data: [{ id: 'qwen2.5-7b-instruct' }, { id: 'text-embedding-nomic-embed-text-v1.5' }] })),
    );
    expect(await listLocalModels('lmstudio', 'http://localhost:1234')).toEqual([{ name: 'qwen2.5-7b-instruct' }]);
  });
});

describe('troubleshoot', () => {
  it('names this site in the Ollama origin fix', () => {
    expect(troubleshoot('ollama', 'https://dhgh.example').join(' ')).toContain('OLLAMA_ORIGINS=https://dhgh.example');
  });
});

describe('stripFences', () => {
  it('removes echoed fence markers and keeps the text', async () => {
    const { stripFences } = await import('./localai');
    expect(stripFences('<<<UNTRUSTED answer id=0fdcf1d1>>> Try nmap.\n<<<END answer id=0fdcf1d1>>>')).toBe('Try nmap.\n');
  });
});
