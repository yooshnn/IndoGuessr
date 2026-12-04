import type { RegionId } from '../data/types';
import { isMedal, type Medal } from './scoring';

/** What the player picked on the title screen, kept between visits. */
export interface Choices { regions: Set<RegionId>; medal: Medal }

const KEY_REGIONS = 'ig-sel', KEY_MEDAL = 'ig-medal';
// Bangka Belitung was part of South Sumatra until it became its own region
const KEY_BABEL = 'ig-babel';

export function loadChoices(all: RegionId[]): Choices {
  const choices: Choices = { regions: new Set(all), medal: 'gold' };
  try {
    const medal = localStorage.getItem(KEY_MEDAL);
    if (isMedal(medal)) choices.medal = medal;
    const saved: unknown = JSON.parse(localStorage.getItem(KEY_REGIONS) || 'null');
    if (Array.isArray(saved)) {
      choices.regions = new Set(saved.filter((r): r is string => typeof r === 'string' && all.includes(r)));
      if (!localStorage.getItem(KEY_BABEL)) {
        if (choices.regions.has('sumsel')) choices.regions.add('babel');
        localStorage.setItem(KEY_BABEL, '1');
      }
    }
  } catch { /* storage off: defaults */ }
  return choices;
}

export function saveChoices(c: Choices): void {
  try {
    localStorage.setItem(KEY_MEDAL, c.medal);
    localStorage.setItem(KEY_REGIONS, JSON.stringify([...c.regions]));
  } catch { /* storage off */ }
}
