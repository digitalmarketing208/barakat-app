import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '../kit/Ion';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import Animated, {
  Easing, Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { Button, ErrorState, FocusedStatusBar, ProductCard, SectionHeader, Skeleton, T, Tag } from '../ui';
import { useDir } from '../discovery/dir';
import { NetworkError, NewLine, Product, ShopifyConfigError, Variant, fetchProduct, money, sized } from '../shopify';
import { saveRx } from '../account/rxStore';
import { onReconnect } from '../net/status';
import { EMPTY_LENS, allLenses, LensPicker, LensState, isBasic, lensError, lensName, lensUi, useLensAddons } from '../LensPicker';
import { emptyManualRx, manualRxAttrs } from '../rx/manualRx';
import { whatsapp } from '../links';
import { LENS_TRYON, SITE, UPSELL, feature, showInsuranceCheck, sitePage } from '../config';
import { hasTryOnColour, tryOnKnown, useTryOnIndex } from '../tryon/index';
import { prefetchTryOn } from '../tryon/frames';
import { swatchOf } from '../kit/swatch';
import { Icon } from '../kit/Icon';
import { hasBranches } from '../branches';
import { BranchStockBlock } from '../branchStock/BranchStock';
import { useProductStock } from '../branchStock/api';
import { AddonTicks, LensNudge, PairsRail, PostAddSheet, Tick } from '../upsell/Slots';
import { postAddOnce, upsellTag } from '../upsell/logic';
import type { RootParams } from '../types';
import { REORDER_PLANS } from '../account/reorder';
import { scheduleReorderReminder } from '../account/reminders';
import { Gallery, GalleryViewer, Rect } from '../product/Gallery';
import { StickyBar } from '../product/StickyBar';
import { Fold, FrameFit, LinkRow, ProductNotes, PickupCard, RatingLine, Reviews, SizeGuide } from '../product/Sections';
import { Sheet } from '../product/motion';
import { Extras, fetchCards, fetchExtras, fetchSimilar, primeProductPage } from '../product/api';
import { CompleteLook } from '../product/CompleteLook';
import { isInternalProduct, visible } from '../catalog/visibility';
import { isContactKind, isFrameKind, optionLabel, productKind, typeLabel } from '../catalog';
import { GapLine } from '../cart/GapRail';
import { NotifyButton } from '../features/watch/NotifyButton';
import { FitAnswer } from '../features/fit/FitAnswer';
import { ReserveRow } from '../features/reserve/ReserveSheet';
import { PowerEntry, PowerPicker } from '../features/contactLens/PowerPicker';
import { MyLensesCard } from '../features/contactLens/MyLensesCard';
import { saveLenses } from '../features/contactLens/store';
import { Config, buildLines, powerOption, supplyDays } from '../features/contactLens/logic';
import { useCLS } from '../features/contactLens/strings';
import { parseFit } from '../product/fit';
import { useS } from '../product/strings';
import { tint } from '../product/tint';
import { InstalmentLine } from '../ui/new-a/Kit';
import { FulfilmentCards, Measurements, PdpTitle, SizeCompareRow, shortTitle } from '../ui/new-a/Pdp';
import { verdictFor } from '../features/fit/verdict';
import { useMyFit } from '../features/fit/store';
import { isGamerEdition, offerAllowed } from '../product/rules';
import { earnFor, useEarnRate } from '../rewards/earn';
import { nf } from '../rewards/strings';
import { countdown, displayVariantPrice, offerForProduct, useOfferNow } from '../offers';

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const imgKey = (u?: string | null) => (u ? u.split('?')[0] : '');
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const GALLERY_H = 290;
const DESC_LONG = 180;

const isDefaultTitle = (v?: string) => /^(default title|العنوان الافتراضي|عنوان افتراضي)$/i.test((v ?? '').trim());

export default function ProductScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { handle } = useRoute<RouteProp<RootParams, 'Product'>>().params;
  const { t, lang, rtl } = useI18n();
  const { row, flip } = useDir();
  const s = useS();
  const cl = useCLS();
  const { cart, addToCart, addLines, cartBusy, isWished, toggleWish, pushRecent, recent } = useStore();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [p, setP] = useState<Product | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'error' | 'config' | 'missing'>('loading');
  const [sel, setSel] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [justAdded, setJustAdded] = useState(false);
  const [addErr, setAddErr] = useState(false);
  const [adding, setAdding] = useState(false);
  const [lensState, setLensState] = useState<LensState>(EMPTY_LENS);
  const [extras, setExtras] = useState<Extras | null>(null);
  const offerNow = useOfferNow();
  const [viewer, setViewer] = useState<Rect | null>(null);
  const [guide, setGuide] = useState(false);
  const [barH, setBarH] = useState(96);
  const [lensErr, setLensErr] = useState<string | null>(null);
  const [lensOpen, setLensOpen] = useState(0); // bumps to open the full-screen lens flow from the "Add lenses" entry
  const [errTick, setErrTick] = useState(0);
  const [descOpen, setDescOpen] = useState(false);
  const [clOpen, setClOpen] = useState(false);
  const [clCfg, setClCfg] = useState<Config | null>(null);
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [postAdd, setPostAdd] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const innerY = useRef(0);
  const lensY = useRef(0);
  const reviewsY = useRef(0);
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // productType is translated per language (and the English translation is unreliable), so the tags count too (catalog.ts).
  const kind = p ? productKind(p) : 'other';
  const isFrame = isFrameKind(kind);
  // Lens packages + prescription step: eyeglasses only, as on the website (bo-pc-meta is_frame). Sunglasses are sold as they are.
  const needsLens = kind === 'eyeglasses';
  const isContact = isContactKind(kind);
  const addons = useLensAddons(needsLens);
  useTryOnIndex();
  // Cheapest lens package, live from Shopify (for the "lenses from" banner).
  const lensFrom = addons ? Math.min(...Object.values(addons).filter((a): a is NonNullable<typeof a> => !!a && a.price > 0).map((a) => a.price)) : 0;
  const { stock: branchStock, loading: stockLoading } = useProductStock(state === 'ok' ? handle : undefined);
  const earn = useEarnRate();
  const myFit = useMyFit();

  const load = () => {
    setState('loading');
    fetchProduct(handle, lang === 'ar' ? 'AR' : 'EN').then((prod) => {
      if (!prod || isInternalProduct(prod)) { setState('missing'); return; }
      setP(prod);
      const first = prod.variants.find((v) => v.availableForSale) ?? prod.variants[0];
      setSel(Object.fromEntries((first?.selectedOptions ?? []).map((o) => [o.name, o.value])));
      setState('ok'); pushRecent(handle);
      fetchSimilar(prod, lang === 'ar' ? 'AR' : 'EN', 8).then((r) => setSimilar(visible(r).filter((x) => x.handle !== handle))).catch(() => {});
    }).catch((e) => setState(e instanceof ShopifyConfigError ? 'config' : 'error'));
  };
  useEffect(() => {
    // One aliased request for the product, its extras, the lens add-ons and the recently viewed cards (product/api.ts).
    primeProductPage(handle, lang === 'ar' ? 'AR' : 'EN', { addons: allLenses().map((l) => l.handle), recent: recent.filter((h) => h !== handle).slice(0, 6) });
    queueMicrotask(load);
  }, [handle, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  // A load that failed offline retries by itself when the connection comes back.
  useEffect(() => (state === 'error' ? onReconnect(load) : undefined), [state]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true;
    fetchExtras(handle).then((x) => { if (alive) setExtras(x); });
    return () => { alive = false; };
  }, [handle]);
  useEffect(() => () => { if (addedTimer.current) clearTimeout(addedTimer.current); }, []);

  const variant: Variant | undefined = useMemo(() => p?.variants.find((v) => v.selectedOptions.length > 0 && v.selectedOptions.every((o) => sel[o.name] === o.value)), [p, sel]);
  // Wi-Fi: fetch this frame's try-on images while the page is open, so "Try it on" is instant.
  const prefetchHandle = isFrame && p && hasTryOnColour(p.handle, variant?.id) ? p.handle : null, prefetchColour = variant?.id;
  useEffect(() => { if (prefetchHandle) void prefetchTryOn(prefetchHandle, prefetchColour); }, [prefetchHandle, prefetchColour]);

  // Per option value: does a variant exist / is it in stock, given the other selected options.
  const optInfo = useMemo(() => {
    const info: Record<string, Record<string, { exists: boolean; avail: boolean }>> = {};
    if (!p) return info;
    for (const v of p.variants) {
      for (const o of v.selectedOptions) {
        if (!v.selectedOptions.every((x) => x.name === o.name || sel[x.name] === x.value)) continue;
        const slot = ((info[o.name] ??= {})[o.value] ??= { exists: false, avail: false });
        slot.exists = true; if (v.availableForSale) slot.avail = true;
      }
    }
    return info;
  }, [p, sel]);

  const setOpt = (name: string, value: string) => {
    if (!p) return;
    Haptics.selectionAsync().catch(() => {});
    let best: Variant | undefined; let bestScore = -1;
    for (const v of p.variants) {
      if (!v.selectedOptions.some((o) => o.name === name && o.value === value)) continue;
      const matches = v.selectedOptions.filter((o) => o.name !== name && sel[o.name] === o.value).length;
      const score = matches * 10 + (v.availableForSale ? 1 : 0);
      if (score > bestScore) { best = v; bestScore = score; }
    }
    if (best) setSel(Object.fromEntries(best.selectedOptions.map((o) => [o.name, o.value])));
    else setSel((c) => ({ ...c, [name]: value }));
  };

  const images = useMemo(() => {
    if (!p) return [] as { url: string }[];
    const base: { url: string }[] = p.images.length ? [...p.images] : p.featuredImage ? [p.featuredImage] : [];
    const seen = new Set(base.map((i) => imgKey(i.url)));
    for (const v of p.variants) {
      const u = v.image?.url;
      if (u && !seen.has(imgKey(u)) && base.length < 30) { seen.add(imgKey(u)); base.push({ url: u }); }
    }
    return base;
  }, [p]);
  const variantImg = variant?.image?.url;
  const imgSig = `${variantImg ?? ''}|${images.length}`;
  const [prevImgSig, setPrevImgSig] = useState(imgSig);
  if (imgSig !== prevImgSig) {
    setPrevImgSig(imgSig);
    const i = variantImg ? images.findIndex((x) => imgKey(x.url) === imgKey(variantImg)) : -1;
    if (i >= 0) setIdx(i);
  }

  const sizeOption = useMemo(() => Object.entries(sel).find(([k]) => /size|مقاس/i.test(k))?.[1], [sel]);
  const fit = useMemo(() => (p && !isContact
    ? parseFit({ metafields: extras?.metafields, tags: p.tags, texts: [variant?.title ?? '', p.title, p.description], sizeOption })
    : null), [p, isContact, extras, variant?.title, sizeOption]);

  const powerOpt = useMemo(() => (isContact && p ? powerOption(p.options) : null), [isContact, p]);
  // The selected variant may be sold out while the product is not: the notify button watches this product either way.
  const notifyProduct = useMemo(() => (p && (!variant || !variant.availableForSale) ? { ...p, availableForSale: false } : p), [p, variant]);

  // Header fades to a solid bar as the gallery scrolls away.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { scrollY.set(e.contentOffset.y); });
  const headBg = useAnimatedStyle(() => ({ opacity: interpolate(scrollY.value, [GALLERY_H - 120, GALLERY_H - 20], [0, 1], Extrapolation.CLAMP) }));

  // "Fly to cart": the product photo hops from the add button to the cart icon, which then bumps.
  const fly = useSharedValue(0);
  const bump = useSharedValue(1);
  const startX = width / 2 - 22, startY = height - barH - 20;
  const endX = rtl ? 16 : width - 56, endY = insets.top + 8;
  const flyStyle = useAnimatedStyle(() => {
    const k = fly.value;
    return {
      opacity: k <= 0 || k >= 1 ? 0 : 1,
      transform: [
        { translateX: interpolate(k, [0, 1], [startX, endX]) },
        { translateY: interpolate(k, [0, 1], [startY, endY]) - Math.sin(k * Math.PI) * 70 },
        { scale: interpolate(k, [0, 1], [1, 0.4]) },
      ],
    };
  });
  const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  const celebrate = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    fly.set(0);
    fly.set(withTiming(1, { duration: 620, easing: Easing.inOut(Easing.cubic) }, () => {
      bump.set(withSequence(withTiming(1.3, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 300 })));
    }));
  }, [fly, bump]);

  const closeViewer = useCallback(() => setViewer(null), []);
  const closeGuide = useCallback(() => setGuide(false), []);
  const openBranches = useCallback(() => nav.navigate('Branches'), [nav]);

  // White header and gallery: dark status-bar icons while this screen is in front.
  const statusBar = <FocusedStatusBar style="dark" />;

  if (state === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        {statusBar}
        <View style={{ backgroundColor: colors.card, paddingTop: insets.top }}><Skeleton style={{ height: GALLERY_H, borderRadius: 0 }} /></View>
        <View style={{ padding: 16, gap: 12 }}>
          <Skeleton style={{ height: 14, width: '30%' }} /><Skeleton style={{ height: 26, width: '85%' }} />
          <Skeleton style={{ height: 30, width: '40%' }} /><Skeleton style={{ height: 120 }} /><Skeleton style={{ height: 80 }} />
        </View>
        <Pressable style={[st.round, shadow, { position: 'absolute', top: insets.top + 8 }, rtl ? { right: 16 } : { left: 16 }]} onPress={() => nav.goBack()} accessibilityRole="button" accessibilityLabel={s('back')}>
          <Ionicons name={rtl ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} />
        </Pressable>
      </View>
    );
  }
  if (state === 'missing') {
    return (
      <View testID="pdp-missing" style={[st.center, { paddingTop: insets.top, paddingBottom: insets.bottom + 24, paddingHorizontal: 16, gap: 12 }]}>
        {statusBar}
        <Ionicons name="eye-off-outline" size={40} color={colors.muted} />
        <T style={{ fontFamily: font.bold, fontSize: 16, textAlign: 'center' }}>{s('notAvailable')}</T>
        <Button title={s('toShop')} onPress={() => nav.navigate('Tabs', { screen: 'Shop' })} />
        <Button title={s('back')} icon={rtl ? 'chevron-forward' : 'chevron-back'} variant="ghost" onPress={() => nav.goBack()} />
      </View>
    );
  }
  if (state !== 'ok' || !p) {
    return (
      <View style={[st.center, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
        {statusBar}
        <ErrorState message={t('loadError')} config={state === 'config'} where="product" onRetry={load} />
        <Button title={s('back')} icon={rtl ? 'chevron-forward' : 'chevron-back'} variant="ghost" onPress={() => nav.goBack()} />
      </View>
    );
  }

  const octx = { collections: extras?.collections };
  const typeText = p.productType ? typeLabel(p.productType, lang, p.tags) : '';
  const dp = variant ? displayVariantPrice(p, variant, offerNow, octx) : null;
  const price = dp?.price ?? p.priceRange.minVariantPrice;
  const was = dp?.compareAt ?? null;
  const pct = dp?.pct ?? 0;
  const anyLive = offerForProduct(p, offerNow, octx, ['price', 'bogo']);
  const live = anyLive && offerAllowed(anyLive.kind, p) ? anyLive : null; // Buy 1 Get 1 wording: sunglasses only
  const qty = variant?.quantityAvailable;
  const canBuy = !!variant?.availableForSale;
  // Single-variant products carry a "Title: Default Title" option (in Arabic "عنوان"): no chip, no label.
  const realOptions = p.options.filter((o) => !(o.values.length === 1 && (isDefaultTitle(o.values[0]) || /^(title|عنوان|العنوان)$/i.test(o.name.trim()))));
  // Every frame order carries a lens package (website lens selector item, online-exclusive price from Shopify).
  const paidLens = !isBasic(lensState.lens);
  const addon = paidLens && lensState.lens ? addons?.[lensState.lens.handle] ?? null : null;
  const lensPrice = needsLens && paidLens && lensState.lens ? addon?.price ?? 0 : 0;
  const recentOthers = recent.filter((h) => h !== handle);
  const wished = isWished(p.handle);
  const cartCount = cart?.totalQuantity ?? 0;
  const earnPts = earn && canBuy ? earnFor(Number(price.amount) + lensPrice, earn.rate) : 0;
  const gamer = isGamerEdition(p);

  const incompleteNow = needsLens ? lensError(lensState, lang) : null;
  const stickyLabel = powerOpt && !clCfg ? cl('pickPower') : incompleteNow ? (lensState.lens ? s('needRxBtn') : s('needLensBtn')) : undefined;
  const showLensErr = (m: string) => {
    setLensErr(m); setErrTick((n) => n + 1);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    scrollRef.current?.scrollTo({ y: Math.max(0, innerY.current + lensY.current - 90), animated: true });
  };
  const addTicks = async () => {
    if (!ticks.length) return;
    await addLines(ticks.map((x) => ({ variantId: x.variantId, quantity: 1, attributes: [upsellTag('addon', x.source)] }))).catch(() => {});
  };
  const flashAdded = () => {
    void addTicks();
    if (UPSELL && p && !ticks.length && postAddOnce(p.handle)) setTimeout(() => setPostAdd(true), 700);
    celebrate();
    setJustAdded(true);
    if (addedTimer.current) clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setJustAdded(false), 3200);
  };
  const addContact = async (cfg: Config) => {
    if (!p) return;
    setAdding(true); setAddErr(false);
    try {
      const days = supplyDays(p.title, p.productType);
      await addLines(buildLines(cfg, days));
      saveLenses({ handle: p.handle, title: p.title, image: p.featuredImage?.url, productType: p.productType, supplyDays: days, cfg, savedAt: Date.now() }).catch(() => {});
      setClCfg(cfg); setClOpen(false);
      flashAdded();
    } catch (e) {
      setAddErr(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      if (e instanceof Error && !(e instanceof NetworkError) && !/^Shopify \d/.test(e.message) && e.message) Alert.alert(s('addFailTitle'), e.message);
    } finally { setAdding(false); }
  };
  const add = async () => {
    if (!variant || adding) return;
    setAddErr(false);
    if (powerOpt) {
      // Contact lenses with many powers: the picker holds the right and left eye; the first tap opens it.
      if (!clCfg) { setClOpen(true); return; }
      await addContact(clCfg);
      return;
    }
    const incomplete = needsLens ? lensError(lensState, lang) : null;
    if (incomplete) { showLensErr(incomplete); return; }
    const lens = needsLens && paidLens ? lensState.lens : null;
    if (lens && !addon) { showLensErr(s('lensAddonFail')); return; }
    // Typed prescription: same frame-line keys as the website lens flow ("Right eye", "Left eye", "PD"; plus "ADD").
    const typed = needsLens && lensState.rx === 'yes' && lensState.rxMode === 'type';
    const rxAttrs = typed ? manualRxAttrs(lensState.manual ?? emptyManualRx(), lang) : [];
    setAdding(true);
    try {
      if (lens && addon) {
        // Frame + lens go in as a pair: both lines share `_group`, the lens line carries "For frame" (see store.tsx).
        const group = uid();
        const lines: NewLine[] = [
          { variantId: variant.id, quantity: 1, attributes: [
            { key: 'Lens', value: lensName(lens, lang) },
            // The photo is not uploaded with the order: it is kept on the phone and sent on WhatsApp (prompt below).
            { key: 'Prescription', value: typed ? 'Yes (typed in the app)' : lensState.rx === 'yes' ? 'Yes (photo via WhatsApp)' : lensState.rx === 'later' ? 'Yes (send later via WhatsApp 800 124 8882)' : 'No' },
            ...rxAttrs,
            { key: '_group', value: group }] },
          { variantId: addon.variantId, quantity: 1, attributes: [
            { key: 'For frame', value: variant.title && !isDefaultTitle(variant.title) ? `${p.title} - ${variant.title}` : p.title },
            { key: '_group', value: group }] },
        ];
        await addLines(lines);
      } else if (needsLens) {
        // Basic lenses are included in the frame price: no extra line, just the choice recorded on the frame.
        await addLines([{ variantId: variant.id, quantity: 1, attributes: [
          { key: 'Lens', value: lensState.lens ? lensName(lensState.lens, lang) : '-' },
          { key: 'Prescription', value: typed ? 'Yes (typed in the app)' : lensState.rx === 'yes' ? 'Yes' : lensState.rx === 'later' ? 'Yes (send later via WhatsApp 800 124 8882)' : 'No' },
          ...rxAttrs] }]);
      } else {
        await addToCart(variant.id);
      }
      // Keep the picked prescription photo in "My prescriptions" so it is ready to send.
      if (needsLens && lensState.rx === 'yes' && !typed && lensState.rxUri) saveRx(lensState.rxUri).catch(() => {});
      flashAdded();
    } catch (e) {
      setAddErr(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      // Shopify's own reason (e.g. sold out, quantity limit); network errors keep the generic bar message.
      if (e instanceof Error && !(e instanceof NetworkError) && !/^Shopify \d/.test(e.message) && e.message) {
        Alert.alert(s('addFailTitle'), e.message);
      }
    } finally { setAdding(false); }
  };
  const openUrl = (u: string) => { WebBrowser.openBrowserAsync(u).catch(() => {}); };
  const productUrl = `${SITE.base}/products/${p.handle}`;
  const variantLabel = variant && !isDefaultTitle(variant.title) ? ` (${variant.title})` : '';
  const tryOn = () => nav.navigate('TryOn', { handle: p.handle, variant: variant?.id });
  // Frame try-on only for a frame and colour in the approved list (tryon/approved.ts); otherwise the pill offers "try in branch".
  const frameTry = isFrame && hasTryOnColour(p.handle, variant?.id);
  const tryKnown = tryOnKnown();
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  // Coloured lenses: eye-colour try-on (off unless EXPO_PUBLIC_LENS_TRYON=1; prepared textures exist for Lensme).
  const lensTryOn = LENS_TRYON && kind === 'colored' && /^colored-contact-lenses-lensme-/.test(p.handle) ? () => nav.navigate('LensTryOn', { handle: p.handle }) : undefined;
  const ask = (intro: string) => whatsapp(`${intro}\n${p.title}${variantLabel}\n${productUrl}`).catch(() => {});

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {statusBar}
      <Animated.ScrollView ref={scrollRef as never} onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingBottom: barH + 28 }} showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: colors.stage, paddingTop: insets.top + 44 }}>
          <Gallery thumbs={false} images={images} index={Math.min(idx, Math.max(0, images.length - 1))} onIndex={setIdx} height={GALLERY_H} quiet={!!viewer} onOpen={setViewer}
            saleTag={was && pct > 0 ? `-${pct}%` : null}
            onTryOn={frameTry ? tryOn : isFrame ? (tryKnown && hasBranches() ? () => nav.navigate('TryInBranch', { handle: p.handle }) : undefined) : lensTryOn}
            beta={frameTry || (!isFrame && !!lensTryOn)}
            tryOnIcon={frameTry ? 'face' : isFrame ? 'store' : 'eye'}
            tryOnLabel={frameTry ? L('جرّبها على وجهك', 'Try it on your face') : isFrame ? L('جرّبها في الفرع', 'Try it in a branch') : L('جرّب اللون على عينك', 'Try the colour on your eye')}
            tryOnSub={frameTry ? L('بالكاميرا', 'With your camera') : isFrame ? L('التجربة الافتراضية غير متاحة لهذا الإطار بعد', 'No virtual try-on for this frame yet') : L('معاينة بالكاميرا', 'Camera preview')} />
        </View>

        <View style={{ padding: 16, gap: 12 }} onLayout={(e) => { innerY.current = e.nativeEvent.layout.y; }}>
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 12, lineHeight: 16, letterSpacing: 1, color: colors.muted, textTransform: 'uppercase' }}>{p.vendor || typeText}</Text>
            <Tag testID="pdp-stock" label={!canBuy ? t('soldOut') : qty != null && qty <= 5 ? t('lowStock') : t('inStock')} tone={!canBuy ? 'quiet' : qty != null && qty <= 5 ? 'warn' : 'ok'} icon={canBuy ? 'check' : undefined} />
          </View>
          <PdpTitle testID="pdp-title" title={p.vendor ? shortTitle(p.title, p.vendor) : p.title} type={p.vendor ? typeText : undefined} />
          <RatingLine rating={extras?.rating} onPress={() => scrollRef.current?.scrollTo({ y: Math.max(0, reviewsY.current - 80), animated: true })} />
          <View style={{ gap: 2 }}>
            <View style={{ flexDirection: row, alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <Text testID="pdp-price" style={{ fontFamily: font.bold, fontSize: 30, lineHeight: 38, color: was ? colors.red : colors.ink }}>
                {lang === 'ar' ? null : <Text style={{ fontFamily: font.regular, fontSize: 18 }}>{t('sar')} </Text>}{money(price)}{lang === 'ar' ? <Text style={{ fontFamily: font.regular, fontSize: 18 }}> {t('sar')}</Text> : null}
              </Text>
              {was && <Text style={{ fontFamily: font.regular, fontSize: 15, color: colors.muted, textDecorationLine: 'line-through' }}>{money(was)}</Text>}
            </View>
            {canBuy && <InstalmentLine amount={Number(price.amount) + lensPrice} />}
          </View>
          {needsLens ? (
            // "Add lenses" entry (design 06-pdp): the full-screen lens flow replaces the inline picker; its last step adds frame + lens.
            <View onLayout={(e) => { lensY.current = e.nativeEvent.layout.y; }} style={{ gap: 6 }}>
              <Pressable testID="pdp-lens-banner" onPress={() => setLensOpen((n) => n + 1)} accessibilityRole="button"
                accessibilityLabel={lensState.lens ? L('تعديل العدسات', 'Edit lenses') : L('أضف العدسات', 'Add lenses')}
                style={{ flexDirection: row, gap: 10, alignItems: 'center', padding: 14, borderRadius: 12, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: lensErr ? colors.red : colors.goldLine }}>
                <Icon name="glasses" size={22} color={colors.goldInk} />
                <View style={{ flex: 1, gap: 6 }}>
                  {lensState.lens ? (<>
                    <T style={{ fontSize: 14, lineHeight: 21, fontFamily: font.bold, color: colors.goldInk }}>{lensUi(lensState.lens, lang).title}</T>
                    <T style={{ fontSize: 12.5, color: colors.goldInk }}>{lensState.rx === 'yes' ? (lensState.rxMode === 'type' ? L('الوصفة: مُدخلة يدوياً', 'Prescription: typed in') : L('الوصفة: صورة', 'Prescription: photo'))
                      : lensState.rx === 'later' ? L('الوصفة: أرسلها لاحقاً', 'Prescription: send later') : lensState.rx === 'no' ? L('بدون قوة', 'No power') : L('أكمل الوصفة الطبية', 'Complete your prescription')}</T>
                  </>) : (
                    <T style={{ fontSize: 13.5, lineHeight: 21, color: colors.goldInk }}>{lensFrom ? L(`هذا سعر الإطار. أضف عدساتك الطبية من ${lensFrom} ${t('sar')}`, `This is the frame price. Add prescription lenses from ${lensFrom} ${t('sar')}`) : L('هذا سعر الإطار. أضف عدساتك الطبية', 'This is the frame price. Add prescription lenses')}</T>
                  )}
                  <View style={{ alignSelf: rtl ? 'flex-end' : 'flex-start' }}><Tag label={L('حصري أونلاين', 'Online only')} tone="web" /></View>
                </View>
                <View testID="lens-open" style={{ paddingHorizontal: 14, height: 40, borderRadius: 20, backgroundColor: lensState.lens && !incompleteNow ? colors.card : colors.ink, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 13, color: lensState.lens && !incompleteNow ? colors.ink : colors.card }}>{lensState.lens ? L('تعديل', 'Edit') : L('أضف العدسات', 'Add lenses')}</Text>
                </View>
              </Pressable>
              {!!lensErr && <T testID="lens-error" accessibilityRole="alert" style={{ fontSize: 13, fontFamily: font.bold, color: colors.red }}>{lensErr}</T>}
              {feature('insurance') && showInsuranceCheck ? (
                <Pressable onPress={() => nav.navigate('Insurance')} accessibilityRole="link" style={{ minHeight: 36, justifyContent: 'center' }}>
                  <T style={{ fontSize: 13, color: colors.ink, textDecorationLine: 'underline' }}>{L('تدفع بالتأمين؟ تحقق من تغطيتك', 'Paying with insurance? Check your cover')}</T>
                </Pressable>
              ) : null}
              <LensPicker flowOnly addons={addons} value={lensState} onChange={(v) => { setLensErr(null); setLensState(v); }} productHandle={p.handle} error={lensErr} errorTick={errTick} openTick={lensOpen} onAdd={add} />
            </View>
          ) : null}
          {!!live && (
            <View style={{ flexDirection: row, alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Ionicons name="pricetag" size={14} color={colors.red} />
              <T style={{ fontSize: 14, fontFamily: font.bold, color: colors.red }}>{(lang === 'ar' ? live.badgeAr || live.titleAr : live.badgeEn || live.titleEn)}</T>
              <T style={{ fontSize: 12, color: colors.muted }}>{countdown(Date.parse(live.endsAt) - offerNow, lang)}</T>
            </View>
          )}
          {earnPts > 0 && (
            <View style={[st.earn, { flexDirection: row }]} accessibilityRole="text">
              <Ionicons name="gift-outline" size={16} color={colors.black} />
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 14, fontFamily: font.bold }}>{s('earnPoints', { n: nf(earnPts) })}</T>
                {!!earn?.pendingDays && <T style={{ fontSize: 12, color: colors.muted }}>{s('earnPointsNote', { d: earn.pendingDays })}</T>}
              </View>
            </View>
          )}
          {gamer && (
            <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
              <Ionicons name="game-controller-outline" size={16} color={colors.black} />
              <T style={{ flex: 1, fontSize: 14, fontFamily: font.medium }}>{s('gamerNote')}</T>
            </View>
          )}

          {isContact && (
            <Pressable accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'ذكّرني بإعادة الطلب' : 'Remind me to reorder'}
              onPress={() => {
                Alert.alert(lang === 'ar' ? 'ذكّرني بإعادة الطلب' : 'Remind me to reorder', lang === 'ar' ? 'كم تكفيك العبوة؟' : 'How long does one supply last?', [
                  ...REORDER_PLANS.map((pl) => ({ text: pl[lang], onPress: () => { void scheduleReorderReminder(pl.days, p.title, p.handle, lang).then((d) => {
                    Alert.alert(d ? (lang === 'ar' ? 'تم ضبط التذكير' : 'Reminder set') : (lang === 'ar' ? 'فعّل الإشعارات لضبط التذكير' : 'Turn on notifications to set the reminder'));
                  }); } })),
                  { text: lang === 'ar' ? 'إلغاء' : 'Cancel', style: 'cancel' as const },
                ]);
              }}
              style={{ flexDirection: row, alignItems: 'center', gap: 8, minHeight: 44 }}>
              <Ionicons name="notifications-outline" size={18} color={colors.red} />
              <T style={{ color: colors.red, fontFamily: font.bold, fontSize: 13 }}>{lang === 'ar' ? 'ذكّرني بإعادة الطلب' : 'Remind me to reorder'}</T>
            </Pressable>
          )}

          {isContact && <MyLensesCard handle={p.handle} />}

          {realOptions.filter((o) => o.name !== powerOpt?.name).map((o) => (
            <View key={o.name} style={{ gap: 8, marginTop: 8 }}>
              <View style={{ flexDirection: row, alignItems: 'baseline', gap: 8 }}>
                <T style={{ color: colors.muted, fontSize: 14 }}>{optionLabel(o.name, lang)}{sel[o.name] ? ':' : ''}</T>
                {!!sel[o.name] && <T style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink }}>{sel[o.name]}</T>}
              </View>
              <View accessibilityRole="radiogroup" accessibilityLabel={optionLabel(o.name, lang)} style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
                {o.values.map((v) => {
                  const inf = optInfo[o.name]?.[v];
                  const out = !inf || !inf.avail;
                  const on = sel[o.name] === v;
                  const hex = /colou?r|لون/i.test(o.name) ? swatchOf(v) : null;
                  if (hex) {
                    return (
                      <Pressable key={v} testID="pdp-option" onPress={() => setOpt(o.name, v)} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: out }}
                        accessibilityLabel={out ? `${v}, ${t('soldOut')}` : v} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={[{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, on && { borderWidth: 2, borderColor: colors.ink }]}>
                          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: hex, borderWidth: 1, borderColor: 'rgba(0,0,0,0.14)', opacity: out ? 0.35 : 1 }} />
                        </View>
                      </Pressable>
                    );
                  }
                  return (
                    <Pressable key={v} testID="pdp-option" onPress={() => setOpt(o.name, v)} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: out }}
                      accessibilityLabel={out ? `${v}, ${t('soldOut')}` : v}
                      style={[st.opt, on && { backgroundColor: colors.black, borderColor: colors.black }, out && !on && { backgroundColor: colors.surfaceAlt, borderStyle: 'dashed' }]}>
                      <Text style={{ fontFamily: font.medium, fontSize: 14, color: on ? colors.card : out ? colors.muted : colors.text, textDecorationLine: out ? 'line-through' : 'none' }}>{v}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          {powerOpt && (
            <PowerEntry onPress={() => setClOpen(true)}
              summary={clCfg ? (clCfg.right && clCfg.left ? cl('summary', { r: clCfg.right.power, l: clCfg.left.power }) : cl('summaryOne', { e: cl(clCfg.right ? 'r' : 'l'), p: (clCfg.right ?? clCfg.left)!.power })) : null} />
          )}

          {!canBuy && similar.length > 0 && <SimilarRail title={s('similarOut')} items={similar} flip={flip} onOpen={(h) => nav.push('Product', { handle: h })} />}
          {isFrame && <SizeCompareRow mm={p.mm ?? (fit?.lens != null && fit?.bridge != null && fit?.temple != null ? [fit.lens, fit.bridge, fit.temple] : null)} fits={verdictFor(myFit?.size ?? null, fit) === 'fits'} handle={p.handle} />}
          <FulfilmentCards price={Number(price.amount)} onBranches={openBranches} />
          <PickupCard handle={p.handle} onBranches={openBranches} />
          {isFrame && <ReserveRow onPress={() => nav.navigate('TryInBranch', { handle: p.handle })} />}
          {isFrame && <FitAnswer fit={fit} onGuide={() => setGuide(true)} />}
          <ProductNotes promo={extras?.promo} />
          {UPSELL && (isFrame || isContact) && canBuy && <AddonTicks product={p} kind={isFrame ? 'frame' : 'contact'} onChange={setTicks} />}
          {!isContact && (
            <BranchStockBlock stock={branchStock} loading={stockLoading}
              item={{ title: p.title, variantTitle: variant?.title, variantId: variant?.id, sku: variant?.sku, url: productUrl, image: variant?.image?.url ?? p.featuredImage?.url }} />
          )}

          {needsLens && UPSELL && <LensNudge current={lensState.lens} addons={addons} onSwitch={(l) => setLensState((v) => ({ ...v, lens: l }))} />}
          {isFrame && !!fit && (<>
            <Measurements fit={fit} image={images[idx]?.url ?? p.featuredImage?.url} />
            <LinkRow icon="resize-outline" label={t('sizeGuide')} onPress={() => setGuide(true)} />
          </>)}
          <View style={{ gap: 8, marginTop: 4 }}>
            <Fold icon="return-down-back-outline" title={s('returnsRow')}>
              <T style={{ color: colors.muted, fontSize: 14 }}>{t('shipReturnsBody')}</T>
            </Fold>
            {!isContact && !fit && (
              <Fold icon="resize-outline" title={s('sizeRow')}>
                <FrameFit fit={fit} onGuide={() => setGuide(true)} />
                <LinkRow icon="resize-outline" label={t('sizeGuide')} onPress={() => setGuide(true)} />
              </Fold>
            )}
          </View>







          <LinkRow icon="logo-whatsapp" label={s('linkAsk')} onPress={() => ask(s('askMsg'))} />
          <LinkRow icon="eye-outline" label={s('linkEyeTest')} onPress={() => nav.navigate('Booking')} />

          {p.description ? (<>
            <T style={{ fontFamily: font.bold, marginTop: 8 }}>{t('details')}</T>
            <T testID="pdp-desc" numberOfLines={descOpen ? undefined : 4} style={{ color: colors.muted, fontSize: 14, lineHeight: 24 }}>{stripHtml(p.description)}</T>
            {stripHtml(p.description).length > DESC_LONG && (
              <Pressable testID="pdp-desc-more" accessibilityRole="button" accessibilityState={{ expanded: descOpen }} accessibilityLabel={descOpen ? s('readLess') : s('readMore')}
                onPress={() => setDescOpen((o) => !o)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.black, textDecorationLine: 'underline' }}>{descOpen ? s('readLess') : s('readMore')}</Text>
              </Pressable>
            )}
          </>) : null}
        </View>

        <View onLayout={(e) => { reviewsY.current = e.nativeEvent.layout.y; }}><Reviews seed={p.handle} /></View>

        {isFrame && UPSELL && <View style={{ paddingHorizontal: 16 }}><PairsRail product={p} onOpen={(h) => nav.push('Product', { handle: h })} /></View>}
        {(isFrame || isContact) && !UPSELL && <CompleteLook product={p} kind={isFrame ? 'frame' : 'contact'} />}

        {canBuy && similar.length > 0 && (<>
          <SectionHeader title={t('similar')} />
          <FlatList horizontal inverted={flip} data={similar} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}
            renderItem={({ item }) => <ProductCard p={item} width={160} onPress={() => nav.push('Product', { handle: item.handle })} />} />
        </>)}
        {recentOthers.length > 0 && <RecentRail handles={recentOthers.slice(0, 6)} onOpen={(h) => nav.push('Product', { handle: h })} title={t('recentlyViewed')} lang={lang} flip={flip} />}
      </Animated.ScrollView>

      {/* Fixed header: floating buttons over the gallery, solid bar with the title once scrolled. */}
      <View pointerEvents="box-none" style={[st.head, { paddingTop: insets.top + 8, flexDirection: row }]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, st.headBg, shadow, headBg]} />
        <Pressable style={[st.round, shadow]} onPress={() => nav.goBack()} accessibilityRole="button" accessibilityLabel={s('back')}>
          <Ionicons name={rtl ? 'arrow-forward' : 'arrow-back'} size={24} color={colors.ink} />
        </Pressable>
        <Animated.View pointerEvents="none" style={[{ flex: 1 }, headBg]}>
          <T numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 15 }}>{p.title}</T>
        </Animated.View>
        <View style={{ flexDirection: row, gap: 8 }}>
          <Pressable style={[st.round, shadow]} accessibilityRole="button" accessibilityLabel={t('share')}
            onPress={() => { Share.share({ message: `${p.title}\n${productUrl}` }).catch(() => {}); }}>
            <Ionicons name="share-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable style={[st.round, shadow]} onPress={() => toggleWish(p.handle)} accessibilityRole="button" accessibilityLabel={t('wishlist')} accessibilityState={{ selected: wished }}>
            <Ionicons name={wished ? 'heart' : 'heart-outline'} size={20} color={wished ? colors.red : colors.text} />
          </Pressable>
          <Animated.View style={[bumpStyle, cartCount === 0 && !justAdded && { display: 'none' }]}>
            <Pressable style={[st.round, shadow]} onPress={() => nav.navigate('Cart')} accessibilityRole="button" accessibilityLabel={`${t('cart')} ${cartCount}`}>
              <Ionicons name="bag-outline" size={20} color={colors.text} />
              {cartCount > 0 && <View style={[st.badge, rtl ? { left: -2 } : { right: -2 }]}><Text style={{ fontFamily: font.black, fontSize: 10, color: colors.card }}>{cartCount > 99 ? '99+' : cartCount}</Text></View>}
            </Pressable>
          </Animated.View>
        </View>
      </View>

      <StickyBar framePrice={Number(price.amount)} lensPrice={lensPrice} extraPrice={ticks.reduce((n, x) => n + x.price, 0)}
        extraLabel={ticks.length ? (lang === 'ar' ? (isFrame ? 'النظارة + الإضافات' : 'المنتج + الإضافات') : (isFrame ? 'Frame + add-ons' : 'Item + add-ons')) : undefined} canBuy={canBuy} busy={adding || (cartBusy && !justAdded)} added={justAdded} error={addErr}
        onAdd={add} onViewCart={() => nav.navigate('Cart')} onWhatsApp={() => ask(s('askMsg'))} bottomInset={insets.bottom} onHeight={setBarH}
        notify={notifyProduct ? <NotifyButton handle={p.handle} product={notifyProduct} /> : null} onAlternative={() => ask(s('askAltMsg'))}
        label={stickyLabel} top={<GapLine />} was={was ? money(was) : null}
        sub={needsLens && lensFrom ? L(`الإطار · العدسات من ${lensFrom}`, `Frame · lenses from ${lensFrom}`) : undefined} />

      {UPSELL && <PostAddSheet visible={postAdd} product={p} kind={isFrame ? 'frame' : isContact ? 'contact' : 'other'} onClose={() => setPostAdd(false)}
        onAdd={(x) => addLines([{ variantId: x.variantId, quantity: 1, attributes: [upsellTag('post-add', x.source)] }])}
        onCart={() => { setPostAdd(false); nav.navigate('Cart'); }} />}
      {powerOpt && <PowerPicker visible={clOpen} onClose={() => setClOpen(false)} product={p} option={powerOpt} sel={sel} initial={clCfg} busy={adding} onSubmit={(c) => { addContact(c); }} />}

      <Animated.View pointerEvents="none" style={[st.fly, shadow, { elevation: 14 }, flyStyle]}>
        {!!images[0] && <Image source={sized(images[0].url, 120)} cachePolicy="memory-disk" style={{ width: 36, height: 36 }} contentFit="contain" />}
      </Animated.View>

      <Sheet visible={guide} onClose={closeGuide} title={s('sgTitle')}>
        <SizeGuide fit={fit} onWebsite={() => openUrl(sitePage('/pages/frame-size-guide', lang))} onWhatsApp={() => ask(s('sizeMsg'))} />
      </Sheet>

      {viewer && <GalleryViewer images={images} index={idx} onIndex={setIdx} origin={viewer} onClose={closeViewer} />}
    </View>
  );
}

