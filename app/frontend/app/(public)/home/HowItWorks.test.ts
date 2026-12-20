import { describe, expect, it } from 'vitest';
import { HOW_CHAPTERS, chapterAt, installFilm } from './HowItWorks';

const INSTALL_CHAPTERS = installFilm('windows').chapters;

describe('chapterAt', () => {
  it('is -1 during the intro', () => {
    expect(chapterAt(HOW_CHAPTERS, 0)).toBe(-1);
    expect(chapterAt(INSTALL_CHAPTERS, 4.4)).toBe(-1);
  });
  it('follows the chapter start times', () => {
    for (const list of [HOW_CHAPTERS, INSTALL_CHAPTERS]) {
      list.forEach((c, i) => expect(chapterAt(list, c.at + 0.1)).toBe(i));
      expect(chapterAt(list, 999)).toBe(list.length - 1);
    }
  });
  it('lists chapters in time order', () => {
    for (const list of [HOW_CHAPTERS, INSTALL_CHAPTERS]) {
      list.slice(1).forEach((c, i) => expect(c.at).toBeGreaterThan(list[i].at));
    }
  });
});

describe('installFilm', () => {
  it('has one film per system, with the same chapter times', () => {
    expect(installFilm('windows').name).toBe('install');
    expect(installFilm('mac').name).toBe('install-mac');
    expect(installFilm('linux').name).toBe('install-linux');
    const times = (os: 'windows' | 'mac' | 'linux') => installFilm(os).chapters.map((c) => c.at);
    expect(times('mac')).toEqual(times('windows'));
    expect(times('linux')).toEqual(times('windows'));
  });
});
