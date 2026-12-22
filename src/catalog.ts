import Ionicons from '@expo/vector-icons/Ionicons';
import type { Key } from './i18n';

export type Cat = { id: string; label: Key; icon: keyof typeof Ionicons.glyphMap; query: string; collection?: string };

// Queries use Shopify product search syntax and match the live catalog's productType / tags.
export const CATEGORIES: Cat[] = [
  { id: 'eyeglasses', label: 'eyeglasses', icon: 'glasses-outline', query: '(product_type:Eyeglasses OR product_type:"Optical Frame")', collection: 'eyeglasses-all-brands' },
  { id: 'sunglasses', label: 'sunglasses', icon: 'sunny-outline', query: 'product_type:Sunglasses', collection: 'sunglasses-all-brands' },
  { id: 'lenses', label: 'contactLenses', icon: 'ellipse-outline', query: '(product_type:"Contact Lens" OR product_type:"Colored Contact Lens")', collection: 'contact-lenses' },
  { id: 'kids', label: 'kids', icon: 'happy-outline', query: 'tag:Kids', collection: 'kids-collections-all-eyeglasses-and-sunglasses' },
  { id: 'accessories', label: 'accessories', icon: 'bag-handle-outline', query: 'product_type:Accessories' },
];

// `tag` is the bare Shopify tag (used by collection filters); `query` is the same thing in search syntax.
export const GENDERS: { id: string; label: Key; query: string; tag?: string }[] = [
  { id: 'all', label: 'all', query: '' },
  { id: 'men', label: 'men', query: 'tag:Mens', tag: 'Mens' },
  { id: 'women', label: 'women', query: 'tag:Women', tag: 'Women' },
  { id: 'unisex', label: 'unisex', query: 'tag:Unisex', tag: 'Unisex' },
];

export const SHAPES: { id: string; label: Key; query: string; tag: string }[] = [
  { id: 'round', label: 'round', query: 'tag:Round', tag: 'Round' },
  { id: 'square', label: 'square', query: 'tag:Square', tag: 'Square' },
  { id: 'cat', label: 'cat', query: 'tag:Cat-Eye', tag: 'Cat-Eye' },
  { id: 'aviator', label: 'aviator', query: 'tag:Aviator', tag: 'Aviator' },
  { id: 'rectangle', label: 'rectangle', query: 'tag:Rectangle', tag: 'Rectangle' },
];

// `col` is the matching sort key when the list is a collection (ProductCollectionSortKeys).
export const SORTS: { id: string; label: Key; sort: 'BEST_SELLING' | 'CREATED_AT' | 'PRICE'; reverse: boolean; web?: boolean; col: 'COLLECTION_DEFAULT' | 'BEST_SELLING' | 'CREATED' | 'PRICE' }[] = [
  { id: 'web', label: 'sortFeatured', sort: 'BEST_SELLING', reverse: false, web: true, col: 'COLLECTION_DEFAULT' },
  { id: 'best', label: 'sortBest', sort: 'BEST_SELLING', reverse: false, col: 'BEST_SELLING' },
  { id: 'new', label: 'sortNew', sort: 'CREATED_AT', reverse: true, col: 'CREATED' },
  { id: 'low', label: 'sortPriceLow', sort: 'PRICE', reverse: false, col: 'PRICE' },
  { id: 'high', label: 'sortPriceHigh', sort: 'PRICE', reverse: true, col: 'PRICE' },
];

// Face shape -> recommended frame shapes
export const FACE_MAP: Record<string, { shapes: string[]; tip: Key }> = {
  round: { shapes: ['square', 'rectangle'], tip: 'tipRound' },
  square: { shapes: ['round', 'aviator'], tip: 'tipSquare' },
  oval: { shapes: ['aviator', 'square', 'round'], tip: 'tipOval' },
  heart: { shapes: ['cat', 'round'], tip: 'tipHeart' },
  long: { shapes: ['square', 'aviator'], tip: 'tipLong' },
};

/**
 * New (WP-B): display labels for product types and common option names (plan 3.4).
 *  - typeLabel(type: string, lang: 'ar' | 'en'): string      known type -> label, unknown -> input unchanged
 *  - optionLabel(name: string, lang: 'ar' | 'en'): string     known option name -> label, unknown -> input unchanged
 * Matching ignores case and surrounding space. English returns a tidy English label.
 */
