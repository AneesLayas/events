"use server";

import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";
import { Prisma } from "@prisma/client";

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

  const [totalDoctors, upcomingEvents, attendances] = await Promise.all([
    db.doctor.count({ where: { deletedAt: null } }),
    db.event.count({ where: { deletedAt: null, startDate: { gte: now } } }),
    db.eventAttendance.findMany({
      where: { status: { not: "CANCELLED" } },
      select: { status: true },
    }),
  ]);

  const total = attendances.length;
  const totalCheckedIn = attendances.filter((a) => a.status === "CHECKED_IN").length;
  const totalSent = attendances.filter((a) =>
    ["SENT", "DELIVERED", "READ", "CHECKED_IN"].includes(a.status)
  ).length;
  const totalFailed = attendances.filter((a) => a.status === "FAILED").length;
  const totalScheduled = total;

  // Check-in rate = checked in / total scheduled
  const checkInRate = total > 0 ? (totalCheckedIn / total) * 100 : 0;
  // Dispatch success = successfully sent / attempted (sent + failed)
  const dispatchAttempted = totalSent + totalFailed;
  const dispatchSuccessRate = dispatchAttempted > 0 ? (totalSent / dispatchAttempted) * 100 : 0;
  // No-show = scheduled but not checked in (events in the past)
  const noShowRate = total > 0 ? ((total - totalCheckedIn) / total) * 100 : 0;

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
 */
export async function getAttendanceReport(eventId?: string): Promise<AttendanceReportRow[]> {
  await requireRole("ADMIN", "VIEWER");

  const where: Prisma.EventAttendanceWhereInput = {};
  if (eventId) where.eventId = eventId;

  const records = await db.eventAttendance.findMany({
    where,
    include: {
      doctor: true,
      event: true,
      checkedInBy: true,
    },
    orderBy: [{ attendanceDate: "asc" }, { doctor: { name: "asc" } }],
  });

  return records.map((r) => ({
    doctorName: r.doctor.name,
    whatsappNumber: r.doctor.whatsappNumber,
    specialty: r.doctor.specialty,
    eventName: r.event.name,
    attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
    status: r.status,
    checkedInAt: r.checkedInAt?.toISOString() ?? null,
    checkedInByName: r.checkedInBy?.name ?? null,
    checkInMethod: r.checkInMethod ?? null,
  }));
}

/**
 * No-show report: doctors scheduled but never checked in, for past event days.
 */
export async function getNoShowReport(eventId?: string): Promise<AttendanceReportRow[]> {
  await requireRole("ADMIN", "VIEWER");

  const now = new Date();
  const where: Prisma.EventAttendanceWhereInput = {
    status: { notIn: ["CHECKED_IN", "CANCELLED"] },
    attendanceDate: { lt: now },
  };
  if (eventId) where.eventId = eventId;

  const records = await db.eventAttendance.findMany({
    where,
    include: { doctor: true, event: true, checkedInBy: true },
    orderBy: [{ attendanceDate: "asc" }, { doctor: { name: "asc" } }],
  });

  return records.map((r) => ({
    doctorName: r.doctor.name,
    whatsappNumber: r.doctor.whatsappNumber,
    specialty: r.doctor.specialty,
    eventName: r.event.name,
    attendanceDate: r.attendanceDate.toISOString().slice(0, 10),
    status: r.status,
    checkedInAt: r.checkedInAt?.toISOString() ?? null,
    checkedInByName: r.checkedInBy?.name ?? null,
    checkInMethod: r.checkInMethod ?? null,
  }));
}
