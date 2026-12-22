// The frame's real millimetres for the try-on, read from the product's Shopify metafields
// (custom.lens_width, custom.bridge_width, custom.temple_width). Until Dec 2026 the try-on never read them
// (fixed 2.2 x eye-distance width); the size card on the product page did. Pure, no React.
import type { FrameSpec } from './fit3d';
import { parseFit, type RawMeta } from '../product/fit';

export type FrameMm = {
  lensMm?: number; bridgeMm?: number; templeMm?: number;
  /** Width of the front (hinge to hinge), mm. */
  frontMm?: number;
  /** metafields = lens + bridge read; partial = one of them missing (size falls back); none = no measurements. */
  source: 'metafields' | 'partial' | 'none';
  missing: ('lens_width' | 'bridge_width' | 'temple_width')[];
};

/**
 * Rim + end-piece allowance: the front is wider than lens + bridge + lens. Median over the 12 calibrated
 * newest arrivals (front width from the photo minus 2 x lens - bridge): 15 mm, range 12-18.
 */
export const RIM_ALLOWANCE_MM = 15;

export function frameMmFromMeta(metafields: (RawMeta | null)[] | null | undefined): FrameMm {
  const fit = parseFit({ metafields: metafields ?? [] }) ?? {};
  const missing: FrameMm['missing'] = [];
  if (fit.lens == null) missing.push('lens_width');
  if (fit.bridge == null) missing.push('bridge_width');
  if (fit.temple == null) missing.push('temple_width');
  const out: FrameMm = { lensMm: fit.lens, bridgeMm: fit.bridge, templeMm: fit.temple, source: 'none', missing };
  if (fit.lens != null && fit.bridge != null) {
    out.frontMm = 2 * fit.lens + fit.bridge + RIM_ALLOWANCE_MM;
    out.source = 'metafields';
  } else if (fit.width != null) {
    out.frontMm = fit.width; out.source = 'partial';
  } else if (fit.lens != null || fit.bridge != null) {
    out.source = 'partial'; // one value alone cannot size the frame
  }
  return out;
}

/**
 * A FrameSpec for a frame with no prepared asset (on-device cut-out of the product photo): width from the
 * metafields, height from the cut-out's aspect, the rest typical values. null = no usable measurements
 * (the caller keeps the old relative fit).
 */
export function specFromMeta(m: FrameMm, imageAspect: number): FrameSpec | null {
  if (!m.frontMm || !(imageAspect > 1) || !Number.isFinite(imageAspect)) return null;
  const widthMm = m.frontMm, heightMm = widthMm / imageAspect;
  return {
    w: 1000, h: Math.round(1000 / imageAspect), widthMm, heightMm,
    cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 8, hingeUpMm: Math.min(14, heightMm * 0.3), hingeXMm: widthMm / 2, centreOffMm: 0,
  };
}

/** Prepared asset vs live metafields: mm difference per value (asset built from older metafields = stale). */
export function assetMetaDrift(assetMm: [number, number, number] | undefined, m: FrameMm): number | null {
  if (!assetMm || m.lensMm == null || m.bridgeMm == null) return null;
  return Math.max(Math.abs(assetMm[0] - m.lensMm), Math.abs(assetMm[1] - m.bridgeMm), m.templeMm != null ? Math.abs(assetMm[2] - m.templeMm) : 0);
}

export type ResolvedFrame = { spec: FrameSpec | null; source: 'asset' | 'metafields' | 'relative'; meta: FrameMm; driftMm: number | null };

/**
 * What the try-on draws for one product. Order: prepared asset (photo-exact, calibrated from the metafields when it
 * was built), else the on-device cut-out sized from the live metafields, else the old relative fit (no mm).
 */
export function resolveFrame(o: { asset: { spec: FrameSpec; mm?: [number, number, number] } | null | undefined; metafields: (RawMeta | null)[] | null | undefined; cutAspect?: number | null }): ResolvedFrame {
  const meta = frameMmFromMeta(o.metafields);
  if (o.asset) return { spec: o.asset.spec, source: 'asset', meta, driftMm: assetMetaDrift(o.asset.mm, meta) };
  const spec = o.cutAspect ? specFromMeta(meta, o.cutAspect) : null;
  return { spec, source: spec ? 'metafields' : 'relative', meta, driftMm: null };
}
