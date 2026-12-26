import { completeMission } from './game/storage';
import { showGame } from './config';
import { CONTACT } from './config';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activeStore, storeKey } from './config';
import { zero } from './country/money';
import { applyToggles, mergeRecent } from './listMerge';
import * as Haptics from 'expo-haptics';
import { Cart, NetworkError, NewLine, cartAddLines, cartAttributesUpdate, cartCodesUpdate, cartCreateLines, cartGet, cartLineAttrs, cartRemove, cartUpdate } from './shopify';
import { CartCode, CodeResult, codesWith, codesWithout, explainCode, normalizeCode, pendingNotOnCart } from './product/discount';
import { CartApi, CartOp, applyRemote, isLens, matchQty, refOf, replay, withPending } from './net/cartOps';
import { isOffline, onReconnect } from './net/status';

type Store = {
  /** The cart to show: last known Shopify cart plus any changes still waiting to sync. */
  cart: Cart | null; cartBusy: boolean;
  /** Number of cart changes made offline that have not reached Shopify yet (checkout is unavailable while > 0). */
  cartPending: number;
  addToCart: (variantId: string, qty?: number) => Promise<void>;
  addLines: (lines: NewLine[]) => Promise<void>;
  setQty: (lineId: string, qty: number) => Promise<void>;
  removeLine: (lineId: string) => Promise<void>;
  /** Codes on the Shopify cart (applicable = gives a discount on the current items). */
  discountCodes: CartCode[];
  /** Codes kept on the phone until they can go on the cart (empty cart, offline, minimum not reached yet). */
  pendingCodes: string[];
  /**
   * Puts a discount code (promo, Rewards points code, spin prize) on the Shopify cart so it shows in the totals
   * and carries to the hosted checkout. Never throws. `minOrderSar` (when known) turns a refusal into a
   * "spend N more" message and keeps the code until the cart reaches it.
   */
  applyDiscountCode: (code: string, opts?: { minOrderSar?: number }) => Promise<CodeResult>;
  /** Takes a code off the cart (and off the phone). Resolves false when it could not reach Shopify. */
  removeDiscountCode: (code: string) => Promise<boolean>;
  /**
   * Merges attributes into the Shopify cart attributes (online only; the pickup choice). Keys given replace the same keys,
   * other attributes are kept. Throws when offline or Shopify refuses.
   */
  setCartAttributes: (attrs: { key: string; value: string }[]) => Promise<void>;
  /**
   * Lens upgrade in the cart (online only): adds the new lens add-on line paired with the frame, removes the old lens line,
   * and rewrites the frame's "Lens" attribute. Prescription and other attributes on the frame are kept.
   */
  swapLens: (frameLineId: string, oldLensLineId: string, newVariantId: string, lensLabel: string, tag?: string) => Promise<void>;
  wishlist: string[]; toggleWish: (handle: string) => void; isWished: (handle: string) => boolean;
  recent: string[]; pushRecent: (handle: string) => void;
};
type Wish = Pick<Store, 'wishlist' | 'toggleWish' | 'isWished'>;
type CartStore = Omit<Store, keyof Wish>;
const Ctx = createContext<CartStore>(null as unknown as CartStore);
// Separate context: a cart change must not re-render every wishlist heart on screen (and the reverse).
const WishCtx = createContext<Wish>(null as unknown as Wish);
type Pending = { code: string; min?: number };
const sameCode = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

