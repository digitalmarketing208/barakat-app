// Barakat Merge – shared contract between the engine, the screen and the Worker. See docs/GAME.md.
/** World size in units. Origin top-left, y grows downwards. The screen scales it to fit. */
export const WORLD = { w: 360, h: 520, line: 92, spawnY: 44 } as const;
export const TICK_HZ = 60;
/** Ticks between two drops. */
export const DROP_COOLDOWN = 30;
/** Piece sizes and products per level 0..9 are in ./frames (capsule bodies: real glasses, not balls). */
export const MAX_LEVEL = 9;
/** Only levels 0..4 are ever handed to the player. */
export const MAX_SPAWN_LEVEL = 4;

export interface Body { id: number; level: number; x: number; y: number; vx: number; vy: number;
  /** long axis as a unit vector (no trig in the engine); the screen derives the angle with atan2 */
  ux: number; uy: number; w: number }
/** Player inputs, applied at tick `t` before that tick is simulated. x is an integer. `wipe` (cleaning cloth) removes all level 0-1 pieces; `shake` nudges the pile. Each booster once per game. */
export type Action = { t: number; k: 'drop'; x: number } | { t: number; k: 'wipe' } | { t: number; k: 'shake' };
export type GameEvent =
  | { k: 'merge'; level: number; x: number; y: number; points: number; combo: number }
  | { k: 'golden'; x: number; y: number; points: number }
  | { k: 'land'; id: number }
  | { k: 'wipe'; count: number }
  | { k: 'shake' }
  | { k: 'over' };
export interface GameState {
  seed: number; tick: number; bodies: Body[]; cur: number; next: number;
  score: number; combo: number; best: number; // best = highest level reached
  cooldown: number; over: boolean; danger: number; // 0..1, how close to losing
  used: { wipe: boolean; shake: boolean }; log: Action[];
}
export interface ReplayResult { score: number; ticks: number; best: number; over: boolean; valid: boolean }

// ---- Worker API (all JSON, { ok: true, ... } or { ok: false, error }) ----
export interface RewardTier { id: string; score: number; percent: number; min_order_sar: number }
export type GameKind = 'merge' | 'lens';
export interface GameConfig {
  enabled: boolean;
  /** true only when a competition licence number is set on the server; otherwise scores count but nothing can be won */
  prizes_on: boolean; licence_no: string | null;
  tiers: RewardTier[];
  /** Lens Rush thresholds; same tier ids as `tiers`, and one code per tier per week across both games */
  lens_tiers?: RewardTier[];
  /** `game` says which board the prize is for (default merge) */
  weekly_prize: { ar: string; en: string; winners: number; game?: GameKind } | null;
  week_ends_at: string; // ISO
}
export interface StartResponse { game_id: string; seed: number }
export interface Coupon { tier: string; percent: number; code: string; min_order_sar: number; expires_at: string }
export interface FinishResponse { score: number; week_best: number; rank: number | null; new_best: boolean; coupons: Coupon[] }
export interface BoardRow { rank: number; name: string; score: number; best: number; me?: boolean }
export interface BoardResponse { rows: BoardRow[]; me: { rank: number; score: number } | null; week_ends_at: string }
export interface MeGameResponse { coupons: Coupon[]; show_name: boolean; week_best: number; week_bests?: Record<GameKind, number> }
export type GameError = 'bad_request' | 'unauthorized' | 'not_member' | 'not_found' | 'expired' | 'invalid_log' | 'duplicate' | 'rate_limited' | 'disabled' | 'server' | 'network';
