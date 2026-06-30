"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { logger } from "@/lib/logger";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Reschedule a doctor from one day to another within the same event.
 * The registration and QR token stay the same — only the ScheduledDay moves.
 */
export async function rescheduleDoctor(
  scheduledDayId: string,
  newDateStr: string // yyyy-mm-dd
): Promise<ActionResult<{ scheduledDayId: string }>> {
  await requireRole("ADMIN");

  const day = await db.scheduledDay.findUnique({
    where: { id: scheduledDayId },
    include: { registration: { include: { event: true } } },
  });

  if (!day) {
    return { ok: false, error: "Scheduled day not found" };
  }

  if (day.checkedInAt) {
    return { ok: false, error: "Cannot reschedule an already checked-in day" };
  }

  const event = day.registration.event;
  const newDate = new Date(`${newDateStr}T00:00:00Z`);
  const startDay = new Date(`${event.startDate.toISOString().slice(0, 10)}T00:00:00Z`);
  const endDay = new Date(`${event.endDate.toISOString().slice(0, 10)}T00:00:00Z`);

  if (newDate < startDay || newDate > endDay) {
    return { ok: false, error: "New date is outside the event range" };
  }

  // Check if the doctor already has this day scheduled
  const existing = await db.scheduledDay.findUnique({
    where: {
      registrationId_attendanceDate: {
        registrationId: day.registrationId,
        attendanceDate: newDate,
      },
    },
  });
  if (existing) {
    return { ok: false, error: "Doctor already scheduled on the new date" };
  }

  // Update the scheduled day date
  const updated = await db.scheduledDay.update({
    where: { id: scheduledDayId },
    data: { attendanceDate: newDate },
  });

  logger.info(
    { scheduledDayId, oldDate: day.attendanceDate, newDate, registrationId: day.registrationId },
    "[reschedule] day rescheduled"
  );

  revalidatePath(`/dashboard/events/${event.id}`);
  return { ok: true, data: { scheduledDayId: updated.id } };
}

