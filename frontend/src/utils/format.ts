import { brand } from "../config/brand";
import { localeFor } from "../i18n";

// Bangla readers expect "সকাল ১১:৩০", not "১১:৩০ AM".
const bnPeriod = (h: number) => (h < 4 ? "রাত" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত");

export const fmtTime = (iso: string, lng: string) => {
  const date = new Date(iso);
  if (lng !== "bn") {
    return new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: brand.timeZone }).format(date);
  }
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: brand.timeZone }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour")!.value);
  const m = Number(parts.find((p) => p.type === "minute")!.value);
  const nf = new Intl.NumberFormat("bn-BD");
  const nf2 = new Intl.NumberFormat("bn-BD", { minimumIntegerDigits: 2 });
  return `${bnPeriod(h)} ${nf.format(h % 12 || 12)}:${nf2.format(m)}`;
};

export const fmtDay = (iso: string, lng: string) =>
  new Intl.DateTimeFormat(localeFor(lng), { weekday: "long", day: "numeric", month: "long", timeZone: brand.timeZone }).format(new Date(iso));

export const fmtWeekday = (iso: string, lng: string) =>
  new Intl.DateTimeFormat(localeFor(lng), { weekday: "long", timeZone: brand.timeZone }).format(new Date(iso));

export const fmtNumber = (n: number, lng: string) => new Intl.NumberFormat(localeFor(lng)).format(n);

export const fmtDayMonth = (iso: string, lng: string) =>
  new Intl.DateTimeFormat(localeFor(lng), { day: "numeric", month: "short", timeZone: brand.timeZone }).format(new Date(iso));

/** Hour of day in Dhaka, for greetings. */
export const dhakaHour = (d = new Date()) =>
  Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: brand.timeZone }).format(d));

/** Bangla digits typed on a Bangla keyboard (০–৯) become 0–9, so codes and numbers work in either script. */
export const toAsciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));

export const fmtDate = (iso: string, lng: string) =>
  new Intl.DateTimeFormat(localeFor(lng), { day: "numeric", month: "short", year: "numeric", timeZone: brand.timeZone }).format(new Date(iso));

/** Today in Dhaka as "2027-01-31", whatever the device's own time zone is. */
export const dhakaToday = () =>
  new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: brand.timeZone }).format(new Date());

/** Whole days from today to a "2027-01-31" date; negative when it has passed. */
export const daysUntil = (date: string) => Math.round((Date.parse(date) - Date.parse(dhakaToday())) / 86_400_000);

/** Papers and kinds of work have a Bangla and an English name; one of them may be empty. */
export const pickName = (bn: string, en: string, lng: string) => (lng === "bn" ? bn || en : en || bn);
