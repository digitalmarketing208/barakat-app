// The app's one manifest store: bundled snapshot (src/data/tryon-manifest.json) + saved copy + network.
import { TRYON_ASSETS_URL, TRYON_INDEX_URL } from '../config';
import { usableApproved } from './approved';
import { manifestUrl } from './assets';
import { ManifestStore, Snapshot, createManifestStore } from './manifestStore';

type FS = typeof import('expo-file-system');
const file = (name = 'tryon-manifest.json') => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module (absent on web / Node tests)
  const fs = require('expo-file-system') as FS;
  return new fs.File(fs.Paths.document, name);
};

const stores = new Map<string, ManifestStore>();
export function manifestStore(base: string = TRYON_ASSETS_URL): ManifestStore {
  const source = manifestUrl(base);
  let s = stores.get(source);
  if (!s) {
    s = createManifestStore(source, {
      // required here so the list is parsed only when the try-on is first used
      bundled: () => require('../data/tryon-manifest.json') as Snapshot,
      read: async () => { const f = file(); return f.exists ? f.text() : null; },
      write: (text) => { const f = file(); if (!f.exists) f.create(); f.write(text); },
      fetch: (url, init) => fetch(url, init),
      now: Date.now,
    });
    stores.set(source, s);
  }
  return s;
}

/** The approved list (approved.ts). Nothing is shipped inside the app: until the list has been read once there is no button. */
let approved: ManifestStore | null = null;
export function approvedStore(): ManifestStore {
  const NAME = 'tryon-index.json';
  return (approved ??= createManifestStore(TRYON_INDEX_URL, {
    bundled: () => null,
    read: async () => { const f = file(NAME); return f.exists ? f.text() : null; },
    write: (text) => { const f = file(NAME); if (!f.exists) f.create(); f.write(text); },
    fetch: (url, init) => fetch(url, init),
    now: Date.now,
    usable: usableApproved,
    dropWhenGone: true,
  }));
}
export const resetManifestStores = () => { stores.clear(); approved = null; };
