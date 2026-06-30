import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const [registrations, doctors, staff] = await Promise.all([
    db.eventRegistration.findMany({
      where: { eventId: id, status: { not: "CANCELLED" } },
      include: { doctor: true, scheduledDays: { include: { checkedInBy: true } } },
    }),
    db.doctor.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true, whatsappNumber: true },
    }),
    db.eventStaff.findMany({
      where: { eventId: id },
      include: { user: true },
    }),
  ]);

  // Group by date
  const roster: Record<string, any[]> = {};
  for (const reg of registrations) {
    for (const day of reg.scheduledDays) {
      const key = day.attendanceDate.toISOString().slice(0, 10);
      if (!roster[key]) roster[key] = [];
      roster[key].push({
        id: reg.id,
        scheduledDayId: day.id,
        status: reg.status,
        checkedInAt: day.checkedInAt?.toISOString() ?? null,
        qrTokenRevoked: reg.qrTokenRevoked,
        doctor: { id: reg.doctor.id, name: reg.doctor.name, whatsappNumber: reg.doctor.whatsappNumber },
        checkedInBy: day.checkedInBy ? { id: day.checkedInBy.id, name: day.checkedInBy.name } : null,
      });
    }
  }

  // Sort doctors alphabetically
  for (const list of Object.values(roster)) {
    list.sort((a, b) => a.doctor.name.localeCompare(b.doctor.name));
  }

  const serializedRoster = roster;

  return NextResponse.json({
    roster: serializedRoster,
    doctors,
    staff: staff.map((s) => ({ id: s.id, user: { id: s.user.id, name: s.user.name, email: s.user.email } })),
  });
}
