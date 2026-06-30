import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { verifyQrToken } from "@/lib/qr-token";
import { todayInTimezone, isToday } from "@/lib/date";
import type { CheckInResult } from "@prisma/client";

export interface ValidateResult {
  ok: boolean;
  result: CheckInResult;
  registration?: {
    id: string;
    status: string;
    scheduledDays: {
      id: string;
      attendanceDate: string;
      checkedInAt: string | null;
      checkedInByName: string | null;
    }[];
  };
  doctor?: {
    id: string;
    name: string;
    specialty: string | null;
    photoUrl: string | null;
    whatsappNumber: string;
  };
  event?: {
    id: string;
    name: string;
    timezone: string;
    startDate: string;
    endDate: string;
  };
  message?: string;
}

/**
 * Validate a scanned QR token for a specific rep/event.
 * Does NOT check in — returns doctor details for visual confirmation.
 */
export async function validateCheckIn(
  token: string,
  repId: string,
  repRole: string
): Promise<ValidateResult> {
  // 1. Verify token signature
  const payload = verifyQrToken(token);
  if (!payload) {
    await logAttempt(repId, "INVALID_TOKEN", null, null);
    return { ok: false, result: "INVALID_TOKEN", message: "Invalid or forged QR token" };
  }

  // 2. Find registration
  const registration = await db.eventRegistration.findUnique({
    where: { id: payload.rid },
    include: { doctor: true, event: true, scheduledDays: { include: { checkedInBy: true } } },
  });

  if (!registration) {
    await logAttempt(repId, "INVALID_TOKEN", null, null);
    return { ok: false, result: "INVALID_TOKEN", message: "Token does not match any registration record" };
  }

  // 3. Check revocation
  if (registration.qrTokenRevoked) {
    await logAttempt(repId, "INVALID_TOKEN", registration.id, registration.doctorId);
    return { ok: false, result: "INVALID_TOKEN", message: "This QR token has been revoked" };
  }

  // 4. Check event assignment scoping (med reps must be assigned)
  if (repRole === "MED_REP") {
    const assigned = await db.eventStaff.findUnique({
      where: { userId_eventId: { userId: repId, eventId: registration.eventId } },
    });
    if (!assigned) {
      await logAttempt(repId, "WRONG_EVENT", registration.id, registration.doctorId);
      return { ok: false, result: "WRONG_EVENT", message: "You are not assigned to this event" };
    }
  }

  // 5. Check if scheduled for today
  const today = todayInTimezone(registration.event.timezone);
  const todayStr = today.toISOString().slice(0, 10);
  
  const scheduledDay = registration.scheduledDays.find(d => 
    d.attendanceDate.toISOString().slice(0, 10) === todayStr
  );

  const formattedScheduledDays = registration.scheduledDays.map(d => ({
    id: d.id,
    attendanceDate: d.attendanceDate.toISOString(),
    checkedInAt: d.checkedInAt?.toISOString() ?? null,
    checkedInByName: d.checkedInBy?.name ?? null,
  }));

  if (!scheduledDay) {
    await logAttempt(repId, "WRONG_DAY", registration.id, registration.doctorId);
    const scheduledDates = registration.scheduledDays.map(d => d.attendanceDate.toISOString().slice(0, 10)).join(", ");
    return {
      ok: false,
      result: "WRONG_DAY",
      message: `Not scheduled for today. Scheduled for: ${scheduledDates}`,
      registration: {
        id: registration.id,
        status: registration.status,
        scheduledDays: formattedScheduledDays,
      },
      doctor: {
        id: registration.doctor.id,
        name: registration.doctor.name,
        specialty: registration.doctor.specialty,
        photoUrl: registration.doctor.photoUrl,
        whatsappNumber: registration.doctor.whatsappNumber,
      },
      event: {
        id: registration.event.id,
        name: registration.event.name,
        timezone: registration.event.timezone,
        startDate: registration.event.startDate.toISOString(),
        endDate: registration.event.endDate.toISOString(),
      },
    };
  }

  // 6. Already checked in (idempotent — not an error)
  if (scheduledDay.checkedInAt) {
    await logAttempt(repId, "ALREADY_CHECKED_IN", registration.id, registration.doctorId);
    return {
      ok: true,
      result: "ALREADY_CHECKED_IN",
      registration: {
        id: registration.id,
        status: registration.status,
        scheduledDays: formattedScheduledDays,
      },
      doctor: {
        id: registration.doctor.id,
        name: registration.doctor.name,
        specialty: registration.doctor.specialty,
        photoUrl: registration.doctor.photoUrl,
        whatsappNumber: registration.doctor.whatsappNumber,
      },
      event: {
        id: registration.event.id,
        name: registration.event.name,
        timezone: registration.event.timezone,
        startDate: registration.event.startDate.toISOString(),
        endDate: registration.event.endDate.toISOString(),
      },
      message: scheduledDay.checkedInBy
        ? `Already checked in by ${scheduledDay.checkedInBy.name}`
        : "Already checked in",
    };
  }

  // 7. Valid — return doctor details for confirmation
  return {
    ok: true,
    result: "SUCCESS",
    registration: {
      id: registration.id,
      status: registration.status,
      scheduledDays: formattedScheduledDays,
    },
    doctor: {
      id: registration.doctor.id,
      name: registration.doctor.name,
      specialty: registration.doctor.specialty,
      photoUrl: registration.doctor.photoUrl,
      whatsappNumber: registration.doctor.whatsappNumber,
    },
    event: {
      id: registration.event.id,
      name: registration.event.name,
      timezone: registration.event.timezone,
      startDate: registration.event.startDate.toISOString(),
      endDate: registration.event.endDate.toISOString(),
    },
    message: "Ready to check in — confirm identity",
  };
}

