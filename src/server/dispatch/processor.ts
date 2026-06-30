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
  const { registrationId, type } = job;
  logger.info({ registrationId, type }, "[dispatch] processing job");

  const registration = await db.eventRegistration.findUnique({
    where: { id: registrationId },
    include: { doctor: true, event: true, scheduledDays: { orderBy: { attendanceDate: 'asc' } } },
  });

  if (!registration) {
    logger.error({ registrationId }, "[dispatch] registration not found");
    return;
  }

  // Idempotency: skip if already sent (unless explicit resend)
  if (type !== "resend" && ["SENT", "DELIVERED", "READ"].includes(registration.status)) {
    logger.info({ registrationId, status: registration.status }, "[dispatch] already sent, skipping");
    return;
  }

  // Only dispatch to opted-in doctors
  if (!registration.doctor.whatsappOptIn) {
    await db.eventRegistration.update({
      where: { id: registrationId },
      data: { status: "FAILED", failureReason: "Doctor has not opted in to WhatsApp" },
    });
    logger.warn({ registrationId }, "[dispatch] doctor not opted in");
    return;
  }

  // Don't dispatch cancelled
  if (registration.status === "CANCELLED") {
    logger.info({ registrationId, status: registration.status }, "[dispatch] cancelled, skipping");
    return;
  }

  // Mark as QUEUED
  await db.eventRegistration.update({
    where: { id: registrationId },
    data: { status: "QUEUED" },
  });

  try {
    // 1. Generate signed QR token + render PNG
    const signedToken = signQrToken(registrationId);
    // Update qrToken to the signed version (the opaque lookup value)
    await db.eventRegistration.update({
      where: { id: registrationId },
      data: { qrToken: signedToken },
    });

    let qrUrl = registration.qrImageUrl;
    if (!qrUrl) {
      const png = await renderQrPng(signedToken);
      const key = `${registrationId}.png`;
      const result = await getStorage().upload(key, png, "image/png");
      qrUrl = result.url;
      await db.eventRegistration.update({
        where: { id: registrationId },
        data: { qrImageUrl: qrUrl },
      });
    }

    // 2. Send via WhatsApp
    const dateLabels = registration.scheduledDays.map(d => format(d.attendanceDate, registration.event.timezone)).join(" & ");
    
    // Fallback message text if template isn't setup perfectly for multiple dates
    // Ideally your template allows a long string for the date variable
    const sendResult = await sendWhatsAppMessage({
      to: registration.doctor.whatsappNumber,
      templateName: process.env.WHATSAPP_TEMPLATE_NAME || "event_qr",
      languageCode: "en",
      doctorName: registration.doctor.name,
      dateLabel: dateLabels,
    });

    // 3. Update status
    if (sendResult.success) {
      await db.eventRegistration.update({
        where: { id: registrationId },
        data: {
          status: "SENT",
          sentAt: new Date(),
          whatsappMessageId: sendResult.wamid,
          failureReason: null,
        },
      });
      logger.info({ registrationId, wamid: sendResult.wamid }, "[dispatch] sent successfully");
    } else {
      await db.eventRegistration.update({
        where: { id: registrationId },
        data: {
          status: "FAILED",
          failureReason: `${sendResult.errorCode || "ERR"}: ${sendResult.error}`,
        },
      });
      logger.error({ registrationId, error: sendResult.error }, "[dispatch] send failed");
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    await db.eventRegistration.update({
      where: { id: registrationId },
      data: { status: "FAILED", failureReason: msg },
    });
    logger.error({ registrationId, error: msg }, "[dispatch] job error");
  }
}
