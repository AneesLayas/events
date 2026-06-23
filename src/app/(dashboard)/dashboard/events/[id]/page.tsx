import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import { getEvent, getEventStats, type EventStats } from "@/actions/event-actions";
import { format } from "@/lib/date";
import { RosterPanel } from "@/components/scheduling/roster-panel";
import { StaffPanel } from "@/components/scheduling/staff-panel";

// Very simple custom tabs using pure Tailwind to avoid shadcn CSS clashes
function EventTabs({
  event,
  startDate,
  endDate,
  isAdmin,
  searchParams,
  stats,
}: {
  event: any;
  startDate: string;
  endDate: string;
  isAdmin: boolean;
  searchParams: any;
  stats: EventStats | null;
}) {
  const tab = searchParams?.tab || "info";

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex space-x-8">
          {[
            { id: "info", label: "Event Info" },
            { id: "roster", label: "Roster & Scheduling" },
            { id: "staff", label: "Staff" },
          ].map((t) => (
            <Link
              key={t.id}
              href={`?tab=${t.id}`}
              className={`whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium ${
                tab === t.id
                  ? "border-brand-500 text-brand-600"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>

      {tab === "info" && (
        <div className="space-y-6">
          <EventStatsSection
            stats={stats}
            startDate={startDate}
            endDate={endDate}
            capacityPerDay={event.capacityPerDay}
            timezone={event.timezone}
          />

          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="card p-4 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Location</p>
                {event.locationUrl ? (
                  <a href={event.locationUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 hover:underline inline-flex items-center gap-1">
                    {event.location}
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                  </a>
                ) : (
                  <p className="font-medium text-slate-900">{event.location}</p>
                )}
              </div>
              <div className="card p-4 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Capacity per day</p>
                <p className="font-medium text-slate-900">{event.capacityPerDay ?? "Unlimited"}</p>
              </div>
              <div className="card p-4 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Timezone</p>
                <p className="font-medium text-slate-900">{event.timezone}</p>
              </div>
              <div className="card p-4 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Scheduled attendances</p>
                <p className="font-medium text-slate-900">{event._count.attendances}</p>
              </div>
            </div>
            {event.description && (
              <div className="card p-4">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Description</p>
                <p className="text-sm text-slate-700 whitespace-pre-wrap">{event.description}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "roster" && (
        <RosterPanel
          eventId={event.id}
          startDate={startDate}
          endDate={endDate}
          timezone={event.timezone}
          capacityPerDay={event.capacityPerDay}
          isAdmin={isAdmin}
        />
      )}

      {tab === "staff" && (
        <StaffPanel
          eventId={event.id}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
}

// ── Statistics section ──────────────────────────────────────────

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-400/30",
  QUEUED: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20",
  SENT: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20",
  DELIVERED: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20",
  READ: "bg-cyan-50 text-cyan-700 ring-1 ring-inset ring-cyan-600/20",
  CHECKED_IN: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
  FAILED: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20",
  CANCELLED: "bg-slate-100 text-slate-400 ring-1 ring-inset ring-slate-400/20 line-through",
};

// Display order for the status distribution row.
const STATUS_ORDER = [
  "CHECKED_IN",
  "DELIVERED",
  "READ",
  "SENT",
  "QUEUED",
  "PENDING",
  "FAILED",
  "CANCELLED",
];

function StatCard({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: "default" | "success" | "warning" | "danger";
}) {
  const valueTone =
    tone === "success"
      ? "text-emerald-700"
      : tone === "warning"
        ? "text-amber-700"
        : tone === "danger"
          ? "text-red-700"
          : "text-slate-900";
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${valueTone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

function EventStatsSection({
  stats,
  startDate,
  endDate,
  capacityPerDay,
  timezone,
}: {
  stats: EventStats | null;
  startDate: string;
  endDate: string;
  capacityPerDay: number | null;
  timezone: string;
}) {
  // Empty state: no attendances scheduled yet.
  if (!stats || stats.scheduled === 0) {
    return (
      <div className="card p-6">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
          Statistics
        </p>
        <p className="mt-2 text-sm text-slate-500">
          No doctors scheduled yet. Check-in and dispatch statistics will appear
          here once attendances are added on the{" "}
          <Link href="?tab=roster" className="text-brand-600 hover:underline">
            Roster &amp; Scheduling
          </Link>{" "}
          tab.
        </p>
      </div>
    );
  }

  // Build the full day range, merging in any days that have data.
  const dayMap = new Map(stats.perDay.map((d) => [d.date, d]));
  const days: { date: string; scheduled: number; checkedIn: number }[] = [];
  {
    const cur = new Date(`${startDate}T00:00:00Z`);
    const last = new Date(`${endDate}T00:00:00Z`);
    while (cur <= last) {
      const key = cur.toISOString().slice(0, 10);
      const row = dayMap.get(key);
      days.push({
        date: key,
        scheduled: row?.scheduled ?? 0,
        checkedIn: row?.checkedIn ?? 0,
      });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  // Status badges, ordered, non-zero only.
  const statusEntries = STATUS_ORDER.filter((s) => (stats.statusCounts[s] ?? 0) > 0).map(
    (s) => ({ status: s, count: stats.statusCounts[s] })
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">
          Check-in &amp; Dispatch Statistics
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Scheduled" value={stats.scheduled} />
          <StatCard
            label="Checked In"
            value={stats.checkedIn}
            sub={`${stats.checkInRate}% check-in rate`}
            tone={stats.checkInRate >= 50 ? "success" : "default"}
          />
          <StatCard label="Dispatched" value={stats.dispatched} />
          <StatCard
            label="Failed"
            value={stats.failed}
            tone={stats.failed > 0 ? "danger" : "default"}
          />
          <StatCard
            label="No-show Rate"
            value={`${stats.noShowRate}%`}
            tone={stats.noShowRate >= 50 ? "warning" : "default"}
          />
          <StatCard
            label="Dispatch Success"
            value={`${stats.dispatchSuccessRate}%`}
            tone={
              stats.dispatchSuccessRate >= 80
                ? "success"
                : stats.dispatchSuccessRate < 50
                  ? "danger"
                  : "default"
            }
          />
        </div>
      </div>

      {statusEntries.length > 0 && (
        <div className="card p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            Status Distribution
          </p>
          <div className="flex flex-wrap gap-2">
            {statusEntries.map(({ status, count }) => (
              <span
                key={status}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                  STATUS_BADGE[status] ?? "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-400/30"
                }`}
              >
                {status.replace(/_/g, " ")}
                <span className="font-bold">{count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="card p-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
          Per-day Breakdown
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="pb-2 pr-4 font-medium">Day</th>
                <th className="pb-2 pr-4 font-medium">Scheduled</th>
                <th className="pb-2 pr-4 font-medium">Checked In</th>
                <th className="pb-2 pr-4 font-medium">Check-in Rate</th>
                <th className="pb-2 font-medium">
                  Capacity{capacityPerDay ? ` (${capacityPerDay}/day)` : ""}
                </th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const rate =
                  d.scheduled > 0
                    ? Math.round((d.checkedIn / d.scheduled) * 100)
                    : null;
                const capPct =
                  capacityPerDay && capacityPerDay > 0
                    ? Math.min(100, Math.round((d.scheduled / capacityPerDay) * 100))
                    : 0;
                return (
                  <tr key={d.date} className="border-b border-slate-100 last:border-0">
                    <td className="py-2 pr-4 font-medium text-slate-900">
                      {format(new Date(d.date), timezone)}
                    </td>
                    <td className="py-2 pr-4 text-slate-700">{d.scheduled}</td>
                    <td className="py-2 pr-4 text-slate-700">{d.checkedIn}</td>
                    <td className="py-2 pr-4">
                      {rate === null ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span
                          className={
                            rate >= 50 ? "text-emerald-700" : "text-slate-700"
                          }
                        >
                          {rate}%
                        </span>
                      )}
                    </td>
                    <td className="py-2 min-w-[140px]">
                      {capacityPerDay ? (
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full ${
                                capPct >= 100 ? "bg-red-500" : capPct >= 80 ? "bg-amber-500" : "bg-brand-500"
                              }`}
                              style={{ width: `${capPct}%` }}
                            />
                          </div>
                          <span className="text-xs text-slate-500">
                            {d.scheduled}/{capacityPerDay}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">∞</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default async function EventDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await requireRole("ADMIN", "VIEWER", "MED_REP");
  const { id } = await params;
  const sParams = await searchParams;
  const [event, stats] = await Promise.all([getEvent(id), getEventStats(id)]);

  if (!event) notFound();

  const isAdmin = session.user.role === "ADMIN";
  const startDate = event.startDate.toISOString().slice(0, 10);
  const endDate = event.endDate.toISOString().slice(0, 10);

  return (
    <div className="page space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="page-title">{event.name}</h1>
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600">
            {event.timezone}
          </span>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          {format(event.startDate, event.timezone)} —{" "}
          {format(event.endDate, event.timezone)} · {event.location}
        </p>
      </div>

      <EventTabs
        event={event}
        startDate={startDate}
        endDate={endDate}
        isAdmin={isAdmin}
        searchParams={sParams}
        stats={stats}
      />
    </div>
  );
}
