// Run: npx tsx src/auth/vault.test.ts   (SecureStore, AsyncStorage and expo-crypto are mocked)
import assert from 'node:assert/strict';
import Module from 'node:module';

const store = new Map<string, string>();
const secureStore = {
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
  getItemAsync: async (k: string) => store.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => { store.set(k, v); },
  deleteItemAsync: async (k: string) => { store.delete(k); },
};
const removed: string[] = [];
const asyncStorage = { getItem: async () => null, setItem: async () => {}, removeItem: async (k: string) => { removed.push(k); },
  getAllKeys: async () => ['vault.profile', 'vault.rx.1', 'lang'], multiRemove: async (ks: string[]) => { removed.push(...ks); } };
let generated = 0;
class FakeKey {
  constructor(readonly id: string) {}
  static async generate() { generated++; return new FakeKey('k' + generated); }
  static import(s: string) { return new FakeKey(s); }
  async encoded() { return this.id; }
}
const expoCrypto = {
  AESEncryptionKey: FakeKey,
  aesEncryptAsync: async (b: Uint8Array, k: FakeKey) => ({ combined: async () => Uint8Array.from([...b, k.id.length]) }),
  aesDecryptAsync: async (s: Uint8Array) => s.slice(0, -1),
  AESSealedData: { fromCombined: (b: Uint8Array) => b },
};

const mocks: Record<string, unknown> = {
  'expo-secure-store': secureStore,
  '@react-native-async-storage/async-storage': { __esModule: true, default: asyncStorage },
  'expo-crypto': expoCrypto,
};
type Loader = (req: string, parent: unknown, isMain: boolean) => unknown;
const M = Module as unknown as { _load: Loader };
const orig = M._load;
M._load = function (req, parent, isMain) { return req in mocks ? mocks[req] : orig.call(this, req, parent, isMain); };

// eslint-disable-next-line @typescript-eslint/no-require-imports
const vault = require('./vault') as typeof import('./vault');

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  store.clear(); generated = 0; vault.__resetVaultKeyForTests();
  await fn();
  passed++; console.log('ok', name);
}

(async () => {
  await test('open (no create) racing seal (create) still seals', async () => {
    let release!: () => void;
    const held = new Promise<void>((r) => { release = r; });
    const realGet = secureStore.getItemAsync;
    let first = true;
    secureStore.getItemAsync = async (k: string) => { if (first) { first = false; await held; } return realGet(k); };
    const opening = vault.vaultOpenBytes(Uint8Array.from([1, 2, 3])); // getKey(false) in flight
    const sealing = vault.vaultSealBytes(Uint8Array.from([9])); // concurrent getKey(true)
    release();
    assert.equal(await opening, null); // no key existed yet
    const sealed = await sealing;
    assert.ok(sealed, 'seal must not return null because a read-only lookup was in flight');
    assert.equal(generated, 1);
    secureStore.getItemAsync = realGet;
  });

  await test('concurrent creates share one generated key', async () => {
    const [a, b, c] = await Promise.all([1, 2, 3].map((n) => vault.vaultSealBytes(Uint8Array.from([n]))));
    assert.ok(a && b && c);
    assert.equal(generated, 1);
    assert.equal(store.size, 1);
  });

  await test('existing key is reused, read-only lookup returns it', async () => {
    store.set('bo.vault.key', 'saved');
    const sealed = await vault.vaultSealBytes(Uint8Array.from([5, 6]));
    assert.ok(sealed);
    assert.deepEqual([...(await vault.vaultOpenBytes(sealed!))!], [5, 6]);
    assert.equal(generated, 0);
  });

  await test('missing key on read-only lookup is retried later', async () => {
    assert.equal(await vault.vaultOpenBytes(Uint8Array.from([1, 0])), null);
    store.set('bo.vault.key', 'later');
    assert.deepEqual([...(await vault.vaultOpenBytes(Uint8Array.from([7, 0])))!], [7]);
  });

  await test('vaultWipe removes the entries and the device key, so old sealed data cannot be opened', async () => {
    removed.length = 0;
    const sealed = await vault.vaultSealBytes(Uint8Array.from([4, 2]));
    assert.ok(sealed); assert.ok(store.has('bo.vault.key'));
    store.set('bo.v.rewards.me.n', '1'); store.set('bo.v.rewards.me.0', 'x');
    await vault.vaultWipe(['rewards.me']);
    assert.equal(store.size, 0, 'key and secure-store chunks gone');
    assert.deepEqual(removed.sort(), ['vault.profile', 'vault.rewards.me', 'vault.rx.1'], 'only vault.* AsyncStorage entries');
    assert.equal(await vault.vaultOpenBytes(sealed!), null);
  });

  console.log(`${passed} vault tests passed`);
})().catch((e) => { console.error(e); process.exit(1); });
