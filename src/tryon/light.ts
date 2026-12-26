// Dark-room light for the try-on: a selfie camera has no flash, so the screen becomes the lamp (warm-white border and
// full screen brightness). Pure logic, all device calls injected, so plain-Node tests can run it.

export type LuxSource = 'sensor' | 'exposure';
/** Dark / light limits. The camera reads the face, which our own screen lights up, so its upper limit is higher. */
export const LIMITS: Record<LuxSource, { on: number; off: number }> = { sensor: { on: 10, off: 50 }, exposure: { on: 20, off: 120 } };
/** It must stay dark this long before the light comes on, stay bright this long before it goes off, and stay on at least this long. */
export const ON_MS = 1500, OFF_MS = 3000, MIN_ON_MS = 6000;
/** After this many automatic switch-ons in one visit the light stays on: it can never pulse. */
export const MAX_AUTO_ON = 2;

/** Rough scene light from the camera's own exposure (f/2 selfie lens, 18 % grey). Null when the camera does not report it. */
export function luxFromExposure(iso: number, seconds: number, biasEv = 0): number | null {
  if (!(iso > 0) || !(seconds > 0)) return null;
  return (1000 / (iso * seconds)) * 2 ** biasEv;
}

/** Decides when the light is on: automatic with hysteresis, and the customer's own choice always wins for this visit. */
export class AutoLight {
  private auto = false; private manual: boolean | null = null;
  private since: number | null = null; private onAt = 0; private count = 0; private low = false;
  get on() { return this.manual ?? this.auto; }
  /** The room is dark, whether the light is on or was switched off. */
  get dark() { return this.auto || this.low; }
  get isManual() { return this.manual !== null; }
  /** The button. */
  toggle(): boolean { this.manual = !this.on; return this.on; }
  feed(lux: number | null, src: LuxSource, now: number): boolean {
    if (lux === null || !Number.isFinite(lux)) { this.since = null; return this.on; }
    const lim = LIMITS[src]; this.low = lux < lim.on;
    const wants = this.auto ? lux > lim.off : lux < lim.on;
    if (!wants) { this.since = null; return this.on; }
    this.since ??= now;
    if (!this.auto && now - this.since >= ON_MS) { this.auto = true; this.onAt = now; this.count++; this.since = null; }
    else if (this.auto && this.count < MAX_AUTO_ON && now - this.since >= OFF_MS && now - this.onAt >= MIN_ON_MS) { this.auto = false; this.since = null; }
    return this.on;
  }
}

export type BrightnessDeps = {
  android: boolean;
  get: () => Promise<number>;
  /** This app's screen only: on Android the window, on iPhone the screen until it is put back. No permission needed. */
  set: (v: number) => Promise<void>;
  /** Android: give the window back to the system brightness (automatic brightness included). */
  release: () => Promise<void>;
  save: (v: string) => Promise<void>;
  load: () => Promise<string | null>;
  clear: () => Promise<void>;
  wait: (ms: number) => Promise<void>;
};
const STEPS = 8, STEP_MS = 50;

/** Raises the screen brightness and always puts the old one back. Calls may overlap: the last wish wins. */
export class ScreenBrightness {
  private want = false; private before: number | null = null; private held = false;
  private job: Promise<void> = Promise.resolve();
  constructor(private d: BrightnessDeps) {}
  raise(): Promise<void> { if (this.want) return this.job; this.want = true; return this.queue(() => this.up()); }
  restore(): Promise<void> { if (!this.want && !this.held) return this.job; this.want = false; return this.queue(() => this.down()); }
  private queue(f: () => Promise<void>) { this.job = this.job.then(f, f); return this.job; }
  private async up() {
    if (!this.want) return;
    try {
      const from = await this.d.get();
      if (!Number.isFinite(from)) return;
      if (!this.held) {
        // written down first: if the app dies now, the next start puts it back (recover)
        await this.d.save(String(from));
        this.before = from; this.held = true;
      } // else switched off and on again before the old brightness was back: go on from here, keep the first value
      for (let i = 1; i <= STEPS && this.want && from < 1; i++) { await this.d.set(Math.min(1, from + ((1 - from) * i) / STEPS)); if (i < STEPS) await this.d.wait(STEP_MS); }
    } catch { if (this.held) await this.back(this.before!); } // no module or refused: the border alone still gives light
  }
  private async down() {
    if (!this.held || this.want) return;
    await this.back(this.before!);
  }
  private async back(v: number) {
    for (let i = 0; i < 2; i++) {
      try { if (this.d.android) await this.d.release(); else await this.d.set(v); this.held = false; this.before = null; await this.d.clear(); return; } catch { /* once more */ }
    }
  }
  /** At app start: a try-on that ended in a crash left the screen bright. */
  async recover(): Promise<boolean> {
    try {
      const raw = await this.d.load(); if (raw === null) return false;
      const v = Number(raw);
      if (this.d.android) await this.d.release();
      // an iPhone that was locked since then has already gone back to the customer's own setting
      else if (Number.isFinite(v) && v >= 0 && v <= 1 && (await this.d.get()) > 0.97) await this.d.set(v);
      await this.d.clear();
      return true;
    } catch { return false; }
  }
}
