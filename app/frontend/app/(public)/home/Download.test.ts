import { describe, expect, it } from 'vitest';
import { command } from './Download';

describe('install command', () => {
  it('pipes the shell installer to bash on Linux and macOS', () => {
    expect(command('linux', 'https://shellmentor.example')).toBe(
      'curl -fsSL https://shellmentor.example/download/install.sh | bash',
    );
    expect(command('mac', 'https://a.b')).toBe('curl -fsSL https://a.b/download/install.sh | bash');
  });
  it('uses PowerShell on Windows', () => {
    expect(command('windows', 'https://a.b')).toBe('irm https://a.b/download/install.ps1 | iex');
  });
});
