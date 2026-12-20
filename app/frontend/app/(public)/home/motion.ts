/**
 * Interactive motion for /welcome. Everything here only sets classes and CSS
 * variables; landing.css does the animating, and turns it all off for people
 * who ask their system for reduced motion.
 *
 *  --lp-scroll   0…1 page scroll, drawn as the flag-coloured progress line
 *  .lp-scrolled  topbar shadow once the page has moved
 *  --mx / --my   pointer position inside a .lp-spot card (spotlight)
 *  --px / --py   pointer position over the hero art, -1…1 (tilt)
 */
import { useEffect, useRef, useState, type RefObject } from 'react';

export const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Scroll progress, topbar state, the section in view, and the back-to-top button. */
export function useScrollState(root: RefObject<HTMLElement | null>, sectionIds: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const [farDown, setFarDown] = useState(false);
  const key = sectionIds.join(',');

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.style.setProperty('--lp-scroll', String(max > 0 ? Math.min(1, window.scrollY / max) : 0));
      el.classList.toggle('lp-scrolled', window.scrollY > 8);
      setFarDown(window.scrollY > 900);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [root]);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        // the first section (in page order) that crosses the band under the topbar
        setActive(key.split(',').find((id) => seen.get(id)) ?? null);
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );
    const watch = () =>
      key.split(',').forEach((id) => {
        const s = document.getElementById(id);
        if (s && !seen.has(id)) {
          seen.set(id, false);
          io.observe(s);
        }
      });
    watch();
    // the Download section appears later, once the installer version is known
    const mo = new MutationObserver(watch);
    if (root.current) mo.observe(root.current, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, [key, root]);

  return { active, farDown };
}

/** Spotlight on .lp-spot cards and the tilt of the hero art, from one listener. */
export function usePointerEffects(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion() || !window.matchMedia?.('(pointer: fine)').matches) return undefined;
    let frame = 0;
    let last: PointerEvent | null = null;
    const apply = () => {
      frame = 0;
      const e = last;
      if (!e) return;
      const target = e.target as Element | null;
      const spot = target?.closest?.<HTMLElement>('.lp-spot');
      if (spot) {
        const r = spot.getBoundingClientRect();
        spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
        spot.style.setProperty('--my', `${e.clientY - r.top}px`);
      }
      const art = el.querySelector<HTMLElement>('.lp-hero-art');
      if (art) {
        const r = art.getBoundingClientRect();
        const inside = e.clientY < r.bottom + 120 && e.clientY > r.top - 120;
        const px = inside ? Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1)) : 0;
        const py = inside ? Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)) : 0;
        art.style.setProperty('--px', px.toFixed(3));
        art.style.setProperty('--py', py.toFixed(3));
      }
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', onMove);
    };
  }, [root]);
}

/** Value shown at progress p (0…1) of a count-up to `to`: eased, whole numbers. */
export function countAt(to: number, p: number): number {
  const c = Math.min(1, Math.max(0, p));
  return Math.round(to * (1 - Math.pow(1 - c, 3)));
}

/** A number that counts up once it scrolls into view. Screen readers get the final value. */
export function useCountUp(to: number, ms = 1200) {
  const ref = useRef<HTMLElement>(null);
  const [value, setValue] = useState(() => (reducedMotion() || !('IntersectionObserver' in globalThis) ? to : 0));

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !('IntersectionObserver' in window)) {
      setValue(to);
      return undefined;
    }
    let frame = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (now: number) => {
          const p = (now - t0) / ms;
          setValue(countAt(to, p));
          if (p < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [to, ms]);

  return { ref, value };
}
