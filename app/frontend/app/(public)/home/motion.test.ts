import { describe, expect, it } from 'vitest';
import { countAt } from './motion';

describe('countAt', () => {
  it('starts at 0 and ends exactly on the target', () => {
    expect(countAt(30, 0)).toBe(0);
    expect(countAt(30, 1)).toBe(30);
    expect(countAt(30, 5)).toBe(30);
    expect(countAt(30, -1)).toBe(0);
  });
  it('eases out: past halfway at the midpoint, never decreasing', () => {
    expect(countAt(24, 0.5)).toBeGreaterThan(12);
    let prev = 0;
    for (let p = 0; p <= 1; p += 0.05) {
      const v = countAt(24, p);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});
