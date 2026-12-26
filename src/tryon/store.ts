// The app's two try-on files (config.ts), each with a copy saved on the phone: the approved list and the manifest with the
// cut-outs. Nothing is shipped inside the build and nothing of an older version is used: until both have been read, no button.
import { TRYON_ASSETS_URL, TRYON_INDEX_URL } from '../config';
import { usableApproved } from './approved';
import { manifestUrl } from './assets';
import { ManifestStore, createManifestStore } from './manifestStore';

type FS = typeof import('expo-file-system');
const file = (name: string) => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module (absent on web / Node tests)
  const fs = require('expo-file-system') as FS;
  return new fs.File(fs.Paths.document, name);
};
/** Saved by versions before the app had files of its own (the website's 174 old cut-outs). */
const OLD = ['tryon-manifest.json', 'tryon-index.json'];
let cleaned = false;
function removeOld() {
  if (cleaned) return; cleaned = true;
  for (const n of OLD) { try { const f = file(n); if (f.exists) f.delete(); } catch { /* no file system, or in use: it is not read anyway */ } }
}

const make = (source: string, name: string, usable?: (x: unknown) => boolean) => createManifestStore(source, {
  read: async () => { removeOld(); const f = file(name); return f.exists ? f.text() : null; },
  write: (text) => { const f = file(name); if (!f.exists) f.create(); f.write(text); },
  fetch: (url, init) => fetch(url, init),
  now: Date.now,
  usable,
  strict: true,
});

const stores = new Map<string, ManifestStore>();
export function manifestStore(base: string = TRYON_ASSETS_URL): ManifestStore {
  const source = manifestUrl(base);
  let s = stores.get(source);
  if (!s) stores.set(source, s = make(source, 'tryon-app-manifest.json'));
  return s;
}

/** The approved list (approved.ts). */
let approved: ManifestStore | null = null;
export const approvedStore = (): ManifestStore => (approved ??= make(TRYON_INDEX_URL, 'tryon-app-index.json', usableApproved));
export const resetManifestStores = () => { stores.clear(); approved = null; cleaned = false; };
