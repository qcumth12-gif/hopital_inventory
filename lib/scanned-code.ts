/** Longest barcode accepted; long GS1 codes on medical boxes can pass 100 characters. */
export const MAX_BARCODE_LENGTH = 200;

/**
 * The code exactly as printed on the box, whatever its length. Only what a scanner adds and a
 * person cannot see is dropped: a leading symbology tag (such as "]C1" or "]d2"), control
 * characters (GS1 separators, Enter, Tab) and surrounding spaces.
 */
export function cleanScannedCode(raw: string): string {
  return raw
    .trim()
    .replace(/^\][A-Za-z][0-9A-Za-z]/, "")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
}

/**
 * Accepts a camera read only after the same code comes back `needed` times in a row, so a
 * half-read barcode (too few or too many digits) is never taken as the real one.
 */
export function createReadConfirmer(needed = 2) {
  let last = "";
  let count = 0;
  return (raw: string): string | undefined => {
    const code = cleanScannedCode(raw);
    if (!code) return undefined;
    count = code === last ? count + 1 : 1;
    last = code;
    return count >= needed ? code : undefined;
  };
}
