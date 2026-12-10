/** Check digit for the first 12 digits of an EAN-13. */
export function ean13CheckDigit(first12: string): number {
  const sum = [...first12].reduce((total, d, i) => total + Number(d) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

export function isEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}

/**
 * A new 13-digit code for products without one. The "20" prefix is GS1's
 * in-store range, so it never clashes with a manufacturer's barcode.
 */
export function newInternalEan13(randomDigit: () => number): string {
  let body = "20";
  while (body.length < 12) body += String(randomDigit() % 10);
  return body + ean13CheckDigit(body);
}

/** Codes this system generated before switching to EAN-13 (MTH- + 32 hex). */
export const isLegacyGeneratedBarcode = (code: string) => /^MTH-[0-9A-F]{32}$/.test(code);
