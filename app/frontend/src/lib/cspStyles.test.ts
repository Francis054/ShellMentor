import { describe, expect, it } from 'vitest';
import { installStyleNonce } from './cspStyles';

describe('installStyleNonce', () => {
  it('stamps the page nonce on <style> elements added at run time', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'csp-nonce');
    meta.content = 'abc123';
    document.head.appendChild(meta);
    installStyleNonce();
    const style = document.createElement('style');
    document.body.appendChild(style);
    expect(style.nonce).toBe('abc123');
    const div = document.createElement('div');
    document.body.insertBefore(document.createElement('style'), div.parentNode ? div : null);
    expect((document.body.lastChild as HTMLStyleElement).nonce).toBe('abc123');
  });
});
