export const DEFAULT_CATEGORIES = ["เวชภัณฑ์", "วัสดุสิ้นเปลือง", "อุปกรณ์การแพทย์", "ยา", "ของใช้ผู้ป่วย"];
export const DEFAULT_UNITS = ["ชิ้น", "กล่อง", "ขวด", "แพ็ค", "ซอง", "ถุง", "ม้วน", "คู่", "หลอด", "แผ่น", "อัน", "ชุด"];

/** Values already in use (Thai order) then the usual ones not yet used, each once. */
export function choiceOptions(used: (string | undefined)[], defaults: string[]): string[] {
  const inUse = [...new Set(used.map((v) => v?.trim() ?? "").filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
  return [...inUse, ...defaults.filter((d) => !inUse.includes(d))];
}