const TYPES: Record<string, { ar: string; en: string }> = {
  eyeglasses: { ar: 'نظارات طبية', en: 'Eyeglasses' },
  glasses: { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'نظارة': { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'نظارات': { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'نظارة طبية': { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'نظارات طبية': { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'النظارة': { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'النظارات': { ar: 'نظارات طبية', en: 'Eyeglasses' },
  'نظارات شمسية': { ar: 'نظارات شمسية', en: 'Sunglasses' },
  'العدسات اللاصقة': { ar: 'عدسات لاصقة', en: 'Contact lenses' },
  'عدسات لاصقة': { ar: 'عدسات لاصقة', en: 'Contact lenses' },
  'عدسات لاصقة ملونة': { ar: 'عدسات لاصقة ملونة', en: 'Colored contact lenses' },
  'إكسسوارات': { ar: 'إكسسوارات', en: 'Accessories' },
  'colored contact lenses': { ar: 'عدسات لاصقة ملونة', en: 'Colored contact lenses' },
  'optical frame': { ar: 'إطارات طبية', en: 'Optical frames' },
  sunglasses: { ar: 'نظارات شمسية', en: 'Sunglasses' },
  'contact lens': { ar: 'عدسات لاصقة', en: 'Contact lenses' },
  'colored contact lens': { ar: 'عدسات لاصقة ملونة', en: 'Colored contact lenses' },
  accessories: { ar: 'إكسسوارات', en: 'Accessories' },
  'clip-on eyewear': { ar: 'كليب شمسي', en: 'Clip-ons' },
  'sunglasses clip-on': { ar: 'كليب شمسي', en: 'Clip-ons' },
  'lens solution': { ar: 'محلول عدسات', en: 'Lens solution' },
  'gift card': { ar: 'بطاقة هدية', en: 'Gift card' },
};
const OPTIONS: Record<string, { ar: string; en: string }> = {
  color: { ar: 'اللون', en: 'Color' },
  colour: { ar: 'اللون', en: 'Color' },
  size: { ar: 'المقاس', en: 'Size' },
  'lens power': { ar: 'قوة العدسة', en: 'Lens power' },
  power: { ar: 'القوة', en: 'Power' },
  sphere: { ar: 'القوة', en: 'Power' },
  'right eye': { ar: 'العين اليمنى', en: 'Right eye' },
  'left eye': { ar: 'العين اليسرى', en: 'Left eye' },
  cylinder: { ar: 'الاستجماتيزم', en: 'Cylinder' },
  axis: { ar: 'المحور', en: 'Axis' },
  'base curve': { ar: 'الانحناء', en: 'Base curve' },
  quantity: { ar: 'الكمية', en: 'Quantity' },
  'lens color': { ar: 'لون العدسة', en: 'Lens color' },
  'lens type': { ar: 'نوع العدسة', en: 'Lens type' },
  title: { ar: 'الخيار', en: 'Option' },
  'اللون': { ar: 'اللون', en: 'Color' },
  'المقاس': { ar: 'المقاس', en: 'Size' },
  'الكمية': { ar: 'الكمية', en: 'Quantity' },
  'عنوان': { ar: 'الخيار', en: 'Option' },
};
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Product kind from productType + tags. The Storefront API returns productType translated per language and the English
 * translations are unreliable (e.g. "نظارات", "Nerd glasses", "Nadharat"), so the tags ("Mens Eyeglasses", "Contact Lens") count too.
 */
export type Kind = 'sun' | 'eyeglasses' | 'contact' | 'colored' | 'accessory' | 'other';
const RE_CONTACT = /contact\s*lens|colou?red\s*lens|لاصق|lens\s?me/i;
const RE_ACCESSORY = /accessor|اكسسوار|إكسسوار|أكسسوار|clip-?on|كليب|solution|محلول|gift|بطاقة/i;
const RE_SUN = /sun\s?glass|شمسي|شمس/i;
const RE_FRAME = /eye\s?glass|optical|spectacle|glasses|frame|نظار|نضار|إطار|اطار|طبي|na[dz]+h?ar|ne[dz]+ar|nathar|nazoor|naozale|nadara/i;
export function productKind(p: { productType?: string; tags?: string[] }): Kind {
  const type = (p.productType ?? '').trim();
  const tags = p.tags ?? [];
  if (RE_CONTACT.test(type) || tags.some((t) => /contact\s*lens|لاصق/i.test(t))) {
    return /colou?r|ملون/i.test(type) || tags.some((t) => /colou?r(ed)?\s*contact/i.test(t)) ? 'colored' : 'contact';
  }
  if (RE_ACCESSORY.test(type) && !RE_FRAME.test(type)) return 'accessory';
  if (RE_SUN.test(type)) return 'sun';
  if (RE_FRAME.test(type)) {
    // "glasses" in a language-garbled type: the tags tell sunglasses from eyeglasses.
    return tags.some((t) => /sunglass/i.test(t)) && !tags.some((t) => /eyeglass/i.test(t)) ? 'sun' : 'eyeglasses';
  }
  const sunTag = tags.some((t) => /sunglass/i.test(t));
  const eyeTag = tags.some((t) => /eyeglass/i.test(t));
  if (sunTag || eyeTag) return sunTag && !eyeTag ? 'sun' : 'eyeglasses';
  if (RE_ACCESSORY.test(type) || tags.some((t) => /^accessories$/i.test(t))) return 'accessory';
  return 'other';
}
export const isFrameKind = (k: Kind) => k === 'sun' || k === 'eyeglasses';
export const isContactKind = (k: Kind) => k === 'contact' || k === 'colored';

const KIND_LABEL: Record<Kind, { ar: string; en: string } | null> = {
  sun: TYPES.sunglasses, eyeglasses: TYPES.eyeglasses, contact: TYPES['contact lens'], colored: TYPES['colored contact lens'], accessory: TYPES.accessories, other: null,
};
const HAS_AR = /[\u0600-\u06FF]/;
/** Display label for a product type. Unknown types come back unchanged, except Arabic text on an English page (nothing, never raw Arabic). */
export const typeLabel = (type: string, lang: 'ar' | 'en', tags?: string[]): string => {
  const known = TYPES[norm(type)]?.[lang];
  if (known) return known;
  const k = productKind({ productType: type, tags });
  const byKind = KIND_LABEL[k]?.[lang];
  if (byKind) return byKind;
  return lang === 'en' && HAS_AR.test(type) ? '' : type;
};
export const optionLabel = (name: string, lang: 'ar' | 'en'): string => OPTIONS[norm(name)]?.[lang] ?? name;
