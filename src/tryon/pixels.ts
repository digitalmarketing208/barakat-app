// Pixels of a frame's picture on the phone (pixels.web.ts in the browser).
import type { FrameSource } from './frames';
import type { Pixels } from './fit3d';

/** Positions of red, green, blue and alpha in the pixel formats a phone may hand out. */
const RGBA: Record<string, [number, number, number, number]> = { RGBA: [0, 1, 2, 3], BGRA: [2, 1, 0, 3], ARGB: [1, 2, 3, 0], ABGR: [3, 2, 1, 0] };
/** Quarter of a millimetre per pixel is enough for the join, and four times less work than the full picture. */
const MAX_W = 500;

export async function readPixels(src: FrameSource): Promise<Pixels | null> {
  const uri = typeof src === 'string' ? src : src.uri;
  if (!uri.startsWith('file://')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- native module of the camera library, absent in Expo Go
  const { loadImage } = require('react-native-nitro-image') as typeof import('react-native-nitro-image');
  const made = [await loadImage({ filePath: uri })];
  try {
    const k = MAX_W / made[0].width;
    if (k < 1) made.push(await made[0].resizeAsync(MAX_W, Math.max(1, Math.round(made[0].height * k))));
    const raw = await made[made.length - 1].toRawPixelDataAsync(false), o = RGBA[raw.pixelFormat]; if (!o) return null;
    const d = new Uint8Array(raw.buffer), row = Math.floor(d.length / raw.height), out = new Uint8Array(raw.width * raw.height * 4);
    for (let y = 0, q = 0; y < raw.height; y++) for (let x = 0, p = y * row; x < raw.width; x++, p += 4, q += 4) { out[q] = d[p + o[0]]; out[q + 1] = d[p + o[1]]; out[q + 2] = d[p + o[2]]; out[q + 3] = d[p + o[3]]; }
    return { width: raw.width, height: raw.height, data: out };
  } finally { for (const i of made) { try { i.dispose(); } catch { /* already gone */ } } }
}

/** The picture made smaller by halves, so that every pixel counts. An arm squeezed by the turn of the head from its full size shows dotted edges. */
export async function shrink(src: FrameSource, w: number, h: number): Promise<FrameSource> {
  const uri = typeof src === 'string' ? src : src.uri;
  if (!uri.startsWith('file://')) return src;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- as above
  const { loadImage } = require('react-native-nitro-image') as typeof import('react-native-nitro-image');
  const made = [await loadImage({ filePath: uri })];
  try {
    for (let im = made[0]; im.width > w || im.height > h;) { im = await im.resizeAsync(Math.min(im.width, Math.max(w, Math.ceil(im.width / 2))), Math.min(im.height, Math.max(h, Math.ceil(im.height / 2)))); made.push(im); }
    const f = await made[made.length - 1].saveToTemporaryFileAsync('png', 100);
    return f.startsWith('file://') ? f : `file://${f}`;
  } finally { for (const i of made) { try { i.dispose(); } catch { /* already gone */ } } }
}
