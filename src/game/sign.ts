import type { Religion } from '../data/types';
import { chance, pick, type Rng } from '../lib/random';

// The wording around the names on a sign. Only this frame is made up; the names are the
// location's real ones.

export const MOSQUES = ['Al-Ikhlas', 'Al-Huda', 'Nurul Iman', 'Baitul Rahman', 'Al-Muttaqin', 'Nurul Huda', 'Al-Falah',
  'At-Taqwa', 'Baiturrahim', 'Al-Hidayah', 'Darussalam', 'Al-Amin', 'Al-Furqon', 'Nurul Falah'];
const CHURCHES = ['Imanuel', 'Bethel', 'Efata', 'Sion', 'Getsemani', 'Elim', 'Pniel', 'Maranatha'];
const SAINTS = ['Santo Yosef', 'Santo Paulus', 'Santo Petrus', 'Santa Maria', 'Santo Mikael'];
const TEMPLES = ['Desa', 'Puseh', 'Dalem', 'Segara'];
export const SHOPS = ['Toko Sumber Rejeki', 'Toko Berkah Jaya', 'Toko Bangunan Maju Jaya', 'Bengkel Motor Sinar Jaya',
  'Apotek Sehat Sentosa', 'Konter Pulsa Barokah', 'Fotocopy Mandiri', 'Toko Kelontong Rizki', 'Rumah Makan Sederhana',
  'Warung Makan Bu Siti'];
export const BUSINESSES = ['Bengkel Jaya', 'Toko Mas', 'Cell', 'Printing', 'Motor', 'Furniture', 'Laundry'];
export const STREETS = ['Sudirman', 'Diponegoro', 'Ahmad Yani', 'Gatot Subroto', 'Pahlawan', 'Merdeka', 'Imam Bonjol',
  'Veteran', 'Pemuda', 'Kartini'];
export const DISTRICT_OFFICES = ['Kantor Camat', 'UPTD Puskesmas', 'Polsek', 'KUA Kecamatan', 'Koramil'];
export const REGENCY_SIGNS = ['Pemerintah', 'Dinas Pendidikan', 'Selamat Datang di', 'RSUD', 'Dinas Kesehatan'];
export const CITY_SIGNS = ['Pemerintah', 'Selamat Datang di', 'RSUD', 'Dinas Pendidikan'];
export const SHOP_WORDS = ['Motor', 'Cell', 'Printing', 'Mandiri'];

/** A place of worship that fits the regency's main religion. */
export function worshipPlace(rng: Rng, religion: Religion): string {
  if (religion === 'H') return `Pura ${pick(rng, TEMPLES)}`;
  if (religion === 'K' || (religion === 'X' && chance(rng, .3))) return `Gereja Katolik ${pick(rng, SAINTS)}`;
  if (religion === 'P' || (religion === 'X' && chance(rng, .5))) return `Gereja ${pick(rng, CHURCHES)}`;
  return `${pick(rng, ['Masjid', "Masjid Jami'", 'Musholla'])} ${pick(rng, MOSQUES)}`;
}
