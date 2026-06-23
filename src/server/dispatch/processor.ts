import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { renderQrPng } from "@/lib/qr";
import { signQrToken } from "@/lib/qr-token";
import { getStorage } from "@/lib/storage";
import { sendWhatsAppMessage } from "./whatsapp";
import { format } from "@/lib/date";
import type { DispatchJob } from "./queue";

/**
 * Process a single dispatch job. IDEMPOTENT:
 * - Skips if already SENT/DELIVERED/READ (unless resend type)
 * - Generates QR PNG (cached if qrImageUrl exists)
 * - Uploads to storage
 * - Sends via WhatsApp
 * - Updates status with wamid or failure reason
 */
export async function processDispatchJob(job: DispatchJob): Promise<void> {
  const { attendanceId, type } = job;
  logger.info({ attendanceId, type }, "[dispatch] processing job");

  const attendance = await db.eventAttendance.findUnique({
    where: { id: attendanceId },
    include: { doctor: true, event: true },
  });

  if (!attendance) {
    logger.error({ attendanceId }, "[dispatch] attendance not found");
    return;
  }

  // Idempotency: skip if already sent (unless explicit resend)
  if (type !== "resend" && ["SENT", "DELIVERED", "READ"].includes(attendance.status)) {
    logger.info({ attendanceId, status: attendance.status }, "[dispatch] already sent, skipping");
    return;
  }

  // Only dispatch to opted-in doctors
  if (!attendance.doctor.whatsappOptIn) {
    await db.eventAttendance.update({
      where: { id: attendanceId },
      data: { status: "FAILED", failureReason: "Doctor has not opted in to WhatsApp" },
    });
    logger.warn({ attendanceId }, "[dispatch] doctor not opted in");
    return;
  }

  // Don't dispatch cancelled/checked-in
  if (attendance.status === "CANCELLED" || attendance.status === "CHECKED_IN") {
    logger.info({ attendanceId, status: attendance.status }, "[dispatch] cancelled/checked-in, skipping");
    return;
  }

  // Mark as QUEUED
  await db.eventAttendance.update({
    where: { id: attendanceId },
    data: { status: "QUEUED" },
  });

  try {
    // 1. Generate signed QR token + render PNG
    const signedToken = signQrToken(attendanceId);
    // Update qrToken to the signed version (the opaque lookup value)
    await db.eventAttendance.update({
      where: { id: attendanceId },
      data: { qrToken: signedToken },
    });

    let qrUrl = attendance.qrImageUrl;
    if (!qrUrl) {
      const png = await renderQrPng(signedToken);
      const key = `${attendanceId}.png`;
      const result = await getStorage().upload(key, png, "image/png");
      qrUrl = result.url;
      await db.eventAttendance.update({
        where: { id: attendanceId },
        data: { qrImageUrl: qrUrl },
      });
    }

    // 2. Send via WhatsApp
    const dateLabel = format(attendance.attendanceDate, attendance.event.timezone);
    const sendResult = await sendWhatsAppMessage({
      to: attendance.doctor.whatsappNumber,
      templateName: process.env.WHATSAPP_TEMPLATE_NAME || "event_qr",
      languageCode: "en",
      doctorName: attendance.doctor.name,
      dateLabel,
      // qrUrl could be uploaded to Meta for a media ID; using URL for now
    });

    // 3. Update status
    if (sendResult.success) {
      await db.eventAttendance.update({
        where: { id: attendanceId },
        data: {
          status: "SENT",
          sentAt: new Date(),
          whatsappMessageId: sendResult.wamid,
          failureReason: null,
        },
      });
      logger.info({ attendanceId, wamid: sendResult.wamid }, "[dispatch] sent successfully");
    } else {
      await db.eventAttendance.update({
        where: { id: attendanceId },
        data: {
          status: "FAILED",
          failureReason: `${sendResult.errorCode || "ERR"}: ${sendResult.error}`,
        },
      });
      logger.error({ attendanceId, error: sendResult.error }, "[dispatch] send failed");
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    await db.eventAttendance.update({
      where: { id: attendanceId },
      data: { status: "FAILED", failureReason: msg },
    });
    logger.error({ attendanceId, error: msg }, "[dispatch] job error");
  }
}
