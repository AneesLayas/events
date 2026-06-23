"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { logger } from "@/lib/logger";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Reschedule a doctor to a different day within the same event.
 * - Revokes the old QR token (so it can NEVER check in again)
 * - Sets the old attendance to CANCELLED
 * - Creates a new attendance with a fresh token
 *
 * Per §8: a stale QR must never check someone in after reschedule.
 */
export async function rescheduleDoctor(
  attendanceId: string,
  newDateStr: string // yyyy-mm-dd
): Promise<ActionResult<{ newAttendanceId: string }>> {
  await requireRole("ADMIN");

  const old = await db.eventAttendance.findUnique({
    where: { id: attendanceId },
    include: { event: true },
  });

  if (!old) {
    return { ok: false, error: "Attendance not found" };
  }

  if (old.status === "CHECKED_IN") {
    return { ok: false, error: "Cannot reschedule an already checked-in attendance" };
  }

  const newDate = new Date(`${newDateStr}T00:00:00Z`);
  const startDay = new Date(`${old.event.startDate.toISOString().slice(0, 10)}T00:00:00Z`);
  const endDay = new Date(`${old.event.endDate.toISOString().slice(0, 10)}T00:00:00Z`);

  if (newDate < startDay || newDate > endDay) {
    return { ok: false, error: "New date is outside the event range" };
  }

  // Check for existing attendance on the new day (avoid unique violation)
  const existing = await db.eventAttendance.findUnique({
    where: {
      doctorId_eventId_attendanceDate: {
        doctorId: old.doctorId,
        eventId: old.eventId,
        attendanceDate: newDate,
      },
    },
  });
  if (existing) {
    return { ok: false, error: "Doctor already scheduled on the new date" };
  }

  // Transaction: revoke old + create new
  const result = await db.$transaction(async (tx) => {
    // 1. Revoke + cancel the old attendance
    await tx.eventAttendance.update({
      where: { id: attendanceId },
      data: {
        status: "CANCELLED",
        qrTokenRevoked: true,
      },
    });

    // 2. Create new attendance with a fresh opaque token
    const newAttendance = await tx.eventAttendance.create({
      data: {
        doctorId: old.doctorId,
        eventId: old.eventId,
        attendanceDate: newDate,
        qrToken: crypto.randomBytes(32).toString("hex"),
        status: "PENDING",
      },
    });

    return newAttendance;
  });

  logger.info({ oldId: attendanceId, newId: result.id }, "[reschedule] doctor rescheduled, old token revoked");

  revalidatePath(`/dashboard/events/${old.eventId}`);
  return { ok: true, data: { newAttendanceId: result.id } };
}
