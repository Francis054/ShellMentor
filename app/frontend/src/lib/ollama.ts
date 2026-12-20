/* Model-server choices on the Settings page (Ollama and LM Studio). */
export const CUSTOM = 'custom';
export const OFF = 'off';
export const OPENAI_PREFIX = 'openai:';

type Source = { key: string; url: string };
const trim = (u: string) => u.replace(/\/+$/, '');

/** Which Ollama preset the saved URL matches. An empty URL means the backend
 * default, the bundled container; anything unknown is a custom server. */
export function sourceKeyFor(url: string, sources: Source[]): string {
  if (!url) return sources.some((s) => s.key === 'bundled') ? 'bundled' : CUSTOM;
  return sources.find((s) => s.url === trim(url))?.key ?? CUSTOM;
}

/** Which LM Studio / OpenAI-compatible preset the saved URL matches; empty = off. */
export function openaiKeyFor(url: string, sources: Source[]): string {
  if (!url) return OFF;
  return sources.find((s) => trim(s.url) === trim(url))?.key ?? CUSTOM;
}

/** "openai:qwen2.5-7b-instruct" -> "qwen2.5-7b-instruct · LM Studio". */
export function modelLabel(name: string, family?: string): string {
  if (!name.startsWith(OPENAI_PREFIX)) return name;
  const where = family === 'LM Studio' || family === 'FreeLLMAPI' ? family : 'OpenAI-compatible';
  return `${name.slice(OPENAI_PREFIX.length)} · ${where}`;
}

export const FREELLMAPI = 'freellmapi';

/** The FreeLLMAPI source (local edition only), if the server offers it. */
export function freeSource<S extends Source>(sources: S[] | undefined): S | undefined {
  return sources?.find((s) => s.key === FREELLMAPI);
}

/** Whether the saved OpenAI-compatible server is FreeLLMAPI. */
export function usesFreeLlmApi(baseUrl: string, sources: Source[] | undefined): boolean {
  const src = freeSource(sources);
  return Boolean(src && baseUrl && trim(src.url) === trim(baseUrl));
}

/** FreeLLMAPI's routers, explained for the model picker. */
export function freeModelNote(name: string): string {
  const id = name.replace(OPENAI_PREFIX, '');
  if (id === 'auto') return 'recommended: the best free model that still has quota';
  if (id === 'auto:smart') return 'the most capable free model available';
  if (id === 'auto:fast') return 'the fastest free model available';
  return '';
}
