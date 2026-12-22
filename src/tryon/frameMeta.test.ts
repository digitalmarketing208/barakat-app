import { RIM_ALLOWANCE_MM, frameMmFromMeta, resolveFrame, specFromMeta } from './frameMeta';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };
// Storefront returns dimension metafields as JSON strings, exactly like this (custom namespace).
const dim = (key: string, v: number) => ({ namespace: 'custom', key, value: JSON.stringify({ value: v, unit: 'MILLIMETERS' }) });
const full = [dim('lens_width', 49), dim('bridge_width', 18), dim('temple_width', 135)];

{ const m = frameMmFromMeta(full);
  ok(m.source === 'metafields' && m.lensMm === 49 && m.bridgeMm === 18 && m.templeMm === 135 && m.missing.length === 0, 'reads all three metafields');
  ok(m.frontMm === 2 * 49 + 18 + RIM_ALLOWANCE_MM, 'front width from lens + bridge'); }
{ const m = frameMmFromMeta([{ namespace: 'custom', key: 'lens_width', value: '52' }, { namespace: 'custom', key: 'bridge_width', value: '17 mm' }]);
  ok(m.lensMm === 52 && m.bridgeMm === 17 && m.missing.join() === 'temple_width' && m.source === 'metafields', 'plain-text values, temple missing is fine'); }
{ const m = frameMmFromMeta([dim('lens_width', 49), dim('temple_width', 140)]);
  ok(m.source === 'partial' && m.frontMm === undefined && m.missing.join() === 'bridge_width', 'bridge missing: no size invented'); }
{ const m = frameMmFromMeta(null); ok(m.source === 'none' && m.missing.length === 3, 'no metafields'); }
{ const m = frameMmFromMeta([dim('lens_width', 400), dim('bridge_width', 18)]); ok(m.source === 'partial' && m.lensMm === undefined, 'absurd value ignored'); }
{ const m = frameMmFromMeta([null, dim('lens_width', 47), null, dim('bridge_width', 19)]); ok(m.frontMm === 128, 'null entries (unset metafields) skipped'); }

// the try-on pipeline: different metafields = different drawn size (the old code drew every frame at 2.2 x eye distance)
{ const a = resolveFrame({ asset: null, metafields: [dim('lens_width', 46), dim('bridge_width', 16)], cutAspect: 3 });
  const b = resolveFrame({ asset: null, metafields: [dim('lens_width', 55), dim('bridge_width', 17)], cutAspect: 3 });
  ok(a.source === 'metafields' && b.source === 'metafields', 'cut-out sized from metafields');
  ok(a.spec!.widthMm === 123 && b.spec!.widthMm === 142 && Math.abs(a.spec!.heightMm - 41) < 1e-9, 'widths follow the metafields');
  const c = resolveFrame({ asset: null, metafields: [dim('lens_width', 55)], cutAspect: 3 });
  ok(c.source === 'relative' && c.spec === null, 'missing bridge: clean fallback to the relative fit'); }
{ const spec = specFromMeta(frameMmFromMeta(full), 3)!; const asset = { spec: { ...spec, widthMm: 129.8 }, mm: [49, 18, 135] as [number, number, number] };
  const r = resolveFrame({ asset, metafields: full });
  ok(r.source === 'asset' && r.spec!.widthMm === 129.8 && r.driftMm === 0, 'prepared asset wins, metafields cross-checked');
  const r2 = resolveFrame({ asset, metafields: [dim('lens_width', 51), dim('bridge_width', 18)] });
  ok(r2.driftMm === 2, 'stale asset detected'); }
ok(specFromMeta(frameMmFromMeta(full), NaN) === null && specFromMeta(frameMmFromMeta(full), 0.8) === null, 'bad aspect rejected');

if (fail) process.exit(1);
console.log('tryon frame metafields ok');
