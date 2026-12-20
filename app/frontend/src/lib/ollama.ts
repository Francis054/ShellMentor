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
  return `${name.slice(OPENAI_PREFIX.length)} · ${family === 'LM Studio' ? 'LM Studio' : 'OpenAI-compatible'}`;
}
