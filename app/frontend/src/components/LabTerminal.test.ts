import { describe, expect, it } from 'vitest';
import { wsUrl } from './LabTerminal';

describe('wsUrl', () => {
  it('uses wss on https and carries the ticket and size', () => {
    const url = wsUrl('/term/ws', 'a.b', 120, 30, { protocol: 'https:', host: 'localhost:8443' } as Location);
    expect(url).toBe('wss://localhost:8443/term/ws?ticket=a.b&cols=120&rows=30');
  });
});
