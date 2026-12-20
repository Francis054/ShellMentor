import { describe, expect, it } from 'vitest';
import { CUSTOM, freeModelNote, freeSource, modelLabel, OFF, openaiKeyFor, sourceKeyFor, usesFreeLlmApi } from './ollama';

const SOURCES = [
  { key: 'host', url: 'http://host.docker.internal:11435' },
  { key: 'bundled', url: 'http://ollama:11434' },
];

describe('sourceKeyFor', () => {
  it('maps an empty URL to the bundled server', () => expect(sourceKeyFor('', SOURCES)).toBe('bundled'));
  it('recognises the host preset, ignoring a trailing slash', () =>
    expect(sourceKeyFor('http://host.docker.internal:11435/', SOURCES)).toBe('host'));
  it('treats anything else as custom', () => expect(sourceKeyFor('http://10.0.0.5:11434', SOURCES)).toBe(CUSTOM));
});

describe('LM Studio', () => {
  const OPENAI = [{ key: 'lmstudio', url: 'http://host.docker.internal:11436/v1' }];
  it('is off when no URL is saved', () => expect(openaiKeyFor('', OPENAI)).toBe(OFF));
  it('recognises the LM Studio preset', () => expect(openaiKeyFor('http://host.docker.internal:11436/v1/', OPENAI)).toBe('lmstudio'));
  it('treats other servers as custom', () => expect(openaiKeyFor('http://10.0.0.5:8080/v1', OPENAI)).toBe(CUSTOM));
  it('labels models by server', () => {
    expect(modelLabel('openai:qwen2.5-7b-instruct', 'LM Studio')).toBe('qwen2.5-7b-instruct · LM Studio');
    expect(modelLabel('qwen2.5:3b', 'qwen2')).toBe('qwen2.5:3b');
  });
});

describe('FreeLLMAPI helpers', () => {
  const sources = [
    { key: 'lmstudio', url: 'http://host.docker.internal:11436/v1' },
    { key: 'freellmapi', url: 'http://freellmapi:3001/v1', dashboard: 'http://localhost:3001', needs_key: true },
  ];

  it('finds the source only when the server offers it', () => {
    expect(freeSource(sources)?.dashboard).toBe('http://localhost:3001');
    expect(freeSource(sources.slice(0, 1))).toBeUndefined();
    expect(freeSource(undefined)).toBeUndefined();
  });

  it('knows when the saved server is FreeLLMAPI', () => {
    expect(usesFreeLlmApi('http://freellmapi:3001/v1/', sources)).toBe(true);
    expect(usesFreeLlmApi('http://host.docker.internal:11436/v1', sources)).toBe(false);
    expect(usesFreeLlmApi('', sources)).toBe(false);
    expect(usesFreeLlmApi('http://freellmapi:3001/v1', [])).toBe(false);
  });

  it('labels and explains its models', () => {
    expect(modelLabel('openai:auto', 'FreeLLMAPI')).toBe('auto · FreeLLMAPI');
    expect(freeModelNote('openai:auto')).toMatch(/recommended/);
    expect(freeModelNote('openai:auto:fast')).toMatch(/fastest/);
    expect(freeModelNote('openai:llama-3.3-70b-versatile')).toBe('');
  });
});
