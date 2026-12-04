import { readFileSync } from 'node:fs';
import { World } from '../../src/data/world';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../../public/data/${f}.json`, import.meta.url), 'utf8'));
let cached: World | null = null;
/** The real built data, loaded once. */
export const world = (): World => cached ??= new World(read('places'), read('hints'), read('geo'));
