"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { getQueue } from "@/server/dispatch/queue";
import { logger } from "@/lib/logger";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Dispatch QR + WhatsApp for a single attendance record.
 * Enqueues a job (stable jobId = attendanceId for idempotency).
 */
export async function dispatchAttendance(attendanceId: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  const attendance = await db.eventAttendance.findUnique({
    where: { id: attendanceId },
    include: { doctor: true },
  });

  if (!attendance) {
    return { ok: false, error: "Attendance not found" };
  }

  if (attendance.status === "CANCELLED") {
    return { ok: false, error: "Cannot dispatch a cancelled attendance" };
  }

  if (!attendance.doctor.whatsappOptIn) {
    return { ok: false, error: "Doctor has not opted in to WhatsApp messages" };
  }

  // Idempotency: already sent
  if (["SENT", "DELIVERED", "READ"].includes(attendance.status)) {
    return { ok: true, data: undefined };
  }

  try {
    const queue = await getQueue();
    await queue.enqueue({ attendanceId, type: "dispatch" });
    logger.info({ attendanceId }, "[action] dispatch enqueued");

    revalidatePath(`/dashboard/events/${attendance.eventId}`);
    return { ok: true, data: undefined };
  } catch (e) {
    logger.error({ error: e, attendanceId }, "[action] dispatch enqueue failed");
    return { ok: false, error: "Failed to enqueue dispatch" };
  }
}

/**
 * Bulk dispatch all PENDING/FAILED attendance for an event.
 */
export async function dispatchEvent(eventId: string): Promise<ActionResult<{ enqueued: number }>> {
  await requireRole("ADMIN");

  const pending = await db.eventAttendance.findMany({
    where: {
      eventId,
      status: { in: ["PENDING", "QUEUED", "FAILED"] },
      doctor: { whatsappOptIn: true, deletedAt: null },
    },
    select: { id: true },
  });

  const queue = await getQueue();
  for (const a of pending) {
    await queue.enqueue({ attendanceId: a.id, type: "dispatch" });
  }

  logger.info({ eventId, count: pending.length }, "[action] bulk dispatch enqueued");
  revalidatePath(`/dashboard/events/${eventId}`);
  return { ok: true, data: { enqueued: pending.length } };
}

/**
 * Resend a failed/lost message for a single attendance.
 * Forces re-processing even if previously SENT.
 */
export async function resendAttendance(attendanceId: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  const attendance = await db.eventAttendance.findUnique({
    where: { id: attendanceId },
    include: { doctor: true },
  });

  if (!attendance) {
    return { ok: false, error: "Attendance not found" };
  }

  if (!attendance.doctor.whatsappOptIn) {
    return { ok: false, error: "Doctor has not opted in to WhatsApp messages" };
  }

  try {
    const queue = await getQueue();
    await queue.enqueue({ attendanceId, type: "resend" });
    logger.info({ attendanceId }, "[action] resend enqueued");

    revalidatePath(`/dashboard/events/${attendance.eventId}`);
    return { ok: true, data: undefined };
  } catch (e) {
    logger.error({ error: e, attendanceId }, "[action] resend enqueue failed");
    return { ok: false, error: "Failed to enqueue resend" };
  }
}
