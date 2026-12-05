import { once } from '../lib/anim';

/** One-shot landing effects. Each plays a Web Animation and leaves no class behind, so nothing from
 * one round carries into the next and nothing has to be cleared by hand. */

const BUMP: Keyframe[] = [
  { transform: 'scale(1)' }, { transform: 'scale(1.18,.86)', offset: .3 },
  { transform: 'scale(.95,1.06)', offset: .6 }, { transform: 'scale(1)' },
];
const SHAKE: Keyframe[] = [0, -1, 3, -4, 4, -4, 3, -2, 1, 0].map(x => ({ transform: `translateX(${x}px)` }));
const RED = 'rgb(215 20 26 / .65)', YELLOW = 'rgb(255 212 59 / .6)';

/** A loss shakes the scene a little and reddens the screen's edges, a gain glows yellow; the bar
 * that took it bounces and flashes (`flash`: the part of the bar that changes colour, with its hurt
 * and heal colours). Resolves when all of it has played: the phase must wait for it, as its signal
 * cancels whatever is still playing when the phase ends. */
export function land(delta: number, parts: { scene: Element; edge: HTMLElement; bar: Element; flash: { el: Element; hurt: Keyframe; heal: Keyframe } }, signal?: AbortSignal): Promise<unknown> {
  const { scene, edge, bar, flash } = parts;
  const all = [once(bar, BUMP, { duration: 350, easing: 'cubic-bezier(.3,1.6,.5,1)' }, signal)];
  if (delta) {
    const hurt = delta < 0, c = hurt ? flash.hurt : flash.heal;
    edge.style.background = `radial-gradient(transparent 45%, ${hurt ? RED : YELLOW})`;
    all.push(once(edge, [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 0 }], { duration: hurt ? 700 : 900, easing: 'ease-out' }, signal));
    if (hurt) all.push(once(scene, SHAKE, { duration: 420, easing: 'cubic-bezier(.36,.07,.19,.97)' }, signal));
    all.push(once(flash.el, [c, { ...c, offset: .35 }, {}], { duration: 1100, easing: 'ease-out' }, signal));
  }
  return Promise.all(all);
}

/** Sends a copy of `from` in an arc onto `to`; the original stays hidden (the chip is spent on the hit). */
export async function fly(from: HTMLElement, to: HTMLElement, signal?: AbortSignal): Promise<void> {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const copy = from.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  copy.classList.add('flying');
  Object.assign(copy.style, { left: `${a.left}px`, top: `${a.top}px` });
  document.body.appendChild(copy);
  from.style.visibility = 'hidden';
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  try {
    await once(copy, [
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * .35}px,${dy * .35 - 50}px) scale(1.3)`, offset: .4 },
      { transform: `translate(${dx}px,${dy}px) scale(.7)` },
    ], { duration: 560, easing: 'cubic-bezier(.45,0,.8,.6)' }, signal);
  } finally { copy.remove() }
  signal?.throwIfAborted();
}

const STAMP: Keyframe[] = [
  { opacity: 0, transform: 'scale(.5) rotate(-8deg)' },
  { opacity: 1, transform: 'scale(1.05) rotate(-3deg)', offset: .3 },
  { opacity: 1, transform: 'scale(1) rotate(-3deg)', offset: .75 },
  { opacity: 0, transform: 'scale(1.2) rotate(-3deg)' },
];

/** The round's title stamps in and fades ("ROUND 3", "GO!"). */
export function stamp(el: HTMLElement, text: string, signal?: AbortSignal): void {
  el.textContent = text;
  void once(el, STAMP, { duration: 700, easing: 'ease-out' }, signal);
}
