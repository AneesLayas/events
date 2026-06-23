"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { Prisma } from "@prisma/client";
import { eventSchema } from "@/shared/schemas/event";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function toFieldErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join(".") || "_";
    fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/**
 * List all non-deleted events.
 */
export async function listEvents() {
  await requireRole("ADMIN", "VIEWER", "MED_REP");
  return db.event.findMany({
    where: { deletedAt: null },
    orderBy: { startDate: "asc" },
    include: {
      _count: { select: { attendances: true, staff: true } },
    },
  });
}

/**
 * Get a single event by ID (with staff and attendance counts).
 */
export async function getEvent(id: string) {
  await requireRole("ADMIN", "VIEWER", "MED_REP");
  return db.event.findUnique({
    where: { id, deletedAt: null },
    include: {
      _count: { select: { attendances: true, staff: true } },
    },
  });
}

/**
 * Create a new event (ADMIN only).
 */
export async function createEvent(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Validation failed", fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const data = parsed.data;

  try {
    const event = await db.event.create({
      data: {
        name: data.name,
        startDate: data.startDate,
        endDate: data.endDate,
        location: data.location,
        locationUrl: data.locationUrl || null,
        description: data.description || null,
        timezone: data.timezone,
        capacityPerDay: data.capacityPerDay ?? null,
      },
    });
    revalidatePath("/dashboard/events");
    revalidatePath(`/dashboard/events/${event.id}`);
    return { ok: true, data: { id: event.id } };
  } catch (e) {
    console.error("createEvent error:", e);
    return { ok: false, error: "Failed to create event" };
  }
}

/**
 * Update an existing event (ADMIN only).
 */
export async function updateEvent(
  id: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Validation failed", fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const data = parsed.data;

  try {
    await db.event.update({
      where: { id, deletedAt: null },
      data: {
        name: data.name,
        startDate: data.startDate,
        endDate: data.endDate,
        location: data.location,
        locationUrl: data.locationUrl || null,
        description: data.description || null,
        timezone: data.timezone,
        capacityPerDay: data.capacityPerDay ?? null,
      },
    });
    revalidatePath("/dashboard/events");
    revalidatePath(`/dashboard/events/${id}`);
    return { ok: true, data: { id } };
  } catch (e) {
    console.error("updateEvent error:", e);
    return { ok: false, error: "Failed to update event" };
  }
}

/**
 * Soft-delete an event (ADMIN only).
 */
export async function deleteEvent(id: string): Promise<ActionResult> {
  await requireRole("ADMIN");

  try {
    await db.event.update({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    revalidatePath("/dashboard/events");
    return { ok: true, data: undefined };
  } catch (e) {
    console.error("deleteEvent error:", e);
    return { ok: false, error: "Failed to delete event" };
  }
}

// ── Event statistics ────────────────────────────────────────────

/**
 * Per-day attendance row for the event statistics view.
 */
export interface EventStatsDay {
  date: string; // YYYY-MM-DD (UTC day of attendanceDate)
  scheduled: number;
  checkedIn: number;
}

export interface EventStats {
  scheduled: number; // non-cancelled attendances
  checkedIn: number;
  dispatched: number; // SENT + DELIVERED + READ + CHECKED_IN
  failed: number;
  cancelled: number;
  checkInRate: number; // 0-100, rounded to 1 dp
  dispatchSuccessRate: number; // 0-100, rounded to 1 dp
  noShowRate: number; // 0-100, rounded to 1 dp
  statusCounts: Record<string, number>;
  perDay: EventStatsDay[];
}

// "Successfully dispatched" statuses — kept in sync with report-actions.getDashboardMetrics.
const DISPATCHED_STATUSES = ["SENT", "DELIVERED", "READ", "CHECKED_IN"];

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Compute check-in / dispatch / no-show statistics for a single event.
 *
 * Roles: ADMIN, VIEWER, MED_REP — the Info tab is already visible to all of
 * these, and the figures are read-only.
 *
 * Metric definitions intentionally mirror `getDashboardMetrics` so the numbers
 * here match what admins see on the global dashboard.
 */
export async function getEventStats(eventId: string): Promise<EventStats | null> {
  await requireRole("ADMIN", "VIEWER", "MED_REP");

  const event = await db.event.findUnique({
    where: { id: eventId, deletedAt: null },
    select: { id: true },
  });
  if (!event) return null;

  // One efficient query — aggregate in JS, same pattern as getDashboardMetrics.
  const attendances = await db.eventAttendance.findMany({
    where: { eventId },
    select: { status: true, attendanceDate: true },
  });

  const scheduled = attendances.filter((a) => a.status !== "CANCELLED").length;
  const checkedIn = attendances.filter((a) => a.status === "CHECKED_IN").length;
  const dispatched = attendances.filter((a) =>
    DISPATCHED_STATUSES.includes(a.status)
  ).length;
  const failed = attendances.filter((a) => a.status === "FAILED").length;
  const cancelled = attendances.filter((a) => a.status === "CANCELLED").length;

  const checkInRate = scheduled > 0 ? (checkedIn / scheduled) * 100 : 0;
  const dispatchAttempted = dispatched + failed;
  const dispatchSuccessRate =
    dispatchAttempted > 0 ? (dispatched / dispatchAttempted) * 100 : 0;
  // No-show = scheduled but not checked in (only meaningful once the day has passed,
  // but kept consistent with the global dashboard's simple definition).
  const noShowRate = scheduled > 0 ? ((scheduled - checkedIn) / scheduled) * 100 : 0;

  // Status distribution (all statuses, including zero-count ones omitted downstream).
  const statusCounts: Record<string, number> = {};
  for (const a of attendances) {
    statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;
  }

  // Per-day breakdown keyed by UTC day (attendanceDate is stored at 00:00 UTC).
  const byDay = new Map<string, EventStatsDay>();
  for (const a of attendances) {
    const date = a.attendanceDate.toISOString().slice(0, 10);
    let row = byDay.get(date);
    if (!row) {
      row = { date, scheduled: 0, checkedIn: 0 };
      byDay.set(date, row);
    }
    if (a.status !== "CANCELLED") row.scheduled += 1;
    if (a.status === "CHECKED_IN") row.checkedIn += 1;
  }
  const perDay = Array.from(byDay.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  return {
    scheduled,
    checkedIn,
    dispatched,
    failed,
    cancelled,
    checkInRate: round1(checkInRate),
    dispatchSuccessRate: round1(dispatchSuccessRate),
    noShowRate: round1(noShowRate),
    statusCounts,
    perDay,
  };
}
