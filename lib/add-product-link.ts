/** Link to the add-product page with a scanned barcode filled in. */
export function addProductHref(barcode: string) {
  return `/admin/products?barcode=${encodeURIComponent(barcode.trim())}`;
}

/** The barcode passed to the add-product page, or "" if none or not plausible. */
export function barcodeFromQuery(search: string) {
  const value = new URLSearchParams(search).get("barcode")?.trim() ?? "";
  return value.length <= 100 && /^[\x21-\x7e]+$/.test(value) ? value : "";
}
