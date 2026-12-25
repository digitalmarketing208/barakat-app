// CI only: copied into the emulator build (never part of the app). Times the try-on's real file-system path on
// Android and prints one line to logcat: BOSELFTEST {json}.
import { File } from 'expo-file-system';
import { FaceMesh } from '../modules/barakat-face-mesh/src';
import { tryOnAsset } from './tryon/assets';
import { frameCache } from './tryon/frames';
import { loadTryOnIndex, tryOnHandles } from './tryon/index';

async function run() {
  const out: Record<string, unknown> = {};
  const t = async <T>(f: () => Promise<T>): Promise<[number, T]> => { const a = performance.now(); const r = await f(); return [Math.round(performance.now() - a), r]; };
  try {
    out.listMs = (await t(() => loadTryOnIndex()))[0];
    out.frames = tryOnHandles().length;
    const c = frameCache()!;
    out.before = await c.stats();
    const rows = [];
    for (const h of tryOnHandles().slice(0, 6)) {
      const a = (await tryOnAsset(h))!;
      try {
        const [ms] = await t(() => Promise.all([c.ensure(a.front), a.temple ? c.ensure(a.temple) : null]));
        const [again, uri] = await t(() => c.ensure(a.front));
        rows.push({ ms, again, bytesOnDisk: new File(uri).size });
      } catch (e) { rows.push({ error: String(e) }); }
    }
    out.rows = rows;
    out.after = await c.stats();
    if (FaceMesh) { const [ms, r] = await t(() => FaceMesh!.load()); out.modelLoad = { ms, ...r }; }
  } catch (e) { out.error = String(e); }
  console.log('BOSELFTEST ' + JSON.stringify(out));
}
setTimeout(run, 6000);
