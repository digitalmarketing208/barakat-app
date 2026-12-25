// The app's own fit code on the lab's faces: node app_path.mjs cases.json out.json   (bundled from src/tryon by esbuild at run time)
// cases: [{eyes:[{x,y},{x,y}], nose, faceW, yaw, w, h, pd|null, kids, spec}]  -> solveLayers affine
import { readFileSync, writeFileSync } from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
import { createRequire } from 'module'; const { build } = createRequire(import.meta.url)(process.env.ESBUILD || 'esbuild');
const here = path.dirname(fileURLToPath(import.meta.url)); const r = await build({ entryPoints: [path.join(here, '../src/tryon/fit3d.ts')], bundle: true, format: 'esm', write: false });
const F = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
const C = JSON.parse(readFileSync(process.argv[2]));
writeFileSync(process.argv[3], JSON.stringify(C.map((c) => { const mid = (c.eyes[0].x + c.eyes[1].x) / 2, dir = Math.sign(c.nose.x - mid) || 1;   // same call as TryOnScreen.onFace
  const m = F.measureFromEyes({ leftEye: c.eyes[0], rightEye: c.eyes[1], yawDeg: dir * Math.abs(c.yaw), pitchDeg: 0, faceWidthPx: c.faceW }, { w: c.w, h: c.h, pdMm: c.pd ?? undefined, kids: c.kids }); if (!m) return null; const L = F.solveLayers(m, c.spec); return { a: L.affine, pd: m.pdMm }; })));
