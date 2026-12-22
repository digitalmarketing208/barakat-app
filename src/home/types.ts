// Home manifest contract v1 (docs/REDESIGN-PLAN.md section 4.2). Shared by the loader (src/home/feed.ts, WP2)
// and the renderer (HomeScreen / HomeSections / SaleBlock / HomeVideo, WP3). Keep it stable: add optional fields only.
// Source: Shopify page handle "app-home" (body = JSON), bundled fallback src/home/home.default.json.

/** Text (or a per-language media URL) in both app languages. */
export type L10n = { ar: string; en: string };

/** In-app screens a section can open. */
export type LinkScreen = 'Booking' | 'Insurance' | 'Branches' | 'Rewards' | 'TryOn' | 'Finder';

/** Where a tap goes. At most one of collection / product / screen is used, in that order. Empty = not tappable. */
export type Link = {
  /** Shopify collection handle */
  collection?: string;
  /** Shopify product handle */
  product?: string;
  screen?: LinkScreen;
  /** Title for the opened collection screen (defaults to the section's label) */
  title?: L10n;
};

/** ISO-8601 with a zone, e.g. "2027-01-10T23:59:59+03:00". Outside [startsAt, endsAt) the item is hidden. */
export type Window = { startsAt?: string; endsAt?: string };

export type HeroSlide = Window & {
  id: string;
  /** Artwork per language (text is burnt in). */
  image: L10n;
  /** width / height of the artwork; default HERO_RATIO (1.25) */
  ratio?: number;
  link: Link;
  /** Accessibility label, and the text of the native fallback banner when the image fails. */
  label: L10n;
};

export type HeroSection = { type: 'hero'; id: string; slides: HeroSlide[] };

export type VideoTab = { label: L10n; collection: string };

export type VideoSection = Window & {
  type: 'video';
  id: string;
  /** Main rendition (720p mp4) per language */
  video: L10n;
  /** Lighter rendition (480p) for narrow screens / cellular */
  videoLow?: L10n;
  /** Image shown until the video plays, and instead of it (reduce motion, no native module) */
  poster: L10n;
  /** How the poster fills the card (WP-B): 'contain' until a poster with the card's ratio is supplied. Default 'cover'. */
  posterFit?: 'cover' | 'contain';
  /** width / height of the video */
  ratio: number;
  heading: L10n;
  sub?: L10n;
  cta?: { label: L10n; link: Link };
  /** Product tabs under the video (first tab selected) */
  tabs?: VideoTab[];
  /** Products shown per tab */
  count?: number;
};

export type TileItem = { key: string; label: L10n; image: string; link: Link };
export type TilesSection = { type: 'tiles'; id: string; items: TileItem[] };

export type RailSort = 'best' | 'new';
export type RailSection = { type: 'rail'; id: string; collection: string; title: L10n; sub?: L10n; sort?: RailSort; limit?: number };

export type BannerSection = { type: 'banner'; id: string; image: L10n; ratio: number; link?: Link };

/** App-native blocks; each maps to an existing component. */
export type BuiltinKey = 'quickActions' | 'personal' | 'promises' | 'brands' | 'reviews' | 'branches' | 'eyeTest' | 'insurance';
export type BuiltinSection = { type: 'builtin'; id: string; key: BuiltinKey };

export type HomeSection = HeroSection | VideoSection | TilesSection | RailSection | BannerSection | BuiltinSection;
export type HomeSectionType = HomeSection['type'];

export type HomeManifest = { version: 1; updatedAt: string; sections: HomeSection[] };

/** Where the manifest on screen came from. */
export type HomeSource = 'default' | 'cache' | 'network';

/** Return value of useHomeFeed(). */
export type HomeFeed = {
  /** Sections to render, in order, already filtered by date window (trusted clock) and media checks. */
  sections: HomeSection[];
  source: HomeSource;
  /** manifest.updatedAt of what is shown */
  updatedAt: string;
  /** Force a fetch now (pull-to-refresh). Resolves true when the page was read (changed or not). */
  refresh: () => Promise<boolean>;
};

export const SECTION_TYPES: readonly HomeSectionType[] = ['hero', 'video', 'tiles', 'rail', 'banner', 'builtin'];
export const BUILTIN_KEYS: readonly BuiltinKey[] = ['quickActions', 'personal', 'promises', 'brands', 'reviews', 'branches', 'eyeTest', 'insurance'];
export const LINK_SCREENS: readonly LinkScreen[] = ['Booking', 'Insurance', 'Branches', 'Rewards', 'TryOn', 'Finder'];
export const HERO_RATIO = 1.25;
