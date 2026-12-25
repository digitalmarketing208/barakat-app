// Barakat Merge: the ten pieces are real home-brand frames, cut out of their store photos (assets/game/frames, scripts/game-art/cut-frames.py).
// Imports nothing: the engine and the Worker use the sizes. The image ratio is width / height of the cutout.
export interface Frame { brand: string; ar: string; handle: string; w: number; h: number }
/** w and h in world units; the physics body is a capsule of radius h/2 and total length w. */
export const FRAMES: readonly Frame[] = [
  { brand: 'Aziz', ar: 'عزيز', handle: 'aziz-by-barakat-square-kids-red-eyeglasses-2', w: 62.4, h: 18.72 },
  { brand: 'She', ar: 'شي', handle: 'she-sh2027-50', w: 74.4, h: 24.24 },
  { brand: 'Galia', ar: 'قاليا', handle: 'galia-ga2927-99', w: 88.8, h: 25.44 },
  { brand: 'Ultra Lite', ar: 'ألترا لايت', handle: 'ultra-lite-ul918-104-aviator-gamer-edition', w: 108, h: 36.6 },
  { brand: 'Badaro', ar: 'بادارو', handle: 'badaro-bd2027-50', w: 127.2, h: 38.88 },
  { brand: 'Monaco Lite', ar: 'موناكو لايت', handle: 'monaco-lite-ml1427-98-sunglasses', w: 151.2, h: 43.44 },
  { brand: 'Rossi Club', ar: 'روسي كلوب', handle: 'rossi-club-rc2018-043-gamer-edition', w: 175.2, h: 58.8 },
  { brand: 'R&B', ar: 'آر آند بي', handle: 'r-b-rb2027-99', w: 201.6, h: 55.8 },
  { brand: 'Blue Beat', ar: 'بلو بيت', handle: 'blue-beat-bb2027-50-bu-c1', w: 230.4, h: 83.76 },
  { brand: 'Selfie', ar: 'سيلفي', handle: 'selfie-sl2927-60-sunglasses', w: 266.4, h: 86.76 },
];
