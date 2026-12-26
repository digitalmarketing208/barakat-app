// Reads the frame's own two pictures once: where the arms meet the front (unless the manifest says so) and the colour of its edge.
import { useEffect, useState } from 'react';
import type { TryOnAsset } from './assets';
import type { FrameImages } from './frames';
import { measureJoin } from './fit3d';
import { wallColour } from './arm';
import { readPixels } from './pixels';

type Rgb = [number, number, number];
export type FrameLook = { asset: TryOnAsset; /** colours of the side walls */ l: Rgb | null; r: Rgb | null; ready: boolean };
const seen = new Map<string, FrameLook>();

/** The asset with its join filled in, and the edge colours. The arms wait for this (a moment); the front does not. */
export function useFrameLook(asset: TryOnAsset | null, imgs: FrameImages): FrameLook | null {
  const [, done] = useState(0);
  const key = asset ? `${asset.front}|${asset.temple}` : '', front = imgs.front, temple = imgs.temple;
  useEffect(() => {
    if (!asset?.spec.temple || !front || seen.has(key)) return;
    let live = true;
    (async () => {
      let out: FrameLook = { asset, l: null, r: null, ready: true };
      try {
        const f = await readPixels(front), T = asset.spec.temple!;
        if (f) {
          const join = T.join ?? measureJoin(f, temple ? await readPixels(temple).catch(() => null) : null, asset.spec);
          const spec = join ? { ...asset.spec, temple: { ...T, join } } : asset.spec;
          const l = join ? wallColour(f, spec, join.l, -1) : null, r = join ? wallColour(f, spec, join.r, 1) : null;
          // no picture of the arm: drawn in the colour of the front's edge
          out = { asset: { ...asset, spec, armRgb: asset.armRgb ?? l ?? r ?? undefined }, l, r, ready: true };
        }
      } catch { /* the arm of the manifest as it is, without side walls */ }
      seen.set(key, out);
      if (live) done((n) => n + 1);
    })();
    return () => { live = false; };
  }, [asset, front, temple, key]);
  if (!asset) return null;
  return seen.get(key) ?? { asset, l: null, r: null, ready: false };
}
