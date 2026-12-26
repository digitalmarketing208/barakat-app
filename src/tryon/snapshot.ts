// A few pixels of the camera preview for the arm test (cover.ts). Android only: the iPhone camera library has no preview snapshot.
import type { CameraTools } from './AutoCamera';
import type { Pixel } from './cover';

const ORDER: Record<string, [number, number, number, number]> = { // r, g, b, bytes per pixel
  RGBA: [0, 1, 2, 4], RGBX: [0, 1, 2, 4], BGRA: [2, 1, 0, 4], BGRX: [2, 1, 0, 4], ARGB: [1, 2, 3, 4], XRGB: [1, 2, 3, 4], ABGR: [3, 2, 1, 4], XBGR: [3, 2, 1, 4], RGB: [0, 1, 2, 3], BGR: [2, 1, 0, 3],
};
const MAX = 200;

/** Reads the box (view px) out of a preview snapshot, at most 200 px wide or high. Everything native runs off the JS thread. */
export async function readBox(tools: CameraTools | null, viewW: number, box: { x0: number; y0: number; x1: number; y1: number }): Promise<Pixel | null> {
  const shot = await tools?.snapshot();
  if (!shot) return null;
  const made = [shot];
  try {
    const k = shot.width / viewW;
    const x0 = Math.max(0, Math.floor(box.x0 * k)), y0 = Math.max(0, Math.floor(box.y0 * k)), x1 = Math.min(shot.width, Math.ceil(box.x1 * k)), y1 = Math.min(shot.height, Math.ceil(box.y1 * k));
    if (x1 - x0 < 24 || y1 - y0 < 12) return null;
    let im = await shot.cropAsync(x0, y0, x1, y1); made.push(im);
    const s = Math.min(1, MAX / Math.max(im.width, im.height));
    if (s < 1) { im = await im.resizeAsync(Math.round(im.width * s), Math.round(im.height * s)); made.push(im); }
    const raw = await im.toRawPixelDataAsync(false), o = ORDER[raw.pixelFormat];
    if (!o) return null;
    const d = new Uint8Array(raw.buffer), row = Math.floor(d.length / raw.height), kx = raw.width / (x1 - x0), ky = raw.height / (y1 - y0);
    return (x, y) => {
      const px = Math.floor((x * k - x0) * kx), py = Math.floor((y * k - y0) * ky);
      if (px < 0 || py < 0 || px >= raw.width || py >= raw.height) return null;
      const i = py * row + px * o[3];
      return [d[i + o[0]], d[i + o[1]], d[i + o[2]]];
    };
  } catch { return null; } finally { for (const i of made) { try { i.dispose(); } catch { /* already gone */ } } }
}
