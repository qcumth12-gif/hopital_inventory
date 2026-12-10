const TIME_ZONE = "Asia/Bangkok";

/** "วันพุธที่ 10 ธันวาคม 2569" */
export function formatThaiDate(date: Date): string {
  const weekday = date.toLocaleDateString("th-TH", { weekday: "long", timeZone: TIME_ZONE });
  const rest = date.toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE });
  return `${weekday}ที่ ${rest}`;
}

/** Calendar day in Bangkok as YYYY-MM-DD. */
export function bangkokDay(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
}
