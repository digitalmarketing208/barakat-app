// «وش عدسته؟» / Lens Rush – shared contract between content, engine, screen and Worker. Imports nothing.
// A customer walks in and we SEE THROUGH THEIR EYES: a scene with a real vision problem (night glare, screen fatigue, sun, smudges,
// thick lenses, blurry near text...). The player drags the right Triano lens or coating over the scene and it clears up.
export const TICK_HZ = 60;
export const ROUND_TICKS = 60 * 60;       // 60 s to start with
export const MAX_ROUND_TICKS = 60 * 150;  // time bonuses cannot extend a round past this
/** Visual problem the screen can draw and the right lens clears. */
export type SceneFx = 'night_glare' | 'screen_blue' | 'screen_fatigue' | 'sun_uv' | 'sun_dark_change' | 'reflections' | 'smudge_scratch'
  | 'near_blur' | 'multi_distance' | 'swim_motion' | 'desk_mid_blur' | 'thick_edges' | 'far_blur' | 'sport_wide' | 'kid_myopia';
export type SceneBg = 'night_road' | 'day_road' | 'laptop' | 'phone' | 'gaming' | 'beach' | 'street_sun' | 'majlis_menu' | 'office_desk'
  | 'meeting_room' | 'mirror_face' | 'kids_class' | 'sport_field' | 'market_walk' | 'photo_selfie' | 'cockpit'
  // added 26 Dec 2026
  | 'kitchen' | 'supermarket' | 'tv_majlis' | 'airport' | 'gym' | 'desert_camp' | 'workshop' | 'teacher_board' | 'night_rain'
  | 'coffee_shop' | 'stadium' | 'book_reading';
export interface Lens {
  id: string; group: 'single' | 'progressive' | 'task' | 'coating' | 'material' | 'kids' | 'sun';
  ar: string; en: string;                 // official name
  does: { ar: string; en: string };       // one short line, approved claims only
  tip: { ar: string; en: string };        // the "why it was right" line shown after a correct pick
}
export interface Customer {
  id: string; level: 1 | 2 | 3;           // difficulty at which it starts to appear
  bg: SceneBg; fx: SceneFx;
  says: { ar: string; en: string };       // what the customer says, max ~70 characters, natural Saudi dialect
  answer: string;                         // lens id
  close: string[];                        // lens ids that must never be offered as wrong answers here (they would also be reasonable)
}
/** pick = index in the tray (0..3); `t` is the tick of the pick */
export type LensAction = { t: number; pick: number };
export interface LensTurn { customer: number; tray: number[]; shownAt: number; limit: number }
export interface LensState {
  seed: number; tick: number; endsAt: number; turn: LensTurn | null; turnNo: number;
  score: number; combo: number; bestCombo: number; right: number; wrong: number; hearts: number; over: boolean; log: LensAction[];
}
export type LensEvent = { k: 'right'; points: number; combo: number; bonusTicks: number; lens: number } | { k: 'wrong'; lens: number; answer: number }
  | { k: 'timeout'; answer: number } | { k: 'next' } | { k: 'over' };
export interface LensReplay { score: number; right: number; ticks: number; over: boolean; valid: boolean }
