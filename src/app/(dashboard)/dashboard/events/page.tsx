import { requireRole } from "@/server/auth/guards";
import { listEvents } from "@/actions/event-actions";
import { EventsClient } from "@/components/events/events-client";
import { format } from "@/lib/date";

export default async function EventsPage() {
  const session = await requireRole("ADMIN", "VIEWER", "MED_REP");
  const events = await listEvents();

  const formatted = events.map((e) => ({
    id: e.id,
    name: e.name,
    location: e.location,
    locationUrl: e.locationUrl ?? null,
    timezone: e.timezone,
    capacityPerDay: e.capacityPerDay,
    startLabel: format(e.startDate, e.timezone),
    endLabel: format(e.endDate, e.timezone),
    doctorCount: e._count.registrations,
    staffCount: e._count.staff,
  }));

  return (
    <div className="page space-y-6">
      <div>
        <h1 className="page-title">Events</h1>
        <p className="mt-1 text-sm text-slate-500">
          {events.length} event{events.length !== 1 ? "s" : ""}
        </p>
      </div>
      <EventsClient events={formatted} isAdmin={session.user.role === "ADMIN"} />
    </div>
  );
}
