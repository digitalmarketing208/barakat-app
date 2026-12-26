// Live check (Storefront API, read-only): for every product in the newest-arrivals collection, read the try-on
// measurement metafields exactly as the app does (fetchExtras -> resolveFrame) and compare with the Shopify manifest.
// Run: EXPO_PUBLIC_TRYON_APP_MANIFEST_URL=<manifest url> npx tsx --require ./scripts/test-setup.cjs scripts/tryon-meta-check.ts
import { gql } from '../src/shopify';
import { fetchExtras } from '../src/product/api';
import { tryOnAsset } from '../src/tryon/assets';
import { resolveFrame } from '../src/tryon/frameMeta';

(async () => {
  const d = await gql<{ collection: { products: { nodes: { handle: string }[] } } | null }>(
    'query($h:String!){ collection(handle:$h){ products(first:100, sortKey:CREATED, reverse:true){ nodes { handle } } } }', { h: 'new-arrivals-all-collections' });
  const coll = d.collection?.products.nodes.map((n) => n.handle) ?? [];
  // plus every product that has a prepared asset in the Shopify manifest
  const base = process.env.EXPO_PUBLIC_TRYON_APP_MANIFEST_URL ?? '';
  const man = base ? Object.keys(await (await fetch(base)).json() as Record<string, unknown>) : [];
  const handles = [...new Set([...man, ...coll])];
  console.log(`collection ${coll.length} + manifest ${man.length} = ${handles.length} products`);
  let full = 0, withAsset = 0, drift = 0; const missing: string[] = [];
  for (const h of handles) {
    const [x, a] = await Promise.all([fetchExtras(h), tryOnAsset(h)]);
    const r = resolveFrame({ asset: a, metafields: x?.metafields ?? null, cutAspect: 3 });
    if (r.meta.source === 'metafields' && r.meta.templeMm != null) full++; else missing.push(`${h} (${r.meta.missing.join(',')})`);
    if (a) { withAsset++; if ((r.driftMm ?? 0) > 0.5) drift++; }
    console.log(`${h.padEnd(40)} ${r.source.padEnd(10)} L${r.meta.lensMm ?? '?'}-B${r.meta.bridgeMm ?? '?'}-T${r.meta.templeMm ?? '?'} front ${r.spec?.widthMm.toFixed(1) ?? '-'}${r.driftMm != null ? ` drift ${r.driftMm}` : ''}`);
  }
  console.log(`\n${handles.length} products · all 3 metafields read: ${full} · prepared asset: ${withAsset} · asset/metafield drift > 0.5 mm: ${drift}`);
  if (missing.length) console.log('missing:', missing.join('; '));
  if (!handles.length || full + missing.length !== handles.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
