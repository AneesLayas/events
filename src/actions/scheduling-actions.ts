"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { Prisma } from "@prisma/client";
import { scheduleSchema, staffAssignmentSchema } from "@/shared/schemas/scheduling";
import { renderQrPng } from "@/lib/qr";
import { signQrToken } from "@/lib/qr-token";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/**
 * Generate an opaque, signed QR token for an attendance record.
 * Uses HMAC-SHA256 with QR_SIGNING_SECRET (256-bit opaque token).
 */
function generateQrToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * List attendance (roster) for an event, grouped by day.
 */
export async function getEventRoster(eventId: string) {
  await requireRole("ADMIN", "VIEWER", "MED_REP");

  const registrations = await db.eventRegistration.findMany({
    where: { eventId, status: { not: "CANCELLED" } },
    include: { doctor: true, scheduledDays: { include: { checkedInBy: true } } },
  });

  // Group by date string (extract from scheduledDays)
  const byDay = new Map<string, any[]>();
  for (const reg of registrations) {
    for (const day of reg.scheduledDays) {
      const key = day.attendanceDate.toISOString().slice(0, 10);
      if (!byDay.has(key)) byDay.set(key, []);
      // Push a flat object mimicking the old EventAttendance for the UI
      byDay.get(key)!.push({
        id: reg.id,
        doctorId: reg.doctorId,
        eventId: reg.eventId,
        attendanceDate: day.attendanceDate,
        status: reg.status,
        qrImageUrl: reg.qrImageUrl,
        doctor: reg.doctor,
        checkedInAt: day.checkedInAt,
        checkedInBy: day.checkedInBy,
        scheduledDayId: day.id,
      });
    }
  }
  
  // Sort doctors within each day
  for (const [key, list] of byDay.entries()) {
    list.sort((a, b) => a.doctor.name.localeCompare(b.doctor.name));
  }

  return byDay;
}

/**
 * Schedule a doctor onto a specific event day.
 * Validates the date is within the event range.
 * Returns 409-equivalent on duplicate (unique constraint).
 */
export async function scheduleDoctor(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path.map(String).join(".") || "_"] = issue.message;
    }
    return { ok: false, error: "Validation failed", fieldErrors };
  }

  const { doctorId, eventId, attendanceDate } = parsed.data;

  // Fetch event to validate date range
  const event = await db.event.findUnique({ where: { id: eventId, deletedAt: null } });
  if (!event) {
    return { ok: false, error: "Event not found", fieldErrors: { eventId: "Event not found" } };
  }

  // Parse the date as a UTC day
  const date = new Date(`${attendanceDate}T00:00:00Z`);
  const startDay = new Date(`${event.startDate.toISOString().slice(0, 10)}T00:00:00Z`);
  const endDay = new Date(`${event.endDate.toISOString().slice(0, 10)}T00:00:00Z`);

  if (date < startDay || date > endDay) {
    return {
      ok: false,
      error: "Date is outside the event range",
      fieldErrors: { attendanceDate: `Must be between ${startDay.toISOString().slice(0, 10)} and ${endDay.toISOString().slice(0, 10)}` },
    };
  }

  // Verify doctor exists
  const doctor = await db.doctor.findUnique({ where: { id: doctorId, deletedAt: null } });
  if (!doctor) {
    return { ok: false, error: "Doctor not found", fieldErrors: { doctorId: "Doctor not found" } };
  }

  // Enforce capacity per day if set
  if (event.capacityPerDay) {
    const count = await db.scheduledDay.count({
      where: {
        attendanceDate: date,
        registration: { eventId, status: { not: "CANCELLED" } }
      },
    });
    if (count >= event.capacityPerDay) {
      return {
        ok: false,
        error: `Day is at capacity (${event.capacityPerDay})`,
        fieldErrors: { attendanceDate: "This day is full" },
      };
    }
  }

  try {
    // Upsert the EventRegistration (one per doctor per event)
    const registration = await db.eventRegistration.upsert({
      where: {
        doctorId_eventId: { doctorId, eventId },
      },
      update: {
        // If they were cancelled, restore them
        ...(true ? {
          status: "PENDING",
          qrTokenRevoked: false,
        } : {})
      },
      create: {
        doctorId,
        eventId,
        qrToken: generateQrToken(),
        status: "PENDING",
      },
    });

    // Check if day already scheduled
    const existingDay = await db.scheduledDay.findUnique({
      where: {
        registrationId_attendanceDate: { registrationId: registration.id, attendanceDate: date },
      },
    });

    if (existingDay) {
      return {
        ok: false,
        error: "This doctor is already scheduled for this day",
        fieldErrors: { doctorId: "Already scheduled for this day" },
      };
    }

    // Add the day
    await db.scheduledDay.create({
      data: {
        registrationId: registration.id,
        attendanceDate: date,
      },
    });

    revalidatePath(`/dashboard/events/${eventId}`);
    return { ok: true, data: { id: registration.id } };
  } catch (e) {
    console.error("scheduleDoctor error:", e);
    return { ok: false, error: "Failed to schedule doctor" };
  }
}

