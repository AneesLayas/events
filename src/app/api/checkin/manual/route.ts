import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { confirmCheckIn } from "@/server/checkin";
import { logger } from "@/lib/logger";

/**
 * Manual check-in: rep searches roster by doctor name/phone and checks in
 * without a QR scan (checkInMethod = MANUAL).
 * This is the fallback when a doctor can't show the QR.
 */
const manualSchema = z.object({
  attendanceId: z.string().min(1), // actually registrationId, kept for backwards compat
});

// Search endpoint: find registrations by doctor name or phone for an event
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "MED_REP" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || "";
  const eventId = searchParams.get("eventId");

  if (!eventId) {
    return NextResponse.json({ error: "eventId required" }, { status: 400 });
  }

  // Scoping: med reps only see their assigned events
  if (session.user.role === "MED_REP") {
    const assigned = await db.eventStaff.findUnique({
      where: { userId_eventId: { userId: session.user.id, eventId } },
    });
    if (!assigned) {
      return NextResponse.json({ error: "Not assigned to this event" }, { status: 403 });
    }
  }

  const registrations = await db.eventRegistration.findMany({
    where: {
      eventId,
      status: { not: "CANCELLED" },
      doctor: {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { whatsappNumber: { contains: query, mode: "insensitive" } },
        ],
      },
    },
    include: {
      doctor: true,
      scheduledDays: { orderBy: { attendanceDate: "asc" } },
    },
    take: 20,
  });

  return NextResponse.json({
    results: registrations.map((r) => ({
      attendanceId: r.id, // kept as attendanceId for frontend compat
      doctorName: r.doctor.name,
      specialty: r.doctor.specialty,
      whatsappNumber: r.doctor.whatsappNumber,
      photoUrl: r.doctor.photoUrl,
      status: r.status,
      attendanceDate: r.scheduledDays[0]?.attendanceDate.toISOString() ?? null,
      scheduledDays: r.scheduledDays.map((d) => d.attendanceDate.toISOString().slice(0, 10)),
    })),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "MED_REP" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = manualSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "attendanceId required" }, { status: 400 });
  }

  const result = await confirmCheckIn(
    parsed.data.attendanceId,
    session.user.id,
    session.user.role,
    "MANUAL"
  );
  logger.info({ repId: session.user.id, registrationId: parsed.data.attendanceId, result: result.result }, "[api/checkin/manual]");

  return NextResponse.json(result);
}

