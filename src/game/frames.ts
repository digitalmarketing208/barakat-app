// Barakat Merge: the ten SIZES of the game, smallest to largest. Imports nothing: the engine and the Worker use them.
// Which product stands on each step changes every round and is only a picture: see ./lineup.
export interface Frame { w: number; h: number }
const WIDTHS = [62.4, 74.4, 88.8, 108, 127.2, 151.2, 175.2, 201.6, 230.4, 266.4];
/** Width / height of every body: the middle of the photographed frames in ./pool.json. */
export const RATIO = 3;
/** w and h in world units; the physics body is a capsule of radius h/2 and total length w. */
export const FRAMES: readonly Frame[] = WIDTHS.map((w) => ({ w, h: Math.round((w / RATIO) * 100) / 100 }));
