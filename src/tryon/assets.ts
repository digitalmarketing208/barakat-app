// Prepared try-on assets: the product's own photo cut out once, offline (tools/build_assets.py), with its metric
// calibration. One manifest.json keyed by product handle sits next to the images at EXPO_PUBLIC_TRYON_ASSETS_URL.
// No manifest, or no entry for a product: the screen falls back to the on-device cut-out (cutout.ts) and the old fit.
import type { FrameSpec } from './fit3d';
import { TRYON_ASSETS_URL } from '../config';

export type TryOnAsset = { front: string; temple: string | null; spec: FrameSpec; tinted: boolean; review: boolean; /** lens-bridge-temple mm baked into the asset (from the metafields when it was built) */ mm?: [number, number, number] };
type Entry = { front: string; temple?: string; spec: FrameSpec; lens?: { kind?: string }; review?: boolean; mm?: unknown };

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);

/** Validates one manifest entry; a broken entry is ignored rather than drawn wrong. */
/** EXPO_PUBLIC_TRYON_ASSETS_URL is either a folder (…/manifest.json inside) or the manifest file itself (Shopify Files: .../tryon-manifest.json?v=…). */
export const isManifestFile = (base: string) => /\.json(\?|#|$)/i.test(base);
export const manifestUrl = (base: string) => (isManifestFile(base) ? base : `${base.replace(/\/+$/, '')}/manifest.json`);
const folderOf = (base: string) => (isManifestFile(base) ? base.replace(/[?#].*$/, '').replace(/\/[^/]*$/, '') : base.replace(/\/+$/, ''));

export function parseEntry(base: string, e: unknown): TryOnAsset | null {
  const x = e as Entry | null;
  const s = x?.spec;
  if (!x || typeof x.front !== 'string' || !s) return null;
  if (![s.w, s.h, s.widthMm, s.heightMm, s.cxFrac, s.cyFrac, s.bridgeUnderMm, s.hingeUpMm, s.hingeXMm].every(num)) return null;
  if (s.widthMm < 90 || s.widthMm > 190 || s.w < 50 || s.h < 20) return null;
  const join = (f: string) => (/^https?:\/\//.test(f) ? f : `${folderOf(base)}/${f}`);
  const t = s.temple && [s.temple.w, s.temple.h, s.temple.lengthMm, s.temple.heightMm, s.temple.attachFrac].every(num) && typeof x.temple === 'string';
  const mm = Array.isArray(x.mm) && x.mm.length === 3 && x.mm.every(num) ? (x.mm as [number, number, number]) : undefined;
  return { front: join(x.front), temple: t ? join(x.temple!) : null, spec: t ? s : { ...s, temple: undefined }, tinted: x.lens?.kind === 'tint', review: !!x.review, mm };
}

let manifest: Promise<Record<string, unknown>> | null = null;
let loadedFrom = '';

/** The asset for a product handle, or null. Never throws: any failure means "no prepared asset". */
export async function tryOnAsset(handle: string, base: string | undefined = TRYON_ASSETS_URL): Promise<TryOnAsset | null> {
  if (!base || !/^https:\/\//.test(base)) return null;
  if (!manifest || loadedFrom !== base) {
    loadedFrom = base;
    manifest = (async () => {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      try {
        const r = await fetch(manifestUrl(base), ctrl ? { signal: ctrl.signal } : undefined);
        return r.ok ? ((await r.json()) as Record<string, unknown>) : {};
      } catch { return {}; } finally { if (timer) clearTimeout(timer); }
    })();
    manifest.then((m) => { if (!Object.keys(m).length && loadedFrom === base) manifest = null; }).catch(() => { manifest = null; }); // retry next time
  }
  const m = await manifest;
  return parseEntry(base, m[handle]);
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
