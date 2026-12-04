export const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Counts an element's text up to a value. */
export function countUp(el: Element, to: number, ms: number, show: (v: number) => string): void {
  if (reducedMotion()) { el.textContent = show(to); return }
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    el.textContent = show(to * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
