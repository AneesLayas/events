import { auth } from "@/server/auth";
import { getDashboardMetrics } from "@/actions/report-actions";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await auth();
  const metrics = await getDashboardMetrics();

  const metricCards = [
    { label: "Total Doctors", value: metrics.totalDoctors },
    { label: "Upcoming Events", value: metrics.upcomingEvents },
    { label: "Scheduled", value: metrics.totalScheduled },
    { label: "Checked In", value: metrics.totalCheckedIn },
    { label: "Check-in Rate", value: `${metrics.checkInRate}%` },
    { label: "Dispatch Success", value: `${metrics.dispatchSuccessRate}%` },
    { label: "No-show Rate", value: `${metrics.noShowRate}%` },
    { label: "Failed Dispatches", value: metrics.totalFailed },
  ];

  return (
    <div className="page space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Welcome back, {session?.user.name} &middot;{" "}
            <span className="font-medium text-slate-700">{session?.user.role}</span>
          </p>
        </div>
        {session?.user.role === "MED_REP" && (
          <Link
            href="/scan"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Open Scanner
          </Link>
        )}
      </div>

      {/* Metric cards */}
      <div>
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">Overview</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metricCards.map((m) => (
            <div key={m.label} className="card p-5">
              <p className="text-sm text-slate-500">{m.label}</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{m.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick links */}
      {session?.user.role !== "MED_REP" && (
        <div>
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">Quick Links</p>
          <div className="flex flex-wrap gap-2">
            {[
              { href: "/dashboard/doctors", label: "Doctors" },
              { href: "/dashboard/events", label: "Events" },
              { href: "/dashboard/reports", label: "Reports" },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
