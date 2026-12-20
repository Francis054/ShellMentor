/* The per-request CSP nonce nginx substitutes into index.html. In the Vite dev
 * server the placeholder is never replaced, so it counts as "no nonce". */
export function readCspNonce(doc: Document = document): string | undefined {
  const meta = doc.querySelector<HTMLMetaElement>('meta[property="csp-nonce"]');
  const value = meta?.content?.trim();
  if (!value || value === '__CSP_NONCE__') return undefined;
  return value;
}
