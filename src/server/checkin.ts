import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { verifyQrToken } from "@/lib/qr-token";
import { todayInTimezone, isToday } from "@/lib/date";
import type { CheckInResult } from "@prisma/client";

export interface ValidateResult {
  ok: boolean;
  result: CheckInResult;
  attendance?: {
    id: string;
    status: string;
    attendanceDate: string;
    checkedInAt: string | null;
    checkedInByName: string | null;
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

  // 2. Find attendance
  const attendance = await db.eventAttendance.findUnique({
    where: { id: payload.aid },
    include: { doctor: true, event: true, checkedInBy: true },
  });

  if (!attendance) {
    await logAttempt(repId, "INVALID_TOKEN", null, null);
    return { ok: false, result: "INVALID_TOKEN", message: "Token does not match any attendance record" };
  }

  // 3. Check revocation
  if (attendance.qrTokenRevoked) {
    await logAttempt(repId, "INVALID_TOKEN", attendance.id, attendance.doctorId);
    return { ok: false, result: "INVALID_TOKEN", message: "This QR token has been revoked" };
  }

  // 4. Check event assignment scoping (med reps must be assigned)
  if (repRole === "MED_REP") {
    const assigned = await db.eventStaff.findUnique({
      where: { userId_eventId: { userId: repId, eventId: attendance.eventId } },
    });
    if (!assigned) {
      await logAttempt(repId, "WRONG_EVENT", attendance.id, attendance.doctorId);
      return { ok: false, result: "WRONG_EVENT", message: "You are not assigned to this event" };
    }
  }

  // 5. Already checked in (idempotent — not an error)
  if (attendance.status === "CHECKED_IN") {
    await logAttempt(repId, "ALREADY_CHECKED_IN", attendance.id, attendance.doctorId);
    return {
      ok: true,
      result: "ALREADY_CHECKED_IN",
      attendance: {
        id: attendance.id,
        status: attendance.status,
        attendanceDate: attendance.attendanceDate.toISOString(),
        checkedInAt: attendance.checkedInAt?.toISOString() ?? null,
        checkedInByName: attendance.checkedInBy?.name ?? null,
      },
      doctor: {
        id: attendance.doctor.id,
        name: attendance.doctor.name,
        specialty: attendance.doctor.specialty,
        photoUrl: attendance.doctor.photoUrl,
        whatsappNumber: attendance.doctor.whatsappNumber,
      },
      event: {
        id: attendance.event.id,
        name: attendance.event.name,
        timezone: attendance.event.timezone,
        startDate: attendance.event.startDate.toISOString(),
        endDate: attendance.event.endDate.toISOString(),
      },
      message: attendance.checkedInBy
        ? `Already checked in by ${attendance.checkedInBy.name}`
        : "Already checked in",
    };
  }

  // 6. Check it's the right day (today in event timezone)
  const today = todayInTimezone(attendance.event.timezone);
  const attendanceDay = new Date(
    `${attendance.attendanceDate.toISOString().slice(0, 10)}T00:00:00Z`
  );
  if (today.toISOString().slice(0, 10) !== attendanceDay.toISOString().slice(0, 10)) {
    await logAttempt(repId, "WRONG_DAY", attendance.id, attendance.doctorId);
    return {
      ok: false,
      result: "WRONG_DAY",
      message: `Scheduled for ${attendance.attendanceDate.toISOString().slice(0, 10)}, not today`,
      attendance: {
        id: attendance.id,
        status: attendance.status,
        attendanceDate: attendance.attendanceDate.toISOString(),
        checkedInAt: null,
        checkedInByName: null,
      },
      doctor: {
        id: attendance.doctor.id,
        name: attendance.doctor.name,
        specialty: attendance.doctor.specialty,
        photoUrl: attendance.doctor.photoUrl,
        whatsappNumber: attendance.doctor.whatsappNumber,
      },
      event: {
        id: attendance.event.id,
        name: attendance.event.name,
        timezone: attendance.event.timezone,
        startDate: attendance.event.startDate.toISOString(),
        endDate: attendance.event.endDate.toISOString(),
      },
    };
  }

  // 7. Valid — return doctor details for confirmation
  return {
    ok: true,
    result: "SUCCESS",
    attendance: {
      id: attendance.id,
      status: attendance.status,
      attendanceDate: attendance.attendanceDate.toISOString(),
      checkedInAt: null,
      checkedInByName: null,
    },
    doctor: {
      id: attendance.doctor.id,
      name: attendance.doctor.name,
      specialty: attendance.doctor.specialty,
      photoUrl: attendance.doctor.photoUrl,
      whatsappNumber: attendance.doctor.whatsappNumber,
    },
    event: {
      id: attendance.event.id,
      name: attendance.event.name,
      timezone: attendance.event.timezone,
      startDate: attendance.event.startDate.toISOString(),
      endDate: attendance.event.endDate.toISOString(),
    },
    message: "Ready to check in — confirm identity",
  };
}

/**
 * Confirm check-in for a validated attendance.
 * Idempotent — safe to call multiple times.
 */
export async function confirmCheckIn(
  attendanceId: string,
  repId: string,
  repRole: string,
  method: "QR_SCAN" | "MANUAL",
  token?: string
): Promise<ValidateResult> {
  const attendance = await db.eventAttendance.findUnique({
    where: { id: attendanceId },
    include: { doctor: true, event: true, checkedInBy: true },
  });

  if (!attendance) {
    return { ok: false, result: "INVALID_TOKEN", message: "Attendance not found" };
  }

  if (method === "QR_SCAN") {
    if (!token) {
      await logAttempt(repId, "INVALID_TOKEN", attendance.id, attendance.doctorId);
      return { ok: false, result: "INVALID_TOKEN", message: "QR token required" };
    }
    const payload = verifyQrToken(token);
    if (!payload || payload.aid !== attendanceId) {
      await logAttempt(repId, "INVALID_TOKEN", attendance.id, attendance.doctorId);
      return { ok: false, result: "INVALID_TOKEN", message: "Invalid or forged QR token" };
    }
    if (attendance.qrTokenRevoked) {
      await logAttempt(repId, "INVALID_TOKEN", attendance.id, attendance.doctorId);
      return { ok: false, result: "INVALID_TOKEN", message: "This QR token has been revoked" };
    }
  }

  // Event scoping for med reps
  if (repRole === "MED_REP") {
    const assigned = await db.eventStaff.findUnique({
      where: { userId_eventId: { userId: repId, eventId: attendance.eventId } },
    });
    if (!assigned) {
      await logAttempt(repId, "WRONG_EVENT", attendance.id, attendance.doctorId);
      return { ok: false, result: "WRONG_EVENT", message: "Not assigned to this event" };
    }
  }

  // Check it's the right day
  const today = todayInTimezone(attendance.event.timezone);
  const attendanceDay = new Date(
    `${attendance.attendanceDate.toISOString().slice(0, 10)}T00:00:00Z`
  );
  if (today.toISOString().slice(0, 10) !== attendanceDay.toISOString().slice(0, 10)) {
    await logAttempt(repId, "WRONG_DAY", attendance.id, attendance.doctorId);
    return {
      ok: false,
      result: "WRONG_DAY",
      message: `Scheduled for ${attendance.attendanceDate.toISOString().slice(0, 10)}, not today`,
    };
  }

  // Idempotent: already checked in
  if (attendance.status === "CHECKED_IN") {
    await logAttempt(repId, "ALREADY_CHECKED_IN", attendance.id, attendance.doctorId);
    return {
      ok: true,
      result: "ALREADY_CHECKED_IN",
      attendance: {
        id: attendance.id,
        status: attendance.status,
        attendanceDate: attendance.attendanceDate.toISOString(),
        checkedInAt: attendance.checkedInAt?.toISOString() ?? null,
        checkedInByName: attendance.checkedInBy?.name ?? null,
      },
      doctor: {
        id: attendance.doctor.id,
        name: attendance.doctor.name,
        specialty: attendance.doctor.specialty,
        photoUrl: attendance.doctor.photoUrl,
        whatsappNumber: attendance.doctor.whatsappNumber,
      },
      event: {
        id: attendance.event.id,
        name: attendance.event.name,
        timezone: attendance.event.timezone,
        startDate: attendance.event.startDate.toISOString(),
        endDate: attendance.event.endDate.toISOString(),
      },
      message: "Already checked in",
    };
  }

  // Perform check-in (atomic update)
  const updated = await db.eventAttendance.update({
    where: { id: attendanceId },
    data: {
      status: "CHECKED_IN",
      checkedInAt: new Date(),
      checkedInById: repId,
      checkInMethod: method,
    },
    include: { doctor: true, event: true, checkedInBy: true },
  });

  await logAttempt(repId, "SUCCESS", attendance.id, attendance.doctorId, method);

  logger.info({ attendanceId, repId, method }, "[checkin] checked in");

  return {
    ok: true,
    result: "SUCCESS",
    attendance: {
      id: updated.id,
      status: updated.status,
      attendanceDate: updated.attendanceDate.toISOString(),
      checkedInAt: updated.checkedInAt?.toISOString() ?? null,
      checkedInByName: updated.checkedInBy?.name ?? null,
    },
    doctor: {
      id: updated.doctor.id,
      name: updated.doctor.name,
      specialty: updated.doctor.specialty,
      photoUrl: updated.doctor.photoUrl,
      whatsappNumber: updated.doctor.whatsappNumber,
    },
    event: {
      id: updated.event.id,
      name: updated.event.name,
      timezone: updated.event.timezone,
      startDate: updated.event.startDate.toISOString(),
      endDate: updated.event.endDate.toISOString(),
    },
    message: `✓ ${updated.doctor.name} — attendance marked`,
  };
}

/**
 * Write a CheckInLog audit row for every attempt.
 */
async function logAttempt(
  repId: string,
  result: CheckInResult,
  attendanceId: string | null,
  doctorId: string | null,
  method?: "QR_SCAN" | "MANUAL"
): Promise<void> {
  try {
    await db.checkInLog.create({
      data: {
        repId,
        result,
        attendanceId,
        doctorId,
        deviceInfo: method ? `${method} scan` : null,
      },
    });
  } catch (e) {
    logger.error({ error: e, repId, result }, "[checkin] failed to write audit log");
  }
}
