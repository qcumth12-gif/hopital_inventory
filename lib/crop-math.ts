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

/** The square of the source image that the frame shows. */
export function cropSource(width: number, height: number, frame: number, zoom: number, offset: Offset) {
  const scale = coverScale(width, height, frame) * zoom;
  const size = frame / scale;
  return {
    sx: Math.round(width / 2 - size / 2 - offset.x / scale),
    sy: Math.round(height / 2 - size / 2 - offset.y / scale),
    size: Math.round(size),
  };
}
