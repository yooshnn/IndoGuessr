/** Pointer gestures on one element, as a small state machine:
 *   idle → pressed (one finger, still a tap candidate) → dragging (moved past the slop)
 *        → pinching (a second finger) → dragging again if one finger stays, → idle when all lift.
 * A press that lifts without moving far, soon enough, is a tap. Handlers get totals since the
 * gesture (or the pinch) began, so the map can work from the view it had then. */
export interface GestureHandlers {
  /** a gesture starts (first finger down), or restarts from here after a pinch hands over to one finger */
  begin?(): void;
  /** one finger moved this far (px) since begin */
  drag?(dx: number, dy: number): void;
  /** two fingers: distance ratio since the pinch began, their middle now and when it began (client px) */
  pinch?(scale: number, at: [number, number], from: [number, number]): void;
  /** all fingers lifted after a drag or pinch */
  end?(): void;
  /** a short still press */
  tap?(x: number, y: number): void;
}

const SLOP_PX = 7, TAP_MS = 600;

type State =
  | { at: 'idle' }
  | { at: 'pressed'; x: number; y: number; t: number }
  | { at: 'dragging'; x: number; y: number }
  | { at: 'pinching'; dist: number; mid: [number, number] };

export function attachGestures(el: Element, h: GestureHandlers): void {
  const down = new Map<number, { x: number; y: number }>();
  let s: State = { at: 'idle' };
  const two = () => {
    const [a, b] = [...down.values()];
    return { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] as [number, number] };
  };
  const startPinch = () => { const p = two(); s = { at: 'pinching', ...p }; h.begin?.() };

  el.addEventListener('pointerdown', ev => {
    const e = ev as PointerEvent;
    el.setPointerCapture(e.pointerId);
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.size === 1) { s = { at: 'pressed', x: e.clientX, y: e.clientY, t: performance.now() }; h.begin?.() }
    else if (down.size === 2) startPinch();
  });
  el.addEventListener('pointermove', ev => {
    const e = ev as PointerEvent;
    if (!down.has(e.pointerId)) return;
    down.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.at === 'pressed' && Math.hypot(e.clientX - s.x, e.clientY - s.y) >= SLOP_PX) s = { at: 'dragging', x: s.x, y: s.y };
    if (s.at === 'dragging') h.drag?.(e.clientX - s.x, e.clientY - s.y);
    else if (s.at === 'pinching' && down.size === 2) { const p = two(); h.pinch?.(p.dist / s.dist, p.mid, s.mid) }
  });
  const up = (ev: Event) => {
    const e = ev as PointerEvent;
    if (!down.delete(e.pointerId)) return;
    if (s.at === 'pinching') {
      // one finger stays: carry on as a drag from where it is now
      const rest = [...down.values()][0];
      if (rest) { s = { at: 'dragging', x: rest.x, y: rest.y }; h.begin?.(); return }
    }
    if (down.size) return;
    const was = s;
    s = { at: 'idle' };
    if (was.at === 'pressed') {
      if (e.type === 'pointerup' && performance.now() - was.t < TAP_MS) h.tap?.(e.clientX, e.clientY);
      else h.end?.();
    } else h.end?.();
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
