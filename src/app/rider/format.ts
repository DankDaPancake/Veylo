const zone = "Asia/Ho_Chi_Minh";
const date = new Intl.DateTimeFormat("en-GB", { timeZone: zone, weekday: "short", day: "numeric", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" });

export function day(value: Date | string) { return date.format(new Date(value)); }
export function clock(value: Date | string) { return time.format(new Date(value)); }
export function windowLabel(start: Date, end: Date) {
  return day(start) + " · " + clock(start) + " – " + (day(start) !== day(end) ? day(end) + " · " : "") + clock(end);
}
