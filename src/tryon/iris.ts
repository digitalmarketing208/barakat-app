// Iris-based face scale for the app try-on. MediaPipe Face Landmarker (native module barakat-face-mesh) runs on
// stills and gives the 10 iris landmarks; the iris is ~11.7 mm across in adults, which turns pixels into mm and
// gives this person's PD. The PD is locked (median of near-frontal samples) and then scales ML Kit's live eye
// points every frame. If the model cannot load, the scale falls back to an assumed 63 mm PD (ML Kit only).
import { DEFAULT_PD_MM, FaceMetric, P3, measureFace } from './fit3d';

export type MeshResult = { found: boolean; w: number; h: number; focalPx?: number | null; count?: number; points?: number[] };

export type ScaleMode =
  | { mode: 'iris'; pdMm: number; samples: number }
  | { mode: 'calibrating'; samples: number; need: number }
  | { mode: 'pd63'; pdMm: number; reason: 'no-model' | 'model-failed' | 'no-face' | 'off' };

/** 478 landmarks (x, y, z in px) from the native result; null when missing or short. */
export function toLandmarks(r: MeshResult | null | undefined): P3[] | null {
  const p = r?.points;
  if (!r?.found || !p || p.length < 478 * 3) return null;
  const out: P3[] = new Array(p.length / 3);
  for (let i = 0; i < out.length; i++) out[i] = { x: p[i * 3], y: p[i * 3 + 1], z: p[i * 3 + 2] };
  return out;
}

/** Measure one still: null when no face or no usable iris. */
export function measureStill(r: MeshResult | null | undefined): FaceMetric | null {
  const lm = toLandmarks(r);
  if (!lm || !r) return null;
  return measureFace(lm, { w: r.w, h: r.h, focalPx: r.focalPx ?? undefined });
}

/** Locks the PD from a few near-frontal iris samples (median), like PdTracker but for sparse stills. */
export class IrisCalibrator {
  private s: number[] = [];
  constructor(public need = 3, private max = 9) {}
  reset() { this.s = []; }
  /** Returns true when the sample was used. */
  add(f: FaceMetric | null): boolean {
    if (!f || !f.metric || Math.abs(f.yawDeg) > 10 || Math.abs(f.pitchDeg) > 15 || !(f.pdMm > 48 && f.pdMm < 76)) return false;
    this.s.push(f.pdMm); if (this.s.length > this.max) this.s.shift();
    return true;
  }
  get samples() { return this.s.length; }
  get pdMm(): number | undefined {
    if (this.s.length < this.need) return undefined;
    const v = [...this.s].sort((a, b) => a - b), n = v.length;
    return n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2;
  }
  mode(available: boolean, failed: boolean): ScaleMode {
    if (!available) return { mode: 'pd63', pdMm: DEFAULT_PD_MM, reason: 'no-model' };
    if (failed) return { mode: 'pd63', pdMm: DEFAULT_PD_MM, reason: 'model-failed' };
    const pd = this.pdMm;
    return pd ? { mode: 'iris', pdMm: pd, samples: this.s.length } : { mode: 'calibrating', samples: this.s.length, need: this.need };
  }
}

/** PD to scale the live (ML Kit) frame with: the locked iris PD, else the assumed 63 mm. */
export const pdFor = (m: ScaleMode): number | undefined => (m.mode === 'iris' ? m.pdMm : undefined);

/** One line for the debug overlay. */
export function modeLabel(m: ScaleMode): string {
  if (m.mode === 'iris') return `Scale: IRIS (MediaPipe) · PD ${m.pdMm.toFixed(1)} mm · ${m.samples} samples`;
  if (m.mode === 'calibrating') return `Scale: calibrating iris ${m.samples}/${m.need} (look straight) · PD 63 meanwhile`;
  return `Scale: PD 63 mm ASSUMED (ML Kit) · ${m.reason}`;
}
