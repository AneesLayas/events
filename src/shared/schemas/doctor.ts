import { z } from "zod";
import { normalizeToE164 } from "@/lib/phone";

/**
 * Shared Zod schema for doctor create/update (client + server).
 * Phone is validated and normalized to E.164 via transform.
 */
export const doctorSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  whatsappNumber: z
    .string()
    .min(1, "WhatsApp number is required")
    .transform((val, ctx) => {
      try {
        return normalizeToE164(val);
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Invalid WhatsApp number — must be a valid international number (e.g. +218912345678)",
        });
        return z.NEVER;
      }
    }),
  specialty: z
    .string()
    .max(100, "Specialty must be at most 100 characters")
    .optional()
    .or(z.literal("")),
  photoUrl: z.string().url().optional().or(z.literal("")),
  whatsappOptIn: z.boolean().default(false),
});

export type DoctorInput = z.infer<typeof doctorSchema>;

export const doctorSearchSchema = z.object({
  query: z.string().trim().optional().default(""),
});
