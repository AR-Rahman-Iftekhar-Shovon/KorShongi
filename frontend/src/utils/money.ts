import { toAsciiDigits } from "./format";

/** "৳২,৫০০" or "৳2,500", grouped the South Asian way: ৳1,00,000. */
export const fmtTaka = (n: number, lng: string) => `৳${new Intl.NumberFormat(lng === "bn" ? "bn-BD" : "en-IN").format(n)}`;

/** Whole taka as typed, in either script and with or without commas: "৫,০০০" is 5000. null when it is not a number. */
export const parseTaka = (typed: string) => {
  const digits = toAsciiDigits(typed).replace(/[\s,৳]/g, "");
  return /^\d{1,9}$/.test(digits) ? Number(digits) : null;
};
