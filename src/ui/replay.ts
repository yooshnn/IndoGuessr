import type { Leg } from '../game/area';
import { easeInOut, frames, isAbort, once, Slot, tween, wait } from '../lib/anim';
import { fmt } from '../lib/format';
import type { Point, ViewBox } from '../lib/geo';
import { signed } from './breakdown-text';

/** One round as the replay plays it. */
export interface ReplayRound {
  n: number;
  pin: Point | null;
  spot: Point;
  legs: Leg[];
  delta: number;
  km: number | null;
  /** the answer area, path data */
  area: string[];
  /** the sign and the explanation, HTML */
  sign: string;
  explain: string;
}

const SVG = 'http://www.w3.org/2000/svg';
const ALL: ViewBox = [20, 40, 1390, 660];
const PIN = 'M0 0 C-3 -6 -9 -10 -9 -16 A9 9 0 1 1 9 -16 C9 -10 3 -6 0 0Z';
const WIPE = (x: string) => ({ transform: `translateX(${x}) skewX(-12deg)` });

function bbox(pts: Point[]): ViewBox {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, m = Math.max(4, .14 * Math.max(w, h));
  return [x0 - m, y0 - m, w + 2 * m, h + 2 * m];
}
const areaPoints = (paths: string[]): Point[] => paths.flatMap(d => {
  const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [], out: Point[] = [];
  for (let i = 0; i + 1 < n.length; i += 40) out.push([n[i], n[i + 1]]);
  return out;
});

/** Plays the run back round by round, the way it was played: the sign, the pin dropping on the
 * whole map, the camera flying to the answer, the area and the line, the score stamping in. The
 * explanation stays on screen throughout. Everything runs on one Slot: pausing, jumping or leaving
 * aborts what was playing, and nothing of it draws afterwards. */
export class Replay {
  i = 0;
  playing = false;
  done = false;
  private slot = new Slot();
  private $ = <T extends Element>(s: string) => this.root.querySelector<T>(s)!;

  constructor(private root: HTMLElement, private rounds: ReplayRound[], private changed: () => void) {}

  private get size(): [number, number] { return [this.root.clientWidth, this.root.clientHeight] }
  private get view(): ViewBox { return this.$<SVGSVGElement>('svg').getAttribute('viewBox')!.split(' ').map(Number) as ViewBox }
  private set view(v: ViewBox) { this.$<SVGSVGElement>('svg').setAttribute('viewBox', v.join(' ')) }

  /** A view that puts box between the fractions y0..y1 of the stage height. */
  private frame(b: ViewBox, y0: number, y1: number, minW = 0): ViewBox {
    const [W, H] = this.size, s = Math.max(b[2] / (.86 * W), b[3] / ((y1 - y0) * H), minW / W);
    return [b[0] + b[2] / 2 - W * s / 2, b[1] + b[3] / 2 - (y0 + y1) / 2 * H * s, W * s, H * s];
  }
  /** The gap between the sign and the explanation, as fractions of the stage height. */
  private gap(pad: number): [number, number] {
    const board = this.$<HTMLElement>('.rboard'), exp = this.$<HTMLElement>('.rexp'), H = this.size[1];
    return [(board.offsetTop + board.offsetHeight + pad) / H, (H - exp.offsetHeight - pad) / H];
  }

  private pinMark(p: Point, scale: number): string {
    return `<g class="pin" transform="translate(${p[0]},${p[1]}) scale(${scale})"><ellipse rx="5" ry="2"/><g class="drop"><path class="body" d="${PIN}"/><circle class="eye" cy="-16" r="3.5"/></g></g>`;
  }

  play(from = this.done ? 0 : this.i): void {
    const signal = this.slot.next();
    this.playing = true;
    this.done = false;
    this.changed();
    (async () => {
      for (this.i = from; this.i < this.rounds.length; this.i++) {
        this.changed();
        await this.show(this.rounds[this.i], signal, false);
      }
      this.i = this.rounds.length - 1;
      this.playing = false;
      this.done = true;
      this.changed();
    })().catch(e => { if (!isAbort(e)) console.error(e) });
  }

  pause(): void { this.slot.stop(); this.playing = false; this.changed() }

  /** Shows a round's end at once, paused. */
  jump(i: number): void {
    this.pause();
    this.done = false;
    this.i = Math.max(0, Math.min(this.rounds.length - 1, i));
    this.changed();
    const signal = this.slot.next();
    this.show(this.rounds[this.i], signal, true).catch(e => { if (!isAbort(e)) console.error(e) });
  }

