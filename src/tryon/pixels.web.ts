// Pixels of a frame's picture in the browser.
import type { FrameSource } from './frames';
import type { Pixels } from './fit3d';

export async function readPixels(src: FrameSource): Promise<Pixels | null> {
  const im = new window.Image(); im.crossOrigin = 'anonymous'; im.src = typeof src === 'string' ? src : src.uri; await im.decode();
  const c = document.createElement('canvas'), k = Math.min(1, 500 / im.naturalWidth); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  const g = c.getContext('2d')!; g.drawImage(im, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height);
}
