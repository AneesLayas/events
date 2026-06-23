"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { Prisma } from "@prisma/client";
import { doctorSchema, doctorSearchSchema } from "@/shared/schemas/doctor";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function isUniqueViolation(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
  );
}

/**
 * List doctors (non-deleted) with optional search by name, number, or specialty.
 */
export async function listDoctors(search?: string) {
  await requireRole("ADMIN", "VIEWER");

  const { query } = doctorSearchSchema.parse({ query: search });
  const where: Prisma.DoctorWhereInput = { deletedAt: null };

  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { whatsappNumber: { contains: query, mode: "insensitive" } },
      { specialty: { contains: query, mode: "insensitive" } },
    ];
  }

  return db.doctor.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Get a single doctor by ID.
 */
export async function getDoctor(id: string) {
  await requireRole("ADMIN", "VIEWER");
  return db.doctor.findUnique({ where: { id, deletedAt: null } });
}

/**
 * Create a new doctor (ADMIN only).
 */
export async function createDoctor(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = doctorSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Validation failed", fieldErrors };
  }

  const data = parsed.data;

  try {
    // Check if a soft-deleted doctor with this number exists — restore instead of failing
    const existing = await db.doctor.findUnique({
      where: { whatsappNumber: data.whatsappNumber },
    });

    if (existing) {
      if (existing.deletedAt) {
        // Restore the soft-deleted doctor with updated info
        await db.doctor.update({
          where: { id: existing.id },
          data: {
            name: data.name,
            specialty: data.specialty || null,
            photoUrl: data.photoUrl || null,
            whatsappOptIn: data.whatsappOptIn,
            optInRecordedAt: data.whatsappOptIn ? new Date() : existing.optInRecordedAt,
            deletedAt: null,
          },
        });
        revalidatePath("/dashboard/doctors");
        return { ok: true, data: { id: existing.id } };
      }
      // Active (non-deleted) doctor with this number already exists
      return {
        ok: false,
        error: "A doctor with this WhatsApp number already exists",
        fieldErrors: { whatsappNumber: "This number is already registered" },
      };
    }

    const doctor = await db.doctor.create({
      data: {
        name: data.name,
        whatsappNumber: data.whatsappNumber,
        specialty: data.specialty || null,
        photoUrl: data.photoUrl || null,
        whatsappOptIn: data.whatsappOptIn,
        optInRecordedAt: data.whatsappOptIn ? new Date() : null,
      },
    });
    revalidatePath("/dashboard/doctors");
    return { ok: true, data: { id: doctor.id } };
  } catch (e) {
    console.error("createDoctor error:", e);
    return { ok: false, error: "Failed to create doctor. Please try again." };
  }
}

/**
 * Update an existing doctor (ADMIN only).
 */
export async function updateDoctor(
  id: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = doctorSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".") || "_";
      fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "Validation failed", fieldErrors };
  }

  const data = parsed.data;

  try {
    await db.doctor.update({
      where: { id, deletedAt: null },
      data: {
        name: data.name,
        whatsappNumber: data.whatsappNumber,
        specialty: data.specialty || null,
        photoUrl: data.photoUrl || null,
        whatsappOptIn: data.whatsappOptIn,
        // Update opt-in timestamp only when newly opted in
        optInRecordedAt: data.whatsappOptIn
          ? undefined // keep existing or set below
          : null,
      },
    });
    revalidatePath("/dashboard/doctors");
    return { ok: true, data: { id } };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return {
        ok: false,
        error: "A doctor with this WhatsApp number already exists",
        fieldErrors: { whatsappNumber: "This number is already registered" },
      };
    }
    console.error("updateDoctor error:", e);
    return { ok: false, error: "Failed to update doctor" };
  }
}

/**
 * Soft-delete a doctor (ADMIN only).
 */
export async function deleteDoctor(id: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  try {
    await db.doctor.update({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/dashboard/doctors");
    return { ok: true, data: undefined };
  } catch (e) {
    console.error("deleteDoctor error:", e);
    return { ok: false, error: "Failed to delete doctor" };
  }
}
