// Prescription photos kept on the phone: files in the app's document folder, the list in AsyncStorage.
// Nothing is uploaded; the customer sends a photo to Barakat on WhatsApp when they choose to.
// Health data: the stored file is AES-encrypted with the device-only vault key, so iCloud / device backups only hold
// ciphertext. A decrypted copy for display lives in the cache folder, which is never backed up.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { vaultOpenBytes, vaultSealBytes } from '../auth/vault';

const KEY = 'rx.saved.v1';
const MAX = 6;
const VIEW_DIR = 'rx-view';

/** uri = viewable file (decrypted cache copy when `enc`); store = encrypted file in documents. */
export type SavedRx = { id: string; uri: string; addedAt: number; orderNo?: string; enc?: boolean; store?: string; ext?: string };

/** Friendly text for a save that could not be encrypted (we never fall back to plain text on a phone). */
export const RX_SEAL_ERROR = {
  ar: 'تعذر حفظ الوصفة بشكل آمن على هذا الجهاز. لم يتم حفظ الصورة، أرسلها مباشرة عبر واتساب أو حاول مرة أخرى',
  en: 'Your prescription could not be stored securely on this phone, so it was not saved. Send it on WhatsApp directly or try again.',
};
export class RxSealError extends Error {
  readonly code = 'rx_seal_failed';
  constructor() { super(RX_SEAL_ERROR.en); this.name = 'RxSealError'; }
}
export const isRxSealError = (e: unknown): e is RxSealError => e instanceof RxSealError || (e as { code?: string } | null)?.code === 'rx_seal_failed';
/** Message for an Alert after saveRx failed, or null to use the screen's own generic text. */
export const rxErrorMessage = (e: unknown, lang: 'ar' | 'en'): string | null => (isRxSealError(e) ? RX_SEAL_ERROR[lang] : null);

// Only the web preview may keep a photo unencrypted (it has no Keychain / Keystore).
const plainAllowed = () => Platform.OS === 'web';

// Every read-modify-write of the list goes through this queue, so a concurrent listRx can never drop a new entry
// (which would orphan its encrypted file).
let lock: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = lock.then(fn, fn);
  lock = run.catch(() => {});
  return run;
}

const readList = async (): Promise<SavedRx[]> => {
  const raw = await AsyncStorage.getItem(KEY);
  const v = raw ? (JSON.parse(raw) as unknown) : [];
  return Array.isArray(v) ? (v as SavedRx[]) : [];
};
const writeList = (list: SavedRx[]) => AsyncStorage.setItem(KEY, JSON.stringify(list.map((r) => (r.enc ? { ...r, uri: '' } : r))));

const viewFolder = () => {
  const d = new Directory(Paths.cache, VIEW_DIR);
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return d;
};
const viewName = (r: SavedRx) => `rx-${r.id}.${r.ext ?? 'jpg'}`;

/** Deletes every decrypted view copy (sign-out, clear data). Never throws. */
export function clearRxViews(): void {
  try { const d = new Directory(Paths.cache, VIEW_DIR); if (d.exists) d.delete(); } catch { /* nothing to clear */ }
}

/** Account deletion: every saved prescription photo (encrypted files, view copies) and the list. Never throws. */
export function clearAllRx(): Promise<void> {
  return locked(async () => {
    clearRxViews();
    try { const d = new Directory(Paths.document, 'prescriptions'); if (d.exists) d.delete(); } catch { /* nothing to clear */ }
    await AsyncStorage.removeItem(KEY).catch(() => {});
  }).catch(() => {});
}

/** Deletes view copies that no longer belong to a saved entry. */
function pruneViews(list: SavedRx[]) {
  try {
    const d = new Directory(Paths.cache, VIEW_DIR);
    if (!d.exists) return;
    const keep = new Set(list.filter((r) => r.enc).map(viewName));
    for (const f of d.list()) { if (!(f instanceof File) || !keep.has(f.name)) { try { f.delete(); } catch { /* ignore */ } } }
  } catch { /* best effort */ }
}

type ViewResult = { kind: 'ok'; rx: SavedRx } | { kind: 'missing' } | { kind: 'unavailable' };

/** Makes sure the decrypted view copy exists. 'missing' = the stored file is gone; 'unavailable' = cannot open it now. */
async function ensureView(r: SavedRx): Promise<ViewResult> {
  try {
    if (!r.enc || !r.store) return new File(r.uri).exists ? { kind: 'ok', rx: r } : { kind: 'missing' };
    const store = new File(r.store);
    if (!store.exists) return { kind: 'missing' };
    const view = new File(viewFolder(), viewName(r));
    if (!view.exists) {
      const plain = await vaultOpenBytes(await store.bytes());
      if (!plain) return { kind: 'unavailable' }; // keychain locked / key missing: keep the entry, skip it for now
      view.write(plain);
    }
    return { kind: 'ok', rx: { ...r, uri: view.uri } };
  } catch { return { kind: 'unavailable' }; }
}