  stop(): void { this.slot.stop(); this.playing = false }

  private async show(r: ReplayRound, signal: AbortSignal, instant: boolean): Promise<void> {
    const layer = this.$<SVGGElement>('.rl'), board = this.$<HTMLElement>('.rboard'), exp = this.$<HTMLElement>('.rexp');
    const score = this.$<HTMLElement>('.rsc'), wipe = this.$<HTMLElement>('.rwipe');
    wipe.getAnimations().forEach(a => a.cancel());
    if (!instant) {
      wipe.querySelector('span')!.textContent = `Round ${r.n}`;
      await once(wipe, [WIPE('-110%'), WIPE('0')], { duration: 320, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }, signal);
    }
    // under the wipe: the new round's sign, explanation and the whole map
    layer.innerHTML = '';
    score.className = 'rsc';
    score.innerHTML = '';
    this.$<HTMLElement>('.rhud').innerHTML = `R${r.n}<small>/ ${this.rounds.length}</small>`;
    board.innerHTML = `<p>${r.sign}</p>`;
    exp.innerHTML = r.explain;
    const [W] = this.size, [g0, g1] = this.gap(8);
    this.view = this.frame(ALL, g0, g1);
    const [y0, y1] = this.gap(16);
    const target = this.frame(bbox([r.spot, ...(r.pin ? [r.pin] : []), ...areaPoints(r.area)]), y0, y1, 200), s = target[2] / W;
    if (instant) {
      this.view = target;
      if (r.pin) layer.insertAdjacentHTML('beforeend', this.pinMark(r.pin, s * 1.25));
      layer.querySelectorAll<SVGElement>('.drop').forEach(d => d.style.animation = 'none');
    } else {
      await wait(180, signal);
      const out = once(wipe, [WIPE('0'), WIPE('115%')], { duration: 320, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' }, signal);
      board.firstElementChild!.classList.add('in');
      await out;
      await wait(1900, signal);   // reading the sign, as the player did
      if (r.pin) { layer.insertAdjacentHTML('beforeend', this.pinMark(r.pin, this.view[2] / W * 1.25)); await wait(650, signal) }
      const pin = layer.querySelector('.pin'), from = this.view;
      await tween(from, target, 950, v => {
        this.view = v as ViewBox;
        pin?.setAttribute('transform', `translate(${r.pin![0]},${r.pin![1]}) scale(${v[2] / W * 1.25})`);
      }, signal, easeInOut);
    }
    // the answer: its area, the dot, then the line from the pin
    layer.insertAdjacentHTML('afterbegin', r.area.map(d => `<path class="area" d="${d}"/>`).join(''));
    layer.insertAdjacentHTML('beforeend', `<g class="ans"><circle class="ring" cx="${r.spot[0]}" cy="${r.spot[1]}" r="${11 * s}"/><circle class="dot" cx="${r.spot[0]}" cy="${r.spot[1]}" r="${6.5 * s}"/></g>`);
    if (r.pin && r.legs.length) {
      const legs = r.legs.map(l => ({ ...l, len: Math.hypot(l.to[0] - l.from[0], l.to[1] - l.from[1]) }));
      const total = legs.reduce((a, l) => a + l.len, 0) || 1, areas = layer.querySelectorAll('.area');
      const lines = legs.map(l => {
        const e = document.createElementNS(SVG, 'line');
        e.setAttribute('class', l.inside ? 'link free' : 'link');
        e.setAttribute('x1', String(l.from[0])); e.setAttribute('y1', String(l.from[1]));
        e.setAttribute('x2', String(l.from[0])); e.setAttribute('y2', String(l.from[1]));
        const last = areas[areas.length - 1];
        if (last) last.after(e); else layer.prepend(e);
        return e;
      });
      const draw = (k: number) => {
        let left = k * total;
        legs.forEach((l, j) => {
          const f = Math.max(0, Math.min(1, left / (l.len || 1)));
          left -= l.len;
          lines[j].setAttribute('x2', String(l.from[0] + (l.to[0] - l.from[0]) * f));
          lines[j].setAttribute('y2', String(l.from[1] + (l.to[1] - l.from[1]) * f));
        });
      };
      if (instant) draw(1); else { await wait(250, signal); await frames(650, draw, signal, easeInOut) }
    }
    score.innerHTML = `<b class="${r.delta > 0 ? 'up' : ''}">${signed(r.delta)}</b><small>${r.km == null ? 'TIME UP' : `${fmt(r.km)} KM`}</small>`;
    score.classList.add('on');
    if (!instant) await wait(3000, signal);
  }
}
