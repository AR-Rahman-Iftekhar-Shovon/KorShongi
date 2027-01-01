import type { Repeats } from "../api/works";
import { localeFor } from "../i18n";
import { dhakaToday } from "./format";

/**
 * The period a work is for, in the API's format:
 * yearly "2026-27" (July to June), quarterly "2026-Q4", monthly "2026-12", once "".
 */
const pad = (n: number) => String(n).padStart(2, "0");
const bnDigits = (s: string) => s.replace(/\d/g, (d) => String.fromCharCode(0x09e6 + Number(d)));
const monthName = (year: number, month: number, lng: string, withYear: boolean) =>
  new Intl.DateTimeFormat(localeFor(lng), { month: "long", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );

export function fmtPeriod(period: string, lng: string): string {
  const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
  if (quarter) {
    const year = Number(quarter[1]);
    const last = Number(quarter[2]) * 3;
    return `${monthName(year, last - 2, lng, false)}–${monthName(year, last, lng, true)}`;
  }
  // "2026-12" could be a month or a year pair; a year pair always ends in the next year's digits.
  const two = /^(\d{4})-(\d{2})$/.exec(period);
  if (two && (Number(two[1]) + 1) % 100 !== Number(two[2])) return monthName(Number(two[1]), Number(two[2]), lng, true);
  return lng === "bn" ? bnDigits(period) : period;
}

const monthly = (index: number) => `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
const quarterly = (index: number) => `${Math.floor(index / 4)}-Q${(index % 4) + 1}`;
const yearly = (start: number) => `${start}-${pad((start + 1) % 100)}`;

/** Choices for the form, newest first, with the most likely one picked: this year, or the last finished month or quarter. */
export function periodChoices(repeats: Repeats): { options: string[]; likely: string } {
  const [year, month] = dhakaToday().split("-").map(Number);
  const range = (now: number, ahead: number, back: number, make: (i: number) => string) =>
    Array.from({ length: ahead + back + 1 }, (_, i) => make(now + ahead - i));
  if (repeats === "monthly") {
    const now = year * 12 + month - 1;
    return { options: range(now, 2, 24, monthly), likely: monthly(now - 1) };
  }
  if (repeats === "quarterly") {
    const now = year * 4 + Math.floor((month - 1) / 3);
    return { options: range(now, 1, 8, quarterly), likely: quarterly(now - 1) };
  }
  if (repeats === "yearly") {
    const now = month >= 7 ? year : year - 1;
    return { options: range(now, 1, 6, yearly), likely: yearly(now) };
  }
  return { options: [], likely: "" };
}
