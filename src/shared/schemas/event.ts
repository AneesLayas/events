import { z } from "zod";

/**
 * Shared Zod schema for event create/update (client + server).
 * Validates that endDate >= startDate (check constraint mirror).
 */
export const eventSchema = z
  .object({
    name: z
      .string()
      .min(2, "Event name must be at least 2 characters")
      .max(200, "Event name must be at most 200 characters"),
    startDate: z.coerce.date({ message: "Start date is required" }),
    endDate: z.coerce.date({ message: "End date is required" }),
    location: z
      .string()
      .min(1, "Location is required")
      .max(200, "Location must be at most 200 characters"),
    locationUrl: z
      .string()
      .url("Must be a valid URL")
      .max(500, "URL is too long")
      .optional()
      .or(z.literal("")),
    description: z
      .string()
      .max(2000, "Description must be at most 2000 characters")
      .optional()
      .or(z.literal("")),
    timezone: z
      .string()
      .min(1, "Timezone is required")
      .refine(
        (tz) => {
          try {
            // Validate IANA timezone via Intl
            Intl.DateTimeFormat("en-US", { timeZone: tz });
            return true;
          } catch {
            return false;
          }
        },
        { message: "Invalid IANA timezone (e.g. Africa/Tripoli)" }
      ),
    capacityPerDay: z.preprocess(
      (val) => (val === "" || val === undefined || val === null ? undefined : Number(val)),
      z.number().int("Capacity must be a whole number").positive("Capacity must be positive").optional()
    ),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export type EventInput = z.infer<typeof eventSchema>;

// Common IANA timezones for the dropdown (deployment region focused)
export const COMMON_TIMEZONES = [
  "Africa/Tripoli",
  "Africa/Cairo",
  "Africa/Tunis",
  "Africa/Algiers",
  "Africa/Casablanca",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "UTC",
];