function SimilarRail({ title, items, flip, onOpen }: { title: string; items: Product[]; flip: boolean; onOpen: (h: string) => void }) {
  return (
    <View style={{ marginHorizontal: -16, gap: 8 }}>
      <SectionHeader title={title} />
      <FlatList horizontal inverted={flip} data={items} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}
        renderItem={({ item }) => <ProductCard p={item} width={160} onPress={() => onOpen(item.handle)} />} />
    </View>
  );
}

function RecentRail({ handles, onOpen, title, lang, flip }: { handles: string[]; onOpen: (h: string) => void; title: string; lang: string; flip: boolean }) {
  const [items, setItems] = useState<Product[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetchCards(handles, lang === 'ar' ? 'AR' : 'EN')
      .then((r) => { if (alive) setItems(visible(handles.map((h) => r.find((x) => x.handle === h)).filter((x): x is Product => !!x))); })
      .catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, [handles.join(','), lang]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items) return <Skeleton style={{ height: 40, marginHorizontal: 16, marginTop: 20 }} />;
  if (!items.length) return null;
  return (<>
    <SectionHeader title={title} />
    <FlatList horizontal inverted={flip} data={items} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 8 }}
      renderItem={({ item }) => <ProductCard p={item} width={160} onPress={() => onOpen(item.handle)} />} />
  </>);
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  head: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, paddingHorizontal: 16, paddingBottom: 8, alignItems: 'center', gap: 10, justifyContent: 'space-between' },
  headBg: { backgroundColor: colors.card },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  off: { paddingHorizontal: 8, height: 24, borderRadius: 12, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  opt: { paddingHorizontal: 16, minHeight: 44, minWidth: 44, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  earn: { alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 8 },
  fly: { position: 'absolute', top: 0, left: 0, zIndex: 30, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: tint.redLine, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
