export type Offset = { x: number; y: number };

/** Scale at which the image's shorter side exactly fills a square frame. */
export const coverScale = (width: number, height: number, frame: number) => frame / Math.min(width, height);

/** Keeps the dragged image covering the whole frame (offset is the image centre's shift, in screen px). */
export function clampOffset(offset: Offset, width: number, height: number, frame: number, zoom: number): Offset {
  const scale = coverScale(width, height, frame) * zoom;
  const maxX = Math.max(0, (width * scale - frame) / 2);
  const maxY = Math.max(0, (height * scale - frame) / 2);
  const clamp = (v: number, max: number) => Math.min(max, Math.max(-max, v)) + 0; // + 0 turns -0 into 0
  return { x: clamp(offset.x, maxX), y: clamp(offset.y, maxY) };
}


/** Zoom (relative to cover) at which the whole image fits inside the frame: nothing cut off. */
export const fitZoom = (width: number, height: number) => Math.min(width, height) / Math.max(width, height);

/**
 * Where to draw the image on the saved square of `out` px so it matches the frame on screen.
 * Drawing by destination (not a source rectangle) keeps any empty margin white in every browser.
 */
export function cropPlacement(width: number, height: number, frame: number, zoom: number, offset: Offset, out: number) {
  const scale = coverScale(width, height, frame) * zoom;
  const k = out / frame;
  return {
    dx: Math.round((frame / 2 + offset.x - (width * scale) / 2) * k),
    dy: Math.round((frame / 2 + offset.y - (height * scale) / 2) * k),
    dw: Math.round(width * scale * k),
    dh: Math.round(height * scale * k),
  };
}