/**
 * Remove a doctor from a scheduled day (cancel attendance).
 * If it's the last day, revokes the QR token and cancels the registration.
 */
export async function cancelAttendance(scheduledDayId: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  try {
    const day = await db.scheduledDay.findUnique({
      where: { id: scheduledDayId },
      include: { registration: { include: { scheduledDays: true } } },
    });

    if (!day) return { ok: false, error: "Day not found" };

    // Remove the scheduled day
    await db.scheduledDay.delete({ where: { id: scheduledDayId } });

    // If this was the only day left, cancel the entire registration
    if (day.registration.scheduledDays.length <= 1) {
      await db.eventRegistration.update({
        where: { id: day.registrationId },
        data: {
          status: "CANCELLED",
          qrTokenRevoked: true,
        },
      });
    }

    revalidatePath(`/dashboard/events`);
    return { ok: true, data: undefined };
  } catch (e) {
    console.error("cancelAttendance error:", e);
    return { ok: false, error: "Failed to cancel attendance" };
  }
}

/**
 * List staff (med reps) assigned to an event.
 */
export async function getEventStaff(eventId: string) {
  await requireRole("ADMIN", "VIEWER", "MED_REP");
  return db.eventStaff.findMany({
    where: { eventId },
    include: { user: true },
  });
}

/**
 * Assign a med rep to an event.
 */
export async function assignStaff(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = staffAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Validation failed" };
  }

  const { userId, eventId } = parsed.data;

  // Verify user is a MED_REP
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "MED_REP") {
    return { ok: false, error: "Only MED_REP users can be assigned to events" };
  }

  try {
    const assignment = await db.eventStaff.create({
      data: { userId, eventId },
    });
    revalidatePath(`/dashboard/events/${eventId}`);
    return { ok: true, data: { id: assignment.id } };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return { ok: false, error: "This rep is already assigned to the event" };
    }
    console.error("assignStaff error:", e);
    return { ok: false, error: "Failed to assign staff" };
  }
}

/**
 * Remove a med rep from an event.
 */
export async function removeStaff(assignmentId: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  try {
    await db.eventStaff.delete({ where: { id: assignmentId } });
    revalidatePath(`/dashboard/events`);
    return { ok: true, data: undefined };
  } catch (e) {
    console.error("removeStaff error:", e);
    return { ok: false, error: "Failed to remove staff" };
  }
}

/**
 * Generate a QR code PNG for manual download / sending.
 * Returns the QR token string + a base64 data-URL of the PNG image.
 * The QR encodes the opaque signed token only (§5) — never a URL.
 */
export async function getQrCodeForRegistration(
  registrationId: string
): Promise<ActionResult<{ qrToken: string; dataUrl: string; doctorName: string; date: string }>> {
  await requireRole("ADMIN", "VIEWER", "MED_REP");

  const registration = await db.eventRegistration.findUnique({
    where: { id: registrationId },
    include: { doctor: true, event: true, scheduledDays: { orderBy: { attendanceDate: "asc" } } },
  });

  if (!registration) {
    return { ok: false, error: "Registration record not found" };
  }

  if (registration.qrTokenRevoked) {
    return { ok: false, error: "QR token has been revoked. Reschedule the doctor to generate a new one." };
  }

  // Use existing signed token, or generate a fresh one if not yet signed
  let token = registration.qrToken;
  if (!token || !token.includes(".")) {
    token = signQrToken(registrationId);
    await db.eventRegistration.update({
      where: { id: registrationId },
      data: { qrToken: token },
    });
  }

  const pngBuffer = await renderQrPng(token);
  const base64 = pngBuffer.toString("base64");
  const dataUrl = `data:image/png;base64,${base64}`;

  const dates = registration.scheduledDays
    .map((d: { attendanceDate: Date }) => d.attendanceDate.toISOString().slice(0, 10))
    .join(", ");

  return {
    ok: true,
    data: {
      qrToken: token,
      dataUrl,
      doctorName: registration.doctor.name,
      date: dates,
    },
  };
}
