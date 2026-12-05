import type { World } from '../data/world';
import type { HintReader } from './hints';
import { cluesOf, type Clue, type Question } from './question';

/** The result card's lines for a regencies-mode sign: a regency or city name and nothing else.
 *
 * Today these are the lines every sign gets for that name: the regency itself, its meaning word by
 * word, and any meta inside it. Hints about how regency names are made belong here, apart from the
 * signs mode's, so they can grow without touching it: an island or old region in the name (Sumbawa
 * Barat on Sumbawa, Tapanuli Tengah), compass words around a base name (Utara, Selatan, Barat, Timur,
 * Tengah), names shared with the regency seat or a river, and the like. They come back as Clues, so the
 * card, the map shading and the GAME OVER breakdown keep working unchanged. */
export function regencyClues(world: World, reader: HintReader, q: Question): Clue[] {
  return cluesOf(world, reader, q);
}
