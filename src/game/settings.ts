import type { IslandId } from '../data/types';
import type { Mode } from './session';

/** What the player picked on the title screen, kept between visits: one island, or all (null), and
 * the mode last played. Each is one plain string, so an unknown value just falls back. */
export interface Choices { island: IslandId | null; mode: Mode }

const KEY_ISLAND = 'ig-isl', KEY_MODE = 'ig-mode';

export function loadChoices(islands: IslandId[]): Choices {
  const c: Choices = { island: null, mode: 'signs' };
  try {
    const island = localStorage.getItem(KEY_ISLAND), mode = localStorage.getItem(KEY_MODE);
    if (island && islands.includes(island)) c.island = island;
    if (mode === 'signs' || mode === 'regencies') c.mode = mode;
  } catch { /* storage off: defaults */ }
  return c;
}

export function saveChoices(c: Choices): void {
  try { localStorage.setItem(KEY_ISLAND, c.island ?? ''); localStorage.setItem(KEY_MODE, c.mode) } catch { /* storage off */ }
}
