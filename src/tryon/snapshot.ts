// One look at the camera preview for the hair and cloth test (probe.ts, cover.ts): the picture as shown, the face mesh in that very picture, and
// the cells along the side of the head. Android only: the iPhone camera library has no preview snapshot. Nothing is kept: the small copy for the
// face mesh is deleted at once.
import type { Image } from 'react-native-nitro-image';
import type { CameraTools } from './AutoCamera';
import { Sampler, patchBox, readCells } from './cover';
import { MeshResult, toLandmarks } from './iris';
import type { HeadLine, Probe } from './probe';

const ORDER: Record<string, [number, number, number, number]> = { // r, g, b, bytes per pixel
  RGBA: [0, 1, 2, 4], RGBX: [0, 1, 2, 4], BGRA: [2, 1, 0, 4], BGRX: [2, 1, 0, 4], ARGB: [1, 2, 3, 4], XRGB: [1, 2, 3, 4], ABGR: [3, 2, 1, 4], XBGR: [3, 2, 1, 4], RGB: [0, 1, 2, 3], BGR: [2, 1, 0, 3],
};
const MAX = 256;
/** Width of the copy for the face mesh. In a dark room a smaller one: the grain averages out. */
const MESH_W = 480, MESH_W_DARK = 240;
type Mesh = { detect(uri: string): Promise<MeshResult> };

/** The face mesh of a picture in memory. */
export async function meshOf(im: Image, mesh: Mesh, width: number): Promise<MeshResult | null> {
  const small = im.width > width ? await im.resizeAsync(width, Math.round((im.height * width) / im.width)) : im;
  let uri: string | null = null;
  try {
    const f = await small.saveToTemporaryFileAsync('jpg', 92); uri = f.startsWith('file://') ? f : `file://${f}`;
    return await mesh.detect(uri);
  } finally {
    if (small !== im) small.dispose();
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- native, only here
    if (uri) { try { new (require('expo-file-system') as typeof import('expo-file-system')).File(uri).delete(); } catch { /* the system empties the folder */ } }
  }
}

export type Look = { probe: Probe; cells: Float32Array };
/** 'no-picture' = the preview cannot be read on this phone; null = no usable face in it. */
export async function takeLook(tools: CameraTools | null, mesh: Mesh, head: HeadLine, view: { w: number; h: number }, focalPx: number, dark: boolean): Promise<Look | 'no-picture' | null> {
  const shot = await tools?.snapshot();
  if (!shot) return 'no-picture';
  const made: Image[] = [shot];
  try {
    const r = await meshOf(shot, mesh, dark ? MESH_W_DARK : MESH_W), lm = toLandmarks(r);
    if (!r || !lm) return null;
    const s = view.w / r.w, probe = head.find({ lm: lm.map((p) => ({ x: p.x * s, y: p.y * s, z: p.z * s })), w: view.w, h: view.h, focalPx });
    if (!probe) return null;
    const box = patchBox(probe, probe.pxPerMm), k = shot.width / view.w;
    const x0 = Math.max(0, Math.floor(box.x0 * k)), y0 = Math.max(0, Math.floor(box.y0 * k)), x1 = Math.min(shot.width, Math.ceil(box.x1 * k)), y1 = Math.min(shot.height, Math.ceil(box.y1 * k));
    if (x1 - x0 < 24 || y1 - y0 < 24) return null;
    let im = await shot.cropAsync(x0, y0, x1, y1); made.push(im);
    const q = Math.min(1, MAX / Math.max(im.width, im.height));
    if (q < 1) { im = await im.resizeAsync(Math.round(im.width * q), Math.round(im.height * q)); made.push(im); }
    const raw = await im.toRawPixelDataAsync(false), o = ORDER[raw.pixelFormat];
    if (!o) return 'no-picture';
    const d = new Uint8Array(raw.buffer), row = Math.floor(d.length / raw.height), kx = raw.width / (x1 - x0), ky = raw.height / (y1 - y0);
    const sample: Sampler = (x, y, out) => {
      const px = Math.floor((x * k - x0) * kx), py = Math.floor((y * k - y0) * ky);
      if (px < 0 || py < 0 || px >= raw.width || py >= raw.height) return false;
      const i = py * row + px * o[3];
      out[0] += d[i + o[0]]; out[1] += d[i + o[1]]; out[2] += d[i + o[2]]; return true;
    };
    return { probe, cells: readCells(sample, probe, probe.pxPerMm) };
  } finally { for (const i of made) { try { i.dispose(); } catch { /* already gone */ } } }
}
