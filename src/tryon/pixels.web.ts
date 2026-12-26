// Pixels of a frame's picture in the browser.
import type { FrameSource } from './frames';
import type { Pixels } from './fit3d';

export async function readPixels(src: FrameSource): Promise<Pixels | null> {
  const im = new window.Image(); im.crossOrigin = 'anonymous'; im.src = typeof src === 'string' ? src : src.uri; await im.decode();
  const c = document.createElement('canvas'), k = Math.min(1, 500 / im.naturalWidth); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  const g = c.getContext('2d')!; g.drawImage(im, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height);
}

export async function shrink(src: FrameSource, w: number, h: number): Promise<FrameSource> {
  const im = new window.Image(); im.crossOrigin = 'anonymous'; im.src = typeof src === 'string' ? src : src.uri; await im.decode();
  let from: CanvasImageSource = im, W = im.naturalWidth, H = im.naturalHeight, c: HTMLCanvasElement | null = null;
  while (W > w || H > h) { W = Math.min(W, Math.max(w, Math.ceil(W / 2))); H = Math.min(H, Math.max(h, Math.ceil(H / 2))); c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d')!.drawImage(from, 0, 0, W, H); from = c; }
  return c ? c.toDataURL('image/png') : src;
}
