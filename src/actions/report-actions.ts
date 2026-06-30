"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";

export interface DashboardMetrics {
  totalDoctors: number;
  upcomingEvents: number;
  totalScheduled: number;
  totalCheckedIn: number;
  totalSent: number;
  totalFailed: number;
  checkInRate: number;
  dispatchSuccessRate: number;
  noShowRate: number;
}

/**
 * Compute real dashboard metrics from the database.
 */
export async function getDashboardMetrics(): Promise<DashboardMetrics> {
  await requireRole("ADMIN", "VIEWER", "MED_REP");

  const now = new Date();

  const [totalDoctors, upcomingEvents, registrations] = await Promise.all([
    db.doctor.count({ where: { deletedAt: null } }),
    db.event.count({ where: { deletedAt: null, startDate: { gte: now } } }),
    db.eventRegistration.findMany({
      where: { status: { not: "CANCELLED" } },
      select: {
        status: true,
        scheduledDays: { select: { checkedInAt: true } },
      },
    }),
  ]);

  const total = registrations.length;
  // Count scheduled days that have been checked in
  let totalCheckedIn = 0;
  let totalScheduledDays = 0;
  for (const r of registrations) {
    for (const d of r.scheduledDays) {
      totalScheduledDays++;
      if (d.checkedInAt) totalCheckedIn++;
    }
  }

  const totalSent = registrations.filter((r) =>
    ["SENT", "DELIVERED", "READ"].includes(r.status)
  ).length;
  const totalFailed = registrations.filter((r) => r.status === "FAILED").length;
  const totalScheduled = total;

  // Check-in rate = checked in days / total scheduled days
  const checkInRate = totalScheduledDays > 0 ? (totalCheckedIn / totalScheduledDays) * 100 : 0;
  // Dispatch success = successfully sent / attempted (sent + failed)
  const dispatchAttempted = totalSent + totalFailed;
  const dispatchSuccessRate = dispatchAttempted > 0 ? (totalSent / dispatchAttempted) * 100 : 0;
  // No-show = scheduled days not checked in
  const noShowRate = totalScheduledDays > 0 ? ((totalScheduledDays - totalCheckedIn) / totalScheduledDays) * 100 : 0;

  return {
    totalDoctors,
    upcomingEvents,
    totalScheduled,
    totalCheckedIn,
    totalSent,
    totalFailed,
    checkInRate: Math.round(checkInRate * 10) / 10,
    dispatchSuccessRate: Math.round(dispatchSuccessRate * 10) / 10,
    noShowRate: Math.round(noShowRate * 10) / 10,
  };
}

export interface AttendanceReportRow {
  doctorName: string;
  whatsappNumber: string;
  specialty: string | null;
  eventName: string;
  attendanceDate: string;
  status: string;
  checkedInAt: string | null;
  checkedInByName: string | null;
  checkInMethod: string | null;
}

/**
 * Get detailed attendance report for an event (or all events).
 * Flattens registrations × scheduledDays into one row per day.
 */
export async function getAttendanceReport(eventId?: string): Promise<AttendanceReportRow[]> {
  await requireRole("ADMIN", "VIEWER");

  const where: any = {};
  if (eventId) where.eventId = eventId;

  const registrations = await db.eventRegistration.findMany({
    where,
    include: {
      doctor: true,
      event: true,
      scheduledDays: {
        include: { checkedInBy: true },
        orderBy: { attendanceDate: "asc" },
      },
    },
    orderBy: { doctor: { name: "asc" } },
  });

  const rows: AttendanceReportRow[] = [];
  for (const r of registrations) {
    for (const d of r.scheduledDays) {
      rows.push({
        doctorName: r.doctor.name,
        whatsappNumber: r.doctor.whatsappNumber,
        specialty: r.doctor.specialty,
        eventName: r.event.name,
        attendanceDate: d.attendanceDate.toISOString().slice(0, 10),
        status: r.status,
        checkedInAt: d.checkedInAt?.toISOString() ?? null,
        checkedInByName: d.checkedInBy?.name ?? null,
        checkInMethod: d.checkInMethod ?? null,
      });
    }
  }

  return rows;
}

/**
 * No-show report: doctors scheduled but never checked in, for past event days.
 */
export async function getNoShowReport(eventId?: string): Promise<AttendanceReportRow[]> {
  await requireRole("ADMIN", "VIEWER");

  const now = new Date();
  const where: any = {
    status: { notIn: ["CANCELLED"] },
  };
  if (eventId) where.eventId = eventId;

  const registrations = await db.eventRegistration.findMany({
    where,
    include: {
      doctor: true,
      event: true,
      scheduledDays: {
        where: {
          attendanceDate: { lt: now },
          checkedInAt: null,
        },
        include: { checkedInBy: true },
        orderBy: { attendanceDate: "asc" },
      },
    },
    orderBy: { doctor: { name: "asc" } },
  });

  const rows: AttendanceReportRow[] = [];
  for (const r of registrations) {
    for (const d of r.scheduledDays) {
      rows.push({
        doctorName: r.doctor.name,
        whatsappNumber: r.doctor.whatsappNumber,
        specialty: r.doctor.specialty,
        eventName: r.event.name,
        attendanceDate: d.attendanceDate.toISOString().slice(0, 10),
        status: r.status,
        checkedInAt: null,
        checkedInByName: null,
        checkInMethod: null,
      });
    }
  }

  return rows;
}

