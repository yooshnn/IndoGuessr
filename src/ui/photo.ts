/** Street View through the Maps Embed API. The next round's picture loads while the current
 * result is on screen. The top of the frame (Google's address card) is pushed out of view by CSS
 * while guessing. Without a key there are no photos and the sign shows on red. */
const KEY: string = import.meta.env.VITE_SV_KEY ?? '';
const WAIT_MS = 5000;

export const hasPhotos = (): boolean => !!KEY;

export function streetViewLink(pano: string, heading: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&pano=${encodeURIComponent(pano)}&heading=${heading}`;
}

/** Starts loading a panorama into `host` (hidden until shown); resolves when it has loaded,
 * or after a few seconds anyway. Resolves null without a key. */
export function loadPhoto(host: Element, pano: string, heading: number): Promise<HTMLIFrameElement | null> {
  return new Promise(resolve => {
    if (!KEY || !pano) return resolve(null);
    const f = document.createElement('iframe');
    f.className = 'wait';
    f.loading = 'eager';
    f.allowFullscreen = true;
    f.referrerPolicy = 'no-referrer-when-downgrade';
    f.title = 'Street View';
    const t = setTimeout(() => resolve(f), WAIT_MS);
    f.onload = () => { clearTimeout(t); resolve(f) };
    f.src = `https://www.google.com/maps/embed/v1/streetview?key=${KEY}&pano=${encodeURIComponent(pano)}&heading=${heading}&pitch=0&fov=90&language=en`;
    host.appendChild(f);
  });
}