const save = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v)).catch(() => {});
const api: CartApi = { create: cartCreateLines, add: cartAddLines, update: cartUpdate, remove: cartRemove, get: cartGet };
const retryable = (e: unknown) => e instanceof NetworkError;
/** Automatic cart re-sends while the phone reports a connection; after that we wait for a reconnect or foreground. */
const MAX_AUTO_RETRIES = 5;
let opSeq = 0;
const opId = () => `${Date.now().toString(36)}${(opSeq++).toString(36)}`;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartBusy, setBusy] = useState(false);
  const [cartPending, setPending] = useState(0);
  const [wishlist, setWishlist] = useState<string[]>([]);
  // Non-null until the saved lists are read: changes made meanwhile, merged into the saved lists on load.
  const earlyWish = useRef<string[] | null>([]);
  const earlyRecent = useRef<string[] | null>([]);
  const [recent, setRecent] = useState<string[]>([]);
  // `server` = last cart Shopify confirmed; `ops` = changes waiting to be sent; `shown` = server + ops (what the UI renders).
  const server = useRef<Cart | null>(null);
  const ops = useRef<CartOp[]>([]);
  const shown = useRef<Cart | null>(null);
  const ready = useRef(false);
  const pending = useRef<Pending[]>([]);
  const [pendingCodes, setPendingCodes] = useState<string[]>([]);
  const setPendingList = useCallback((list: Pending[]) => {
    pending.current = list; setPendingCodes(list.map((p) => p.code)); save(storeKey('cartCodes'), list);
  }, []);

  const publish = useCallback(() => {
    const view = withPending(server.current, ops.current);
    shown.current = view; setCart(view); setPending(ops.current.length);
  }, []);
  const saveOps = useCallback(() => { save(storeKey('cartOps'), ops.current); }, []);
  const setServer = useCallback((c: Cart | null) => {
    server.current = c;
    if (c) { AsyncStorage.setItem(storeKey('cartId'), c.id).catch(() => {}); save(storeKey('cartSnap'), c); }
    else AsyncStorage.multiRemove([storeKey('cartId'), storeKey('cartSnap')]).catch(() => {});
  }, []);

  const syncRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  // Cart changes run one at a time so two quick taps cannot create two carts or race a pair update.
  const run = useCallback((fn: () => Promise<Cart | null>) => {
    const job = queue.current.catch(() => {}).then(async () => {
      setBusy(true);
      try { setServer(await fn()); }
      finally { publish(); setBusy(false); }
    });
    queue.current = job;
    return job;
  }, [publish, setServer]);

  // Send queued offline changes, oldest first. Stops at the first network failure and keeps the rest for next time.
  const retry = useRef<{ timer: ReturnType<typeof setTimeout> | null; n: number; go: () => void }>({ timer: null, n: 0, go: () => {} });
  const flush = useCallback((): Promise<void> => {
    if (!ops.current.length || isOffline()) return Promise.resolve();
    return run(async () => {
      const r = await replay(api, server.current, ops.current, retryable, (left) => { ops.current = [...left]; saveOps(); });
      ops.current = r.left; saveOps();
      return r.cart;
    }).catch(() => {}).then(() => {
      // Still waiting although the phone reports a connection (weak signal, Shopify hiccup): no reconnect event will
      // come, so try again shortly; otherwise the cart would stay "pending" and checkout blocked until the next app open.
      const r = retry.current;
      if (r.timer) { clearTimeout(r.timer); r.timer = null; }
      if (!ops.current.length) { r.n = 0; return; }
      if (isOffline()) return;
      // Give up after a few tries so a dead endpoint does not wake the radio every 30s forever (battery, data);
      // the next reconnect, app foreground or cart change starts over.
      if (r.n >= MAX_AUTO_RETRIES) return;
      r.timer = setTimeout(() => { r.timer = null; r.go(); }, Math.min(30000, 4000 * 2 ** Math.min(r.n++, 3)));
    });
  }, [run, saveOps]);
  useEffect(() => { retry.current.go = () => { void flush(); }; }, [flush]);

  // Re-read the cart from Shopify (after reconnecting, or returning from checkout), then send anything queued.
  const refresh = useCallback(() => {
    if (!ready.current || isOffline()) return Promise.resolve();
    const job = server.current ? run(async () => {
      const cur = server.current;
      if (!cur) return null;
      try {
        const next = await cartGet(cur.id); // null = expired or checked out
        if (!next && pending.current.length) setPendingList([]); // codes belonged to that order
        return next;
      } catch { return cur; }               // keep the saved cart when the request fails
    }).catch(() => {}) : Promise.resolve();
    return job.then(flush).then(() => syncRef.current());
  }, [run, flush, setPendingList]);

  useEffect(() => {
    (async () => {
      try {
        const [w, r, id, snap, q] = await Promise.all([
          AsyncStorage.getItem(storeKey('wishlist')), AsyncStorage.getItem(storeKey('recent')), AsyncStorage.getItem(storeKey('cartId')),
          AsyncStorage.getItem(storeKey('cartSnap')), AsyncStorage.getItem(storeKey('cartOps')),
        ]);
        try {
          const raw: unknown = JSON.parse((await AsyncStorage.getItem(storeKey('cartCodes'))) || '[]');
          if (Array.isArray(raw)) {
            const list = raw.filter((x): x is Pending => !!x && typeof x.code === 'string' && !!normalizeCode(x.code)).slice(0, 5);
            pending.current = list; setPendingCodes(list.map((x) => x.code));
          }
        } catch { /* damaged list is dropped */ }
        const strs = (raw: string | null): string[] => { try { const v: unknown = raw ? JSON.parse(raw) : []; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []; } catch { return []; } };
        // A heart tapped (or a product opened) before this read must not wipe the saved list: merge, then save.
        const wishOps = earlyWish.current ?? [];
        earlyWish.current = null;
        if (w || wishOps.length) {
          const n = applyToggles(strs(w), wishOps);
          setWishlist(n);
          if (wishOps.length) save(storeKey('wishlist'), n);
        }
        const early = earlyRecent.current ?? [];
        earlyRecent.current = null;
        if (r || early.length) {
          const n = mergeRecent(early, strs(r));
          setRecent(n);
          if (early.length) save(storeKey('recent'), n);
        }
        try {
          const list: unknown = q ? JSON.parse(q) : [];
          if (Array.isArray(list)) ops.current = list.filter((o): o is CartOp => !!o && ((o.t === 'add' && Array.isArray(o.lines)) || (o.t === 'qty' && !!o.ref)));
        } catch { /* a damaged queue is dropped */ }
        // The saved copy makes the cart visible immediately and with no connection.
        let saved: Cart | null = null;
        try { const c = snap ? (JSON.parse(snap) as Cart) : null; if (c && Array.isArray(c.lines) && c.cost?.subtotalAmount && c.cost?.totalAmount) saved = c; } catch { /* damaged copy: reload from Shopify */ }
        if (id) server.current = saved && saved.id === id ? saved : { id, checkoutUrl: '', totalQuantity: 0, cost: { subtotalAmount: zero(activeStore().currency), totalAmount: zero(activeStore().currency) }, lines: [] };
        publish();
      } catch { /* storage unavailable: start empty */ }
      earlyWish.current = null; earlyRecent.current = null; // from now on every change saves directly
      ready.current = true;
      refresh();
    })();
    const offNet = onReconnect(() => { retry.current.n = 0; refresh(); });
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') { retry.current.n = 0; refresh(); } });
    return () => { offNet(); sub.remove(); };
  }, [publish, refresh]);

  // Apply a change: straight to Shopify when online, otherwise to the local cart + the replay queue.
  const mutate = useCallback(async (op: CartOp) => {
    const enqueue = () => { ops.current = [...ops.current, op]; saveOps(); publish(); };
    if (!isOffline() && ops.current.length) await flush(); // keep order: older queued changes go first
    if (isOffline() || ops.current.length) { enqueue(); return; }
    try {
      await run(() => {
        if (op.t === 'add') op.base = matchQty(server.current, op.lines);
        return applyRemote(api, op, server.current);
      });
      void syncRef.current();
    } catch (e) {
      if (!retryable(e)) throw e; // a real answer from Shopify (e.g. sold out): let the screen show it
      if (op.t === 'add') op.tried = true; // outcome unknown: replay checks the cart before re-sending
      enqueue();
      if (!retry.current.timer) retry.current.timer = setTimeout(() => { retry.current.timer = null; retry.current.go(); }, 4000);
    }
  }, [run, flush, publish, saveOps]);

  const addToCart = useCallback(async (variantId: string, qty = 1) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    await mutate({ id: opId(), t: 'add', lines: [{ variantId, quantity: qty }] });
  }, [mutate]);
  const addLines = useCallback(async (lines: NewLine[]) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (lines.length) await mutate({ id: opId(), t: 'add', lines });
  }, [mutate]);
  // A lens add-on line shares a `_group` attribute with its frame line (the lens line also has "For frame");
  // the pairing itself lives in net/cartOps (applyLocal / applyRemote) so online, offline and replay behave the same.
  const setQty = useCallback(async (lineId: string, qty: number) => {
    const line = shown.current?.lines.find((l) => l.id === lineId);
    if (!line) return;
    if (isLens(line) && qty > 0) return; // lens qty follows its frame
    await mutate({ id: opId(), t: 'qty', ref: refOf(line), qty });
  }, [mutate]);
  const removeLine = useCallback((lineId: string) => setQty(lineId, 0), [setQty]);

  // ---------- discount codes ----------
  const keepPending = useCallback((code: string, min?: number) => {
    setPendingList([...pending.current.filter((p) => !sameCode(p.code, code)), { code, ...(min ? { min } : {}) }].slice(-5));
  }, [setPendingList]);
  const dropPending = useCallback((code: string) => {
    if (pending.current.some((p) => sameCode(p.code, code))) setPendingList(pending.current.filter((p) => !sameCode(p.code, code)));
  }, [setPendingList]);

  /** Sends one code to Shopify inside the cart queue. A code that gives no discount is taken back off the cart. */
  const sendCode = useCallback(async (code: string, min?: number): Promise<CodeResult> => {
    let res: CodeResult = { status: 'offline', code };
    try {
      await run(async () => {
        const base = server.current;
        if (!base) return null;
        const r = await cartCodesUpdate(base.id, codesWith(base.discountCodes, code));
        res = explainCode(code, r.cart.discountCodes, r.errors, { subtotal: Number(r.cart.cost.subtotalAmount.amount), minOrderSar: min });
        if (res.status === 'applied') return r.cart;
        const back = await cartCodesUpdate(base.id, codesWithout(r.cart.discountCodes, code)).catch(() => null);
        return back?.cart ?? r.cart;
      });
    } catch (e) {
      res = { status: e instanceof NetworkError ? 'offline' : 'invalid', code };
    }
    return res;
  }, [run]);

  const applyDiscountCode = useCallback(async (raw: string, opts: { minOrderSar?: number } = {}): Promise<CodeResult> => {
    const code = normalizeCode(raw);
    if (!code) return { status: 'invalid', code };
    const min = opts.minOrderSar && opts.minOrderSar > 0 ? opts.minOrderSar : undefined;
    const cur = server.current;
    // No Shopify cart with items yet, offline, or changes still syncing: keep it and apply it as soon as possible.
    if (isOffline()) { keepPending(code, min); return { status: 'offline', code }; }
    if (!cur || !cur.checkoutUrl || !cur.lines.length || ops.current.length) { keepPending(code, min); return { status: 'saved', code }; }
    const res = await sendCode(code, min);
    if (res.status === 'applied') dropPending(code);
    else if (res.status === 'offline' || res.status === 'min_order') keepPending(code, min);
    else dropPending(code);
    return res;
  }, [sendCode, keepPending, dropPending]);

  const removeDiscountCode = useCallback(async (raw: string): Promise<boolean> => {
    const code = normalizeCode(raw);
    dropPending(code);
    const cur = server.current;
    if (!cur || !(cur.discountCodes ?? []).some((c) => sameCode(c.code, code))) return true;
    if (isOffline()) return false;
    try {
      await run(async () => {
        const base = server.current;
        if (!base) return null;
        return (await cartCodesUpdate(base.id, codesWithout(base.discountCodes, code))).cart;
      });
      return true;
    } catch { return false; }
  }, [run, dropPending]);

  // Saved codes go on the cart once it has items (and has reached a known minimum). One pass at a time.
  const syncing = useRef(false);
  useEffect(() => {
    syncRef.current = async () => {
      const cur = server.current;
      if (syncing.current || !cur || !cur.checkoutUrl || !cur.lines.length || ops.current.length || isOffline() || !pending.current.length) return;
      const sub = Number(cur.cost.subtotalAmount.amount);
      const ready2 = pending.current.filter((p) => !p.min || sub >= p.min);
      const todo = pendingNotOnCart(ready2.map((p) => p.code), cur.discountCodes);
      // codes that are already on the cart no longer need to wait
      for (const p of pending.current) if ((cur.discountCodes ?? []).some((c) => c.applicable && sameCode(c.code, p.code))) dropPending(p.code);
      if (!todo.length) return;
      syncing.current = true;
      try {
        for (const code of todo) {
          const r = await sendCode(code, ready2.find((p) => sameCode(p.code, code))?.min);
          if (r.status === 'offline') break;
          if (r.status !== 'min_order') dropPending(code); // applied, or refused for good
        }
      } finally { syncing.current = false; }
    };
  }, [sendCode, dropPending]);

  const setCartAttributes = useCallback(async (attrs: { key: string; value: string }[]) => {
    if (isOffline()) throw new NetworkError('offline');
    await run(async () => {
      const base = server.current;
      if (!base) return null;
      const keep = (base.attributes ?? []).filter((a) => !attrs.some((x) => x.key === a.key));
      return cartAttributesUpdate(base.id, [...keep, ...attrs].filter((a) => a.value !== '' || attrs.some((x) => x.key === a.key)));
    });
  }, [run]);
  const swapLens = useCallback(async (frameLineId: string, oldLensLineId: string, newVariantId: string, lensLabel: string, tag?: string) => {
    if (isOffline() || ops.current.length) throw new NetworkError('offline');
    await run(async () => {
      const base = server.current;
      if (!base) return null;
      const frame = base.lines.find((l) => l.id === frameLineId);
      const old = base.lines.find((l) => l.id === oldLensLineId);
      if (!frame || !old) return base;
      const lensAttrs = (old.attributes ?? []).map((a) => ({ key: a.key, value: a.value }));
      if (tag) lensAttrs.push({ key: '_bo_upsell', value: tag });
      let c = await cartAddLines(base.id, [{ variantId: newVariantId, quantity: old.quantity, attributes: lensAttrs }]);
      c = await cartRemove(c.id, oldLensLineId);
      const fa = (frame.attributes ?? []).map((a) => (a.key === 'Lens' ? { key: 'Lens', value: lensLabel } : { key: a.key, value: a.value }));
      if (!fa.some((a) => a.key === 'Lens')) fa.push({ key: 'Lens', value: lensLabel });
      return cartLineAttrs(c.id, frameLineId, frame.quantity, fa);
    });
  }, [run]);

  const toggleWish = useCallback((h: string) => {
    Haptics.selectionAsync().catch(() => {});
    // Before the saved list is read: remember the tap (merged on load) instead of overwriting storage.
    const early = earlyWish.current;
    if (early) early.push(h);
    setWishlist((p) => { const n = p.includes(h) ? p.filter((x) => x !== h) : [h, ...p]; if (!early) save(storeKey('wishlist'), n); if (showGame && n.length > p.length) completeMission('wishlist'); return n; });
  }, []);
  const pushRecent = useCallback((h: string) => {
    const early = earlyRecent.current;
    if (early) early.unshift(h);
    setRecent((p) => { const n = [h, ...p.filter((x) => x !== h)].slice(0, 12); if (!early) save(storeKey('recent'), n); return n; });
  }, []);

  const discountCodes = useMemo(() => cart?.discountCodes ?? [], [cart]);
  const value = useMemo<CartStore>(() => ({
    cart, cartBusy, cartPending, addToCart, addLines, setQty, removeLine, discountCodes, pendingCodes, applyDiscountCode, removeDiscountCode,
    setCartAttributes, swapLens, recent, pushRecent,
  }), [cart, cartBusy, cartPending, addToCart, addLines, setQty, removeLine, discountCodes, pendingCodes, applyDiscountCode, removeDiscountCode,
    setCartAttributes, swapLens, recent, pushRecent]);
  const wish = useMemo<Wish>(() => {
    const set = new Set(wishlist);
    return { wishlist, toggleWish, isWished: (h) => set.has(h) };
  }, [wishlist, toggleWish]);
  return <Ctx.Provider value={value}><WishCtx.Provider value={wish}>{children}</WishCtx.Provider></Ctx.Provider>;
}
/** Wishlist only: components that just show or toggle a heart re-render on wishlist changes, not on cart changes. */
export const useWishlist = () => useContext(WishCtx);
/** Cart + wishlist (unchanged API). Prefer useWishlist() where only the wishlist is needed. */
export const useStore = (): Store => {
  const cartStore = useContext(Ctx);
  const wish = useContext(WishCtx);
  return useMemo(() => ({ ...cartStore, ...wish }), [cartStore, wish]);
};