/**
 * Confirm check-in for a validated attendance.
 * Idempotent — safe to call multiple times.
 */
export async function confirmCheckIn(
  registrationId: string,
  repId: string,
  repRole: string,
  method: "QR_SCAN" | "MANUAL",
  token?: string
): Promise<ValidateResult> {
  const registration = await db.eventRegistration.findUnique({
    where: { id: registrationId },
    include: { doctor: true, event: true, scheduledDays: { include: { checkedInBy: true } } },
  });

  if (!registration) {
    return { ok: false, result: "INVALID_TOKEN", message: "Registration not found" };
  }

  if (method === "QR_SCAN") {
    if (!token) {
      await logAttempt(repId, "INVALID_TOKEN", registration.id, registration.doctorId);
      return { ok: false, result: "INVALID_TOKEN", message: "QR token required" };
    }
    const payload = verifyQrToken(token);
    if (!payload || payload.rid !== registrationId) {
      await logAttempt(repId, "INVALID_TOKEN", registration.id, registration.doctorId);
      return { ok: false, result: "INVALID_TOKEN", message: "Invalid or forged QR token" };
    }
    if (registration.qrTokenRevoked) {
      await logAttempt(repId, "INVALID_TOKEN", registration.id, registration.doctorId);
      return { ok: false, result: "INVALID_TOKEN", message: "This QR token has been revoked" };
    }
  }

  // Event scoping for med reps
  if (repRole === "MED_REP") {
    const assigned = await db.eventStaff.findUnique({
      where: { userId_eventId: { userId: repId, eventId: registration.eventId } },
    });
    if (!assigned) {
      await logAttempt(repId, "WRONG_EVENT", registration.id, registration.doctorId);
      return { ok: false, result: "WRONG_EVENT", message: "Not assigned to this event" };
    }
  }

  // Check if scheduled for today
  const today = todayInTimezone(registration.event.timezone);
  const todayStr = today.toISOString().slice(0, 10);
  
  const scheduledDay = registration.scheduledDays.find(d => 
    d.attendanceDate.toISOString().slice(0, 10) === todayStr
  );

  if (!scheduledDay) {
    await logAttempt(repId, "WRONG_DAY", registration.id, registration.doctorId);
    return {
      ok: false,
      result: "WRONG_DAY",
      message: `Not scheduled for today.`,
    };
  }

  const formattedScheduledDays = registration.scheduledDays.map(d => ({
    id: d.id,
    attendanceDate: d.attendanceDate.toISOString(),
    checkedInAt: d.id === scheduledDay.id ? new Date().toISOString() : (d.checkedInAt?.toISOString() ?? null),
    checkedInByName: d.id === scheduledDay.id ? "..." : (d.checkedInBy?.name ?? null),
  }));

  // Idempotent: already checked in
  if (scheduledDay.checkedInAt) {
    await logAttempt(repId, "ALREADY_CHECKED_IN", registration.id, registration.doctorId);
    return {
      ok: true,
      result: "ALREADY_CHECKED_IN",
      registration: {
        id: registration.id,
        status: registration.status,
        scheduledDays: registration.scheduledDays.map(d => ({
          id: d.id,
          attendanceDate: d.attendanceDate.toISOString(),
          checkedInAt: d.checkedInAt?.toISOString() ?? null,
          checkedInByName: d.checkedInBy?.name ?? null,
        })),
      },
      doctor: {
        id: registration.doctor.id,
        name: registration.doctor.name,
        specialty: registration.doctor.specialty,
        photoUrl: registration.doctor.photoUrl,
        whatsappNumber: registration.doctor.whatsappNumber,
      },
      event: {
        id: registration.event.id,
        name: registration.event.name,
        timezone: registration.event.timezone,
        startDate: registration.event.startDate.toISOString(),
        endDate: registration.event.endDate.toISOString(),
      },
      message: "Already checked in",
    };
  }

  // Perform check-in (atomic update on ScheduledDay)
  await db.scheduledDay.update({
    where: { id: scheduledDay.id },
    data: {
      checkedInAt: new Date(),
      checkedInById: repId,
      checkInMethod: method,
    },
  });

  await logAttempt(repId, "SUCCESS", registration.id, registration.doctorId, method);

  logger.info({ registrationId, scheduledDayId: scheduledDay.id, repId, method }, "[checkin] checked in");

  return {
    ok: true,
    result: "SUCCESS",
    registration: {
      id: registration.id,
      status: registration.status,
      scheduledDays: formattedScheduledDays,
    },
    doctor: {
      id: registration.doctor.id,
      name: registration.doctor.name,
      specialty: registration.doctor.specialty,
      photoUrl: registration.doctor.photoUrl,
      whatsappNumber: registration.doctor.whatsappNumber,
    },
    event: {
      id: registration.event.id,
      name: registration.event.name,
      timezone: registration.event.timezone,
      startDate: registration.event.startDate.toISOString(),
      endDate: registration.event.endDate.toISOString(),
    },
    message: `✓ ${registration.doctor.name} — attendance marked`,
  };
}

/**
 * Write a CheckInLog audit row for every attempt.
 */
async function logAttempt(
  repId: string,
  result: CheckInResult,
  registrationId: string | null,
  doctorId: string | null,
  method?: "QR_SCAN" | "MANUAL"
): Promise<void> {
  try {
    await db.checkInLog.create({
      data: {
        repId,
        result,
        registrationId,
        doctorId,
        deviceInfo: method ? `${method} scan` : null,
      },
    });
  } catch (e) {
    logger.error({ error: e, repId, result }, "[checkin] failed to write audit log");
  }
}
