import { db } from "@/lib/db";
import { logger } from "@/lib/logger";

/**
 * Process a WhatsApp webhook status payload.
 * Meta sends statuses: sent, delivered, read, failed.
 * Correlates by wamid → updates the attendance record.
 */
interface WebhookStatus {
  id: string; // wamid
  status: "sent" | "delivered" | "read" | "failed";
  timestamp: string;
  errors?: Array<{ code: string; title: string }>;
}

interface WebhookPayload {
  object: string;
  entry: Array<{
    id: string;
    changes: Array<{
      value: {
        messaging_product: string;
        statuses?: WebhookStatus[];
        messages?: Array<unknown>; // inbound messages (optional)
      };
      field: string;
    }>;
  }>;
}

export async function handleWebhookPayload(rawBody: string): Promise<{ ok: boolean }> {
  let payload: WebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WebhookPayload;
  } catch {
    logger.error("[webhook] invalid JSON payload");
    return { ok: false };
  }

  if (payload.object !== "whatsapp_business_account") {
    logger.warn({ object: payload.object }, "[webhook] unexpected object type");
    return { ok: false };
  }

  for (const entry of payload.entry) {
    for (const change of entry.changes) {
      const statuses = change.value.statuses;
      if (!statuses) continue;

      for (const status of statuses) {
        await updateAttendanceStatus(status);
      }
    }
  }

  return { ok: true };
}

async function updateAttendanceStatus(status: WebhookStatus): Promise<void> {
  const wamid = status.id;

  const attendance = await db.eventAttendance.findFirst({
    where: { whatsappMessageId: wamid },
  });

  if (!attendance) {
    logger.warn({ wamid }, "[webhook] no attendance for wamid (may be from another source)");
    return;
  }

  const timestamp = new Date(Number(status.timestamp) * 1000);

  switch (status.status) {
    case "sent":
      // Already SENT from our send call; just ensure consistency
      if (attendance.status !== "SENT") {
        await db.eventAttendance.update({
          where: { id: attendance.id },
          data: { status: "SENT", sentAt: timestamp },
        });
      }
      break;

    case "delivered":
      await db.eventAttendance.update({
        where: { id: attendance.id },
        data: { status: "DELIVERED", deliveredAt: timestamp },
      });
      break;

    case "read":
      await db.eventAttendance.update({
        where: { id: attendance.id },
        data: { status: "READ", readAt: timestamp },
      });
      break;

    case "failed":
      const error = status.errors?.[0];
      await db.eventAttendance.update({
        where: { id: attendance.id },
        data: {
          status: "FAILED",
          failureReason: error ? `${error.code}: ${error.title}` : "Delivery failed",
        },
      });
      break;
  }

  logger.info({ wamid, status: status.status, attendanceId: attendance.id }, "[webhook] status updated");
}
