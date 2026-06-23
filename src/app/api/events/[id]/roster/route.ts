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

  const [attendances, doctors, staff] = await Promise.all([
    db.eventAttendance.findMany({
      where: { eventId: id, status: { not: "CANCELLED" } },
      include: { doctor: true, checkedInBy: true },
      orderBy: { attendanceDate: "asc" },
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

  // Group attendances by date
  const roster: Record<string, typeof attendances> = {};
  for (const a of attendances) {
    const key = a.attendanceDate.toISOString().slice(0, 10);
    if (!roster[key]) roster[key] = [];
    roster[key].push(a);
  }

  // Serialize dates for JSON
  const serializedRoster: Record<string, Array<{
    id: string;
    status: string;
    checkedInAt: string | null;
    qrTokenRevoked: boolean;
    doctor: { id: string; name: string; whatsappNumber: string };
    checkedInBy: { id: string; name: string } | null;
  }>> = {};
  for (const [day, list] of Object.entries(roster)) {
    serializedRoster[day] = list.map((a) => ({
      id: a.id,
      status: a.status,
      checkedInAt: a.checkedInAt?.toISOString() ?? null,
      qrTokenRevoked: a.qrTokenRevoked,
      doctor: { id: a.doctor.id, name: a.doctor.name, whatsappNumber: a.doctor.whatsappNumber },
      checkedInBy: a.checkedInBy ? { id: a.checkedInBy.id, name: a.checkedInBy.name } : null,
    }));
  }

  return NextResponse.json({
    roster: serializedRoster,
    doctors,
    staff: staff.map((s) => ({ id: s.id, user: { id: s.user.id, name: s.user.name, email: s.user.email } })),
  });
}