/** Encrypts an older plain-text entry in place (one-time migration). */
async function sealEntry(r: SavedRx): Promise<SavedRx> {
  if (r.enc) return r;
  try {
    const src = new File(r.uri);
    if (!src.exists) return r;
    const sealed = await vaultSealBytes(await src.bytes());
    if (!sealed) return r; // cannot encrypt right now: keep as is and retry next time
    const ext = (/\.(\w+)$/.exec(r.uri)?.[1] ?? 'jpg').toLowerCase();
    const store = new File(folder(), `rx-${r.id}.bin`);
    store.write(sealed);
    src.delete();
    return { ...r, enc: true, store: store.uri, ext };
  } catch { return r; }
}

const deleteEntry = (r: SavedRx) => {
  for (const u of [r.store, r.enc ? undefined : r.uri]) { if (u) { try { new File(u).delete(); } catch { /* already gone */ } } }
  try { const v = new File(viewFolder(), viewName(r)); if (v.exists) v.delete(); } catch { /* ignore */ }
};

const folder = () => {
  const d = new Directory(Paths.document, 'prescriptions');
  if (!d.exists) d.create({ idempotent: true, intermediates: true });
  return d;
};

/** True when the uri is inside the app's own cache / temporary folder (image picker and camera copies). */
function isAppTemp(uri: string): boolean {
  if (!/^file:\/\//i.test(uri)) return false; // ph://, content:// … belong to the photo library: never delete
  if (uri.includes('/../')) return false;
  try {
    const cache = Paths.cache.uri.replace(/\/?$/, '/');
    return uri.startsWith(cache) && !uri.startsWith(cache + VIEW_DIR + '/');
  } catch { return false; }
}

function listRxNow(): Promise<SavedRx[]> {
  return locked(async () => {
    const all = await readList();
    const sealed = await Promise.all(all.map(sealEntry));
    const views = await Promise.all(sealed.map(ensureView));
    // Drop only entries whose stored file is really gone; a file that cannot be opened right now stays listed in
    // storage (hidden this time) so its encrypted file is never orphaned.
    const keep = sealed.filter((_, i) => views[i].kind !== 'missing');
    const changed = keep.length !== all.length || sealed.some((r, i) => r !== all[i]);
    if (changed) await writeList(keep);
    pruneViews(keep);
    return views.flatMap((v) => (v.kind === 'ok' ? [v.rx] : []));
  });
}

export async function listRx(): Promise<SavedRx[]> {
  try { return await listRxNow(); } catch { return []; }
}

/**
 * Seals a picked or captured image into the app's own storage and remembers it (newest first).
 * Throws RxSealError on iOS / Android when the photo cannot be encrypted: it is never stored in plain text there.
 * The picker / camera temp copy is deleted after sealing (photo library files are never touched).
 */
export async function saveRx(sourceUri: string): Promise<SavedRx> {
  const id = String(Date.now());
  const ext = (/\.(jpe?g|png|heic|webp)$/i.exec(sourceUri)?.[1] ?? 'jpg').toLowerCase();
  const src = new File(sourceUri);
  const sealed = await vaultSealBytes(await src.bytes());
  let item: SavedRx;
  if (sealed) {
    const store = new File(folder(), `rx-${id}.bin`);
    store.write(sealed);
    item = { id, uri: '', addedAt: Date.now(), enc: true, store: store.uri, ext };
    if (isAppTemp(sourceUri)) { try { src.delete(); } catch { /* already gone */ } }
  } else {
    if (!plainAllowed()) throw new RxSealError(); // fail closed on phones
    const dest = new File(folder(), `rx-${id}.${ext}`); // web preview only: no crypto there
    await src.copy(dest);
    item = { id, uri: dest.uri, addedAt: Date.now() };
  }
  try {
    await locked(async () => {
      const next = [item, ...(await readList().catch(() => [] as SavedRx[]))];
      await writeList(next.slice(0, MAX));
      for (const old of next.slice(MAX)) deleteEntry(old);
    });
  } catch (e) { deleteEntry(item); throw e; } // not listed: do not leave its file behind
  const v = await ensureView(item);
  return v.kind === 'ok' ? v.rx : item;
}

export async function removeRx(id: string): Promise<SavedRx[]> {
  await locked(async () => {
    const list = await readList().catch(() => [] as SavedRx[]);
    const hit = list.find((r) => r.id === id);
    if (hit) deleteEntry(hit);
    await writeList(list.filter((r) => r.id !== id)).catch(() => {});
  }).catch(() => {});
  return listRx();
}

export async function setRxOrder(id: string, orderNo: string): Promise<void> {
  await locked(async () => {
    const list = await readList();
    await writeList(list.map((r) => (r.id === id ? { ...r, orderNo: orderNo || undefined } : r)));
  }).catch(() => {});
}

export const mimeOf = (uri: string) => (/\.png$/i.test(uri) ? 'image/png' : /\.webp$/i.test(uri) ? 'image/webp' : /\.heic$/i.test(uri) ? 'image/heic' : 'image/jpeg');
