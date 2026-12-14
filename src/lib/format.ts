export const APP_TIMEZONE = "Africa/Algiers";

export function getDateKeyInTimeZone(
  date: Date = new Date(),
  timeZone = APP_TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const getPart = (type: "year" | "month" | "day") => {
    const value = parts.find((part) => part.type === type)?.value;
    if (!value) throw new Error(`Missing ${type} part in formatted date`);
    return value;
  };

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
}

export function dateKeyToLocalDate(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function localDateToDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatArabicNumber(value: number): string {
  return new Intl.NumberFormat("en-US", {
    numberingSystem: "latn",
  }).format(value);
}

export function formatArabicDate(
  date: Date | number | string,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat("ar-DZ", {
    ...options,
    timeZone: APP_TIMEZONE,
    numberingSystem: "latn",
  }).format(d);
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
