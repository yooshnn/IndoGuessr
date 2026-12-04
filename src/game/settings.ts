import type { IslandId } from '../data/types';

/** What the player picked on the title screen, kept between visits: one island, or all (null). */
export interface Choices { island: IslandId | null }

const KEY_ISLAND = 'ig-isl';

export function loadChoices(islands: IslandId[]): Choices {
  try {
    const saved = localStorage.getItem(KEY_ISLAND);
    if (saved && islands.includes(saved)) return { island: saved };
  } catch { /* storage off: defaults */ }
  return { island: null };
}

export function saveChoices(c: Choices): void {
  try { localStorage.setItem(KEY_ISLAND, c.island ?? '') } catch { /* storage off */ }
}
