import { z } from "zod";

/**
 * Roles that can be managed through the Staff UI.
 * Mirrors the Prisma `Role` enum (minus nothing — all three are manageable here).
 */
export const staffRoleSchema = z.enum(["MED_REP", "VIEWER", "ADMIN"]);
export type StaffRole = z.infer<typeof staffRoleSchema>;

/**
 * Create form for a staff member. Email is normalized to lowercase.
 * Password is set by the admin and hashed server-side.
 */
export const staffCreateSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Must be a valid email address")
    .transform((v) => v.trim().toLowerCase()),
  role: staffRoleSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});
export type StaffCreateInput = z.infer<typeof staffCreateSchema>;

/**
 * Update form. Password is optional — when omitted, the existing hash is kept.
 */
export const staffUpdateSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Must be a valid email address")
    .transform((v) => v.trim().toLowerCase()),
  role: staffRoleSchema,
  // Optional — only present when the admin sets a new password.
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters")
    .optional()
    .or(z.literal("")),
});
export type StaffUpdateInput = z.infer<typeof staffUpdateSchema>;

/**
 * Standalone password (re)set, used to reactivate an inactive staff member
 * or rotate credentials without touching other fields.
 */
export const staffPasswordSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters"),
});
export type StaffPasswordInput = z.infer<typeof staffPasswordSchema>;

export const staffSearchSchema = z.object({
  query: z.string().trim().optional().default(""),
});
