import type { Outlines } from '../data/types';
import { measure } from '../game/area';
import type { Question } from '../game/question';
import { project } from '../lib/geo';

/** District and regency outlines, fetched per province on first use and kept. */
export class OutlineStore {
  private books = new Map<string, Promise<Outlines>>();
  constructor(private base = 'data/bnd') {}

  /** A province's outlines; a failed fetch gives empty ones (scoring then falls back to the spot). */
  of(prov: string): Promise<Outlines> {
    let p = this.books.get(prov);
    if (!p) {
      p = fetch(`${this.base}/${prov}.json`).then(r => r.json() as Promise<Outlines>).catch(() => ({ kab: {}, kec: {} }));
      this.books.set(prov, p);
    }
    return p;
  }

  /** The answer area's outline(s), path data in map units. Simplified regency outlines drop some
   * small islands (Derawan in Berau): the spot's own district is added when the regency misses it. */
  async area(q: Question): Promise<string[]> {
    const { kind, code } = q.area, book = await this.of(code.slice(0, 2)), d = book[kind][code];
    if (!d) return [];
    const own = book.kec[q.place.code], spot = project(q.place.lng, q.place.lat);
    return kind === 'kab' && own && !measure(spot, spot, [d])?.inside ? [d, own] : [d];
  }

  /** The outline a result tap asks for: the district or the regency of a place. */
  async unit(q: Question, kind: 'kec' | 'kab'): Promise<string | undefined> {
    const code = q.place.code, b = await this.of(code.slice(0, 2));
    return kind === 'kab' ? b.kab[code.slice(0, 5)] : b.kec[code];
  }
}
