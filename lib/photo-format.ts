/** Whether a product's photo link points at an older JPEG/PNG file rather than WebP. */
export function isOldPhoto(photoUrl?: string): boolean {
  if (!photoUrl) return false;
  try {
    return !new URL(photoUrl).pathname.toLowerCase().endsWith(".webp");
  } catch {
    return false;
  }
}
