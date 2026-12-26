// Prepared try-on assets: the product's own photo cut out once, offline (tools/build_assets.py), with its metric
// calibration. One manifest.json keyed by product handle sits next to the images at TRYON_ASSETS_URL
// (config.ts).
// No manifest, or no entry for a product: the screen falls back to the on-device cut-out (cutout.ts) and the old fit.
import type { EndPiece, FrameSpec } from './fit3d';
import { approvedMap, variantNo } from './approved';
import { TRYON_ASSETS_URL } from '../config';

export type TryOnAsset = { front: string; temple: string | null; spec: FrameSpec; tinted: boolean; review: boolean; /** lens-bridge-temple mm baked into the asset (from the metafields when it was built) */ mm?: [number, number, number]; /** no side photo: the arm is drawn in this colour */ armRgb?: [number, number, number] };
type Entry = { front: string; temple?: string; spec: FrameSpec; lens?: { kind?: string }; review?: boolean; mm?: unknown; arm?: { rgb?: unknown }; /** other colours of the product, by variant number */ colors?: Record<string, Partial<Entry>> };

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);

/** Validates one manifest entry; a broken entry is ignored rather than drawn wrong. */
/** TRYON_ASSETS_URL is either a folder (…/manifest.json inside) or the manifest file itself (Shopify Files: .../tryon-app-manifest.json?v=…). */
export const isManifestFile = (base: string) => /\.json(\?|#|$)/i.test(base);
export const manifestUrl = (base: string) => (isManifestFile(base) ? base : `${base.replace(/\/+$/, '')}/manifest.json`);
const folderOf = (base: string) => (isManifestFile(base) ? base.replace(/[?#].*$/, '').replace(/\/[^/]*$/, '') : base.replace(/\/+$/, ''));

export function parseEntry(base: string, e: unknown, variant?: string | null): TryOnAsset | null {
  const all = e as Entry | null;
  // the entry itself is the colour of the main photo; the others have pictures of their own
  const own = variant ? all?.colors?.[variantNo(variant)] : undefined;
  const x: Entry | null = all && own?.front ? { ...all, temple: undefined, arm: undefined, ...own, spec: own.spec ?? all.spec } : all;
  let s = x?.spec;
  if (!x || typeof x.front !== 'string' || !s) return null;
  if (![s.w, s.h, s.widthMm, s.heightMm, s.cxFrac, s.cyFrac, s.bridgeUnderMm, s.hingeUpMm, s.hingeXMm].every(num)) return null;
  if (s.widthMm < 90 || s.widthMm > 190 || s.w < 50 || s.h < 20) return null;
  const join = (f: string) => (/^https?:\/\//.test(f) ? f : `${folderOf(base)}/${f}`);
  const rgb = x.arm?.rgb;
  const armRgb = s.temple && typeof x.temple !== 'string' && Array.isArray(rgb) && rgb.length === 3 && rgb.every(num) ? (rgb as [number, number, number]) : undefined;
  const t = s.temple && [s.temple.w, s.temple.h, s.temple.lengthMm, s.temple.heightMm, s.temple.attachFrac].every(num) && typeof x.temple === 'string';
  const mm = Array.isArray(x.mm) && x.mm.length === 3 && x.mm.every(num) ? (x.mm as [number, number, number]) : undefined;
  // where the arm meets the front (tools: measureJoin); a broken one is left out and measured on the phone
  const J = s.temple?.join, opt = (v: unknown) => v === undefined || num(v), piece = (q?: EndPiece) => !!q && opt(q.metal) && [q.x, q.xIn, q.top, q.bot].every(num) && q.x > q.xIn && q.top > q.bot;
  if (J && !(piece(J.l) && piece(J.r) && opt(J.metal) && num(J.t0) && num(J.t1) && J.t1 > J.t0)) s = { ...s, temple: { ...s.temple!, join: undefined } };
  return { front: join(x.front), temple: t ? join(x.temple!) : null, armRgb, spec: t || armRgb ? s : { ...s, temple: undefined }, tinted: x.lens?.kind === 'tint', review: !!x.review, mm };
}

/** The asset for a product handle, or null. Never throws: any failure means "no prepared asset". */
export async function tryOnAsset(handle: string, base: string | undefined = TRYON_ASSETS_URL, variant?: string | null): Promise<TryOnAsset | null> {
  if (!base || !/^https:\/\//.test(base)) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- store.ts imports this module
    const m = await (require('./store') as typeof import('./store')).manifestStore(base).get();
    return parseEntry(base, m[handle], variant);
  } catch { return null; }
}

/** The asset for a frame in one colour, only when the approved list names both. No variant = the first listed colour. */
export async function approvedAsset(handle: string, variant?: string | null): Promise<TryOnAsset | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- store.ts imports this module
    const ids = approvedMap(await (require('./store') as typeof import('./store')).approvedStore().get()).get(handle);
    const v = variant ? variantNo(variant) : ids?.[0];
    return ids && v && ids.includes(v) ? await tryOnAsset(handle, TRYON_ASSETS_URL, v) : null;
  } catch { return null; }
}

/** Arm layout inside the frame's own box, so the arms inherit the frame's smoothing, roll and gestures. */
export function templeBox(spec: FrameSpec, side: -1 | 1, frameWidthPx: number): { left: number; top: number; height: number } | null {
  const t = spec.temple;
  if (!t) return null;
  const pxPerMm = frameWidthPx / spec.widthMm;
  const height = t.heightMm * pxPerMm;
  return {
    left: (spec.cxFrac * spec.widthMm + side * spec.hingeXMm - (spec.centreOffMm ?? 0)) * pxPerMm,
    top: (spec.cyFrac * spec.heightMm - spec.hingeUpMm) * pxPerMm - t.attachFrac * height,
    height,
  };
}
