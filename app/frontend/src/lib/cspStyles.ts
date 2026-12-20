/* Some libraries (xterm.js) create <style> elements at run time. Under the
 * production CSP (style-src 'nonce-…') those are blocked unless they carry the
 * page's nonce, so stamp it on any <style> inserted without one. No-op in the
 * Vite dev server, where there is no nonce. */
import { readCspNonce } from './nonce';

let installed = false;

export function installStyleNonce(doc: Document = document): void {
  const nonce = readCspNonce(doc);
  if (installed || !nonce) return;
  installed = true;
  const stamp = (node: Node) => {
    if (node instanceof HTMLStyleElement && !node.nonce) node.nonce = nonce;
  };
  const append = Node.prototype.appendChild;
  const insert = Node.prototype.insertBefore;
  Node.prototype.appendChild = function <T extends Node>(this: Node, node: T): T {
    stamp(node);
    return append.call(this, node) as T;
  };
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, child: Node | null): T {
    stamp(node);
    return insert.call(this, node, child) as T;
  };
}
