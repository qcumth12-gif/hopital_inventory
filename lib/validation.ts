export function isSafeQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function sanitizeSheetText(value: string) {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}
