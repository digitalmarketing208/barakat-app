// Copies the live try-on manifest into the app (src/data/tryon-manifest.json) so the list of frames and their
// millimetres ship inside the build. Run before a release: node scripts/tryon-snapshot.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const config = readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8');
const base = config.match(/TRYON_MANIFEST_DEFAULT = '([^']+)'/)?.[1];
if (!base) throw new Error('TRYON_MANIFEST_DEFAULT not found in src/config.ts');
const r = await fetch(`${base}&bo=${Date.now()}`); // skip the CDN's year-long cache
if (!r.ok) throw new Error(`manifest ${r.status}`);
const data = {};
for (const [handle, e] of Object.entries(await r.json())) {
  if (typeof e?.front !== 'string' || !e.spec) continue;
  // only what src/tryon/assets.ts reads
  data[handle] = { front: e.front, temple: e.temple, spec: e.spec, lens: e.lens ? { kind: e.lens.kind } : undefined, review: e.review || undefined, mm: e.mm };
}
if (!Object.keys(data).length) throw new Error('no usable entries');
writeFileSync(new URL('../src/data/tryon-manifest.json', import.meta.url), JSON.stringify({ generatedAt: Date.now(), source: base, data }));
console.log(`${Object.keys(data).length} frames`);
