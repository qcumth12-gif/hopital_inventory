import sharp from "sharp";

/** Longest side of a stored product photo, px (the crop already makes them square). */
const MAX_SIDE = 800;

/** A product photo as WebP: much smaller than JPEG at the same look, so pages load faster. */
export async function toWebp(image: Buffer): Promise<Buffer> {
  return sharp(image)
    .rotate() // follow the camera's orientation tag, if any
    .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80, effort: 4 })
    .toBuffer();
}
