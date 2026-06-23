/**
 * Date formatting helpers. All formatting happens in the event's IANA timezone,
 * never server-local time (per §9 compliance).
 */

/**
 * Format a date in a given timezone.
 * @param date - The date to format
 * @param timezone - IANA timezone (e.g. "Africa/Tripoli")
 * @param formatStr - Intl DateTimeFormat options pattern: "date", "datetime", or a custom pattern
 */
export function format(
  date: Date,
  timezone: string,
  style: "date" | "datetime" | "time" = "date"
): string {
  const opts: Intl.DateTimeFormatOptions =
    style === "datetime"
      ? { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: timezone }
      : style === "time"
        ? { hour: "2-digit", minute: "2-digit", timeZone: timezone }
        : { year: "numeric", month: "short", day: "numeric", timeZone: timezone };

  return new Intl.DateTimeFormat("en-US", opts).format(date);
}

/**
 * Get the current date (day only) in a given timezone as a Date at midnight.
 */
export function todayInTimezone(timezone: string): Date {
  const now = new Date();
  // Format today in the timezone, then parse back
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).formatToParts(now);

  const y = parts.find((p) => p.type === "year")!.value;
  const m = parts.find((p) => p.type === "month")!.value;
  const d = parts.find((p) => p.type === "day")!.value;

  // Construct as a date at local midnight of that day (UTC interpretation)
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

/**
 * Check if a date (in UTC) matches "today" in the given timezone.
 */
export function isToday(date: Date, timezone: string): boolean {
  return date.toISOString().slice(0, 10) === todayInTimezone(timezone).toISOString().slice(0, 10);
}

/**
 * Format a date as an HTML <input type="date"> value (yyyy-mm-dd).
 */
export function toDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}
