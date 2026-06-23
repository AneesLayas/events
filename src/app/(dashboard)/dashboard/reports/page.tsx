import { requireRole } from "@/server/auth/guards";
import { listEvents } from "@/actions/event-actions";
import { getAttendanceReport, getNoShowReport } from "@/actions/report-actions";
import { ReportsClient } from "@/components/reports/reports-client";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const session = await requireRole("ADMIN", "VIEWER");
  const { eventId } = await searchParams;

  const [events, attendance, noShows] = await Promise.all([
    listEvents(),
    getAttendanceReport(eventId),
    getNoShowReport(eventId),
  ]);

  return (
    <ReportsClient
      events={events.map((e) => ({ id: e.id, name: e.name }))}
      selectedEventId={eventId || ""}
      attendance={attendance}
      noShows={noShows}
      isAdmin={session.user.role === "ADMIN"}
    />
  );
}
