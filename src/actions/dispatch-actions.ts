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
 * Dispatch QR + WhatsApp for a single registration record.
 * Enqueues a job (stable jobId = registrationId for idempotency).
 */
export async function dispatchAttendance(registrationId: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  const registration = await db.eventRegistration.findUnique({
    where: { id: registrationId },
    include: { doctor: true },
  });

  if (!registration) {
    return { ok: false, error: "Registration not found" };
  }

  if (registration.status === "CANCELLED") {
    return { ok: false, error: "Cannot dispatch a cancelled registration" };
  }

  if (!registration.doctor.whatsappOptIn) {
    return { ok: false, error: "Doctor has not opted in to WhatsApp messages" };
  }

  // Idempotency: already sent
  if (["SENT", "DELIVERED", "READ"].includes(registration.status)) {
    return { ok: true, data: undefined };
  }

  try {
    const queue = await getQueue();
    await queue.enqueue({ registrationId, type: "dispatch" });
    logger.info({ registrationId }, "[action] dispatch enqueued");

    revalidatePath(`/dashboard/events/${registration.eventId}`);
    return { ok: true, data: undefined };
  } catch (e) {
    logger.error({ error: e, registrationId }, "[action] dispatch enqueue failed");
    return { ok: false, error: "Failed to enqueue dispatch" };
  }
}

/**
 * Bulk dispatch all PENDING/FAILED registrations for an event.
 */
export async function dispatchEvent(eventId: string): Promise<ActionResult<{ enqueued: number }>> {
  await requireRole("ADMIN");

  const pending = await db.eventRegistration.findMany({
    where: {
      eventId,
      status: { in: ["PENDING", "QUEUED", "FAILED"] },
      doctor: { whatsappOptIn: true, deletedAt: null },
    },
    select: { id: true },
  });

  const queue = await getQueue();
  for (const reg of pending) {
    await queue.enqueue({ registrationId: reg.id, type: "dispatch" });
  }

  logger.info({ eventId, count: pending.length }, "[action] bulk dispatch enqueued");
  revalidatePath(`/dashboard/events/${eventId}`);
  return { ok: true, data: { enqueued: pending.length } };
}

/**
 * Resend a failed/lost message for a single registration.
 * Forces re-processing even if previously SENT.
 */
export async function resendAttendance(registrationId: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  const registration = await db.eventRegistration.findUnique({
    where: { id: registrationId },
    include: { doctor: true },
  });

  if (!registration) {
    return { ok: false, error: "Registration not found" };
  }

  if (!registration.doctor.whatsappOptIn) {
    return { ok: false, error: "Doctor has not opted in to WhatsApp messages" };
  }

  try {
    const queue = await getQueue();
    await queue.enqueue({ registrationId, type: "resend" });
    logger.info({ registrationId }, "[action] resend enqueued");

    revalidatePath(`/dashboard/events/${registration.eventId}`);
    return { ok: true, data: undefined };
  } catch (e) {
    logger.error({ error: e, registrationId }, "[action] resend enqueue failed");
    return { ok: false, error: "Failed to enqueue resend" };
  }
}
