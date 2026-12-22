export const colors = {
  red: '#DC1721', // signature red, matches the "bo" logo assets
  redPressed: '#B3121A',
  redSoft: '#FDECEC', // light red fill behind red icons and error notices
  sale: '#DC1721',
  gold: '#DBC28A', // fill and thin rules only, never text on white (1.74:1)
  goldSoft: '#FBF6EA',
  goldInk: '#806424', // gold-family text on white or goldSoft
  amber: '#DBC28A', // legacy accent key, now resolves to gold
  black: '#111111',
  text: '#111111',
  price: '#111111', // regular price; red is kept for sale prices
  muted: '#6B6B6B',
  mutedOnBeige: '#5E5E5E',
  bg: '#FFFFFF',
  card: '#FFFFFF',
  surfaceAlt: '#F6F6F6',
  beige: '#F1F1F1', // legacy key: neutral grey fill
  line: '#E9E9E9',
  maroon: '#111111', // legacy key: now black
  dark: '#000000', // legacy key
  success: '#137A3F',
  warn: '#9A5B00',
  onBrand: '#FFFFFF',
  onBrandSoft: 'rgba(255,255,255,0.86)',
  scrim: 'rgba(0,0,0,0.5)',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
/** One horizontal page margin for every screen. */
export const gutter = 16;
/** Touch targets: every control at least `min`; main call-to-action buttons `primary`. */
export const hit = { min: 44, primary: 52 };
export const type = {
  display: { fontSize: 26, lineHeight: 38 }, // product price, sale numbers
  h1: { fontSize: 22, lineHeight: 34 }, // screen and product titles
  h2: { fontSize: 18, lineHeight: 28 }, // section titles
  title: { fontSize: 16, lineHeight: 26 }, // card titles, buttons
  body: { fontSize: 14, lineHeight: 24 },
  caption: { fontSize: 12, lineHeight: 20 },
  badge: { fontSize: 11, lineHeight: 16 },
};

export const radius = { xs: 6, sm: 10, md: 14, lg: 20, pill: 999 };

/** Floating things only: sticky bars, sheets, the try-on tab button. */
export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

/** List cards no longer lift: separation comes from `border`. Kept under its old name. */
export const shadowSoft = {
  shadowColor: '#000',
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
};

/** Hairline border for cards in lists. */
export const border = { borderWidth: 1, borderColor: '#E9E9E9' };

// Almarai for both languages (no per-language reload). It ships 300, 400, 700 and 800; there is no 500,
// so `medium` uses 400 and emphasis uses `bold`.
export const font = {
  light: 'Almarai_300Light',
  regular: 'Almarai_400Regular',
  medium: 'Almarai_400Regular',
  bold: 'Almarai_700Bold',
  black: 'Almarai_800ExtraBold',
};
