// Pure product rules for wording (tested in discount.test.ts).
type P = { title: string; productType: string; tags: string[]; handle?: string };
const hay = (p: P) => `${p.title} ${p.productType} ${p.tags.join(' ')} ${p.handle ?? ''}`;

/** Sunglasses (and sunglass clip-ons). Buy 1 Get 1 (White Friday) wording is shown on these only. */
export const isSunglasses = (p: P): boolean => /sunglass|sun glass|نظارات? شمسية|شمسي/i.test(hay(p));

/** Barakat Gamer Edition frames: orange blue-light tint lenses. */
export const isGamerEdition = (p: P): boolean => /gamer'?s? edition|gamer-edition|إصدار (ال)?جيمرز|جيمر/i.test(hay(p));

/** May this offer kind be shown on this product? BOGO is sunglasses only, whatever the offer manifest says. */
export const offerAllowed = (kind: string, p: P): boolean => kind !== 'bogo' || isSunglasses(p);
