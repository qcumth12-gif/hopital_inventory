import { cleanScannedCode } from "./scanned-code";

export type BarcodePlan = { kind: "register"; barcode: string } | { kind: "generate" } | { kind: "none" };

/** What to do with a new product's barcode: keep the one it came with, make one, or leave it. */
export function barcodePlan(entered: string, generate: boolean): BarcodePlan {
  const barcode = cleanScannedCode(entered);
  if (barcode) return { kind: "register", barcode };
  return generate ? { kind: "generate" } : { kind: "none" };
}

/** The name printed on a label: the one the user typed, else the product's name. */
export function labelTitle(custom: string, productName: string) {
  return custom.trim() || productName;
}
