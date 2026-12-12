import { cleanScannedCode, MAX_BARCODE_LENGTH } from "./scanned-code";

/** Link to the add-product page with a scanned barcode filled in. */
export function addProductHref(barcode: string) {
  return `/admin/products?barcode=${encodeURIComponent(cleanScannedCode(barcode))}`;
}

/** The barcode passed to the add-product page, or "" if none or not plausible. */
export function barcodeFromQuery(search: string) {
  const value = cleanScannedCode(new URLSearchParams(search).get("barcode") ?? "");
  return value.length <= MAX_BARCODE_LENGTH ? value : "";
}
