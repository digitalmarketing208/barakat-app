// Where the hair and cloth test looks (cover.ts): the line from beside the eye to the top of the ear, found with the full face mesh in the very
// picture that is tested. The live ML Kit points are too rough for it (their turn is some degrees off, and the ear moves with it).
// It is the website's own head tracker (fit3d.ts), taught with the straight stills of the size measurement instead of a video.
import { FrameSpec, HeadTracker, P2, P3, solveLayers } from './fit3d';

/** The line belongs to the head, not to the frame: any frame with an arm gives the same one. */
const ANY: FrameSpec = { w: 1000, h: 350, widthMm: 140, heightMm: 49, cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 9, hingeUpMm: 8, hingeXMm: 68, temple: { w: 700, h: 70, lengthMm: 100, heightMm: 10, attachFrac: 0.5 } };
export type Probe = { from: P2; to: P2; left: boolean; turnDeg: number; pxPerMm: number };
export type MeshPicture = { lm: P3[]; w: number; h: number; focalPx?: number };

export class HeadLine {
  private stills: MeshPicture[] = []; private farPd: number | null = null; private head: HeadTracker | null = null;
  reset() { this.stills = []; this.head = null; }
  /** A straight still (facing the phone). */
  addStill(p: MeshPicture) { this.stills.push(p); if (this.stills.length > 5) this.stills.shift(); this.head = null; }
  /** PD for looking far: the customer's own, else from the iris. */
  setPd(mm: number | null | undefined) { if ((mm ?? null) !== this.farPd) { this.farPd = mm ?? null; this.head = null; } }

  /** Enough is known to look for the line. */
  get known() { return !!this.farPd && this.stills.length > 0; }
  private learn(): HeadTracker | null {
    if (this.head || !this.farPd || !this.stills.length) return this.head;
    const T = new HeadTracker(this.farPd); let t = 0;
    // the tracker follows a video and wants a few pictures: the stills are shown to it in turn, more than once
    for (let i = 0; i < 6 || i < this.stills.length * 2; i++) { const p = this.stills[i % this.stills.length]; T.next(p.lm, p, (t += 200)); }
    return (this.head = T.ready ? T : null);
  }
  /** Null: this head is not known yet, or no usable face. */
  find(p: MeshPicture): Probe | null {
    const T = this.learn(); if (!T) return null;
    T.lost(); // each picture stands for itself
    const m = T.next(p.lm, p, 1e6); if (!m) return null;
    const L = solveLayers(m, ANY), left = !!L.left!.near, b = (left ? L.left! : L.right!).probe!;
    return { ...b, left, turnDeg: m.yawDeg, pxPerMm: m.pxPerMm };
  }
}
