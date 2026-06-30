"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import type { Doctor } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { scheduleDoctor, cancelAttendance, getQrCodeForRegistration } from "@/actions/scheduling-actions";
import { dispatchAttendance, resendAttendance } from "@/actions/dispatch-actions";

type Attendance = {
  id: string;
  scheduledDayId: string;
  status: string;
  checkedInAt: string | null;
  qrTokenRevoked: boolean;
  doctor: { id: string; name: string; whatsappNumber: string };
  checkedInBy: { id: string; name: string } | null;
};

interface RosterPanelProps {
  eventId: string;
  startDate: string;
  endDate: string;
  timezone: string;
  capacityPerDay: number | null;
  isAdmin: boolean;
}

function generateDateRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const current = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (current <= last) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function RosterPanel({
  eventId,
  startDate,
  endDate,
  capacityPerDay,
  isAdmin,
}: RosterPanelProps) {
  const { data, isLoading, mutate } = useSWR(
    `/api/events/${eventId}/roster`,
    fetcher
  );

  const roster: Record<string, Attendance[]> = data?.roster ?? {};
  const doctors: Pick<Doctor, "id" | "name" | "whatsappNumber">[] = data?.doctors ?? [];

  const days = generateDateRange(startDate, endDate);
  const [selectedDay, setSelectedDay] = useState(days[0] || "");
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [qrPreview, setQrPreview] = useState<{ dataUrl: string; doctorName: string; date: string } | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  const dayRoster = roster[selectedDay] || [];

  function flash(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }

  function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoctor || !selectedDay) return;
    setMessage(null);
    startTransition(async () => {
      const res = await scheduleDoctor({
        doctorId: selectedDoctor,
        eventId,
        attendanceDate: selectedDay,
      });
      if (res.ok) {
        setSelectedDoctor("");
        flash("success", "Doctor scheduled successfully");
        mutate();
      } else {
        flash("error", res.error);
      }
    });
  }

  function handleCancel(scheduledDayId: string) {
    if (!confirm("Cancel this attendance? If this is the only day scheduled, the QR token will be revoked.")) return;
    setMessage(null);
    startTransition(async () => {
      const res = await cancelAttendance(scheduledDayId);
      if (res.ok) {
        flash("success", "Attendance cancelled");
        mutate();
      } else {
        flash("error", res.error);
      }
    });
  }

  function handleDispatch(id: string) {
    setMessage(null);
    startTransition(async () => {
      const res = await dispatchAttendance(id);
      if (res.ok) {
        flash("success", "Dispatch queued");
        mutate();
      } else {
        flash("error", res.error);
      }
    });
  }

  function handleResend(id: string) {
    setMessage(null);
    startTransition(async () => {
      const res = await resendAttendance(id);
      if (res.ok) {
        flash("success", "Resend queued");
        mutate();
      } else {
        flash("error", res.error);
      }
    });
  }

  function handleDownloadQr(id: string) {
    setQrLoading(true);
    setMessage(null);
    startTransition(async () => {
      const res = await getQrCodeForRegistration(id);
      setQrLoading(false);
      if (res.ok) {
        setQrPreview({ dataUrl: res.data.dataUrl, doctorName: res.data.doctorName, date: res.data.date });
      } else {
        flash("error", res.error);
      }
    });
  }

  function downloadQr() {
    if (!qrPreview) return;
    const link = document.createElement("a");
    link.href = qrPreview.dataUrl;
    link.download = `QR-${qrPreview.doctorName.replace(/\s+/g, "_")}-${qrPreview.date}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleInvitationLetter(registrationId: string) {
    window.open(`/api/invitation/${registrationId}`, "_blank");
  }

  function handleBulkPrintDay() {
    window.open(`/api/event/${eventId}/bulk-invitation?date=${selectedDay}`, "_blank");
  }

  function handleBulkPrintEvent() {
    window.open(`/api/event/${eventId}/bulk-invitation`, "_blank");
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "CHECKED_IN":
        return <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">Checked In</span>;
      case "SENT":
      case "DELIVERED":
      case "READ":
        return <span className="inline-flex items-center rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-600/20">{status}</span>;
      case "FAILED":
        return <span className="inline-flex items-center rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-600/10">Failed</span>;
      case "CANCELLED":
        return <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">Cancelled</span>;
      case "QUEUED":
        return <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">Queued</span>;
      default:
        return <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">{status}</span>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        Loading roster...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <div className={`rounded-md px-3 py-2 text-sm ${
          message.type === "success"
            ? "bg-green-50 text-green-700 border border-green-200"
            : "bg-red-50 text-red-700 border border-red-200"
        }`}>
          {message.text}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {days.map((day) => {
          const count = (roster[day] || []).length;
          const isSelected = selectedDay === day;
          return (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background h-9 px-3 ${
                isSelected
                  ? "bg-brand-600 text-white hover:bg-brand-700 shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              {day} ({count}{capacityPerDay ? `/${capacityPerDay}` : ""})
            </button>
          );
        })}
        {isAdmin && (
          <div className="ml-auto flex items-center gap-2">
            {dayRoster.length > 0 && (
              <button
                onClick={handleBulkPrintDay}
                className="inline-flex items-center justify-center rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-700 transition-colors gap-2"
                title={`Print all letters for ${selectedDay}`}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                Print Day
              </button>
            )}
            <button
              onClick={handleBulkPrintEvent}
              className="inline-flex items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-slate-800 transition-colors gap-2"
              title="Print all letters for the entire event"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
              Print Event
            </button>
          </div>
        )}
      </div>

      {isAdmin && (
        <form onSubmit={handleSchedule} className="flex items-end gap-2 rounded-md border p-3 bg-white">
          <div className="space-y-1">
            <label className="text-xs text-slate-500 font-medium">Add doctor to {selectedDay}</label>
            <select
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 min-w-[200px]"
              required
            >
              <option value="">Select doctor...</option>
              {doctors.map((d) => (
               <option key={d.id} value={d.id}>
                 {d.name} ({d.whatsappNumber})
               </option>
             ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={pending || !selectedDoctor}
            className="inline-flex h-9 items-center justify-center rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
          >
            {pending ? "Scheduling..." : "Schedule"}
          </button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow className="hover:bg-transparent border-slate-200">
              <TableHead className="font-semibold text-slate-900">Doctor</TableHead>
              <TableHead className="font-semibold text-slate-900">WhatsApp</TableHead>
              <TableHead className="font-semibold text-slate-900">Status</TableHead>
              <TableHead className="font-semibold text-slate-900">Check-in</TableHead>
              {isAdmin && <TableHead className="text-right font-semibold text-slate-900">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {dayRoster.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 5 : 4} className="text-center text-slate-500 py-8">
                  No doctors scheduled for this day.
                </TableCell>
              </TableRow>
            ) : (
              dayRoster.map((a) => (
                <TableRow key={a.id} className="border-slate-100 hover:bg-slate-50/50">
                  <TableCell className="font-medium text-slate-900">{a.doctor.name}</TableCell>
                  <TableCell className="text-slate-600">{a.doctor.whatsappNumber}</TableCell>
                  <TableCell>
                    {getStatusBadge(a.status)}
                  </TableCell>
                  <TableCell className="text-slate-600">{a.checkedInAt ? new Date(a.checkedInAt).toLocaleTimeString() : "—"}</TableCell>
                  {isAdmin && (
                    <TableCell className="text-right space-x-2">
                      <button onClick={() => handleDispatch(a.id)} disabled={pending} className="text-sm font-medium text-brand-600 hover:text-brand-800 disabled:opacity-50 transition-colors">
                        Dispatch
                      </button>
                      <button onClick={() => handleResend(a.id)} disabled={pending} className="text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 transition-colors">
                        Resend
                      </button>
                      <button onClick={() => handleDownloadQr(a.id)} disabled={qrLoading} className="text-sm font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 transition-colors">
                        QR
                      </button>
                      <button onClick={() => handleInvitationLetter(a.id)} className="text-sm font-medium text-brand-600 hover:text-brand-800 transition-colors">
                        Letter
                      </button>
                      <button onClick={() => handleCancel(a.scheduledDayId)} disabled={pending} className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50 transition-colors">
                        Cancel
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* QR preview modal */}
      {qrPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm" onClick={() => setQrPreview(null)}>
          <div className="bg-white rounded-xl p-6 space-y-4 shadow-xl max-w-sm w-full border border-slate-200" onClick={(e) => e.stopPropagation()}>
            <div>
              <h3 className="font-semibold text-slate-900">QR Code</h3>
              <p className="text-sm text-slate-500">{qrPreview.doctorName} — {qrPreview.date}</p>
            </div>
            <div className="flex justify-center bg-slate-50 rounded-lg p-4 border border-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrPreview.dataUrl} alt="QR Code" className="w-48 h-48 mix-blend-multiply" />
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button onClick={() => setQrPreview(null)} className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors">Close</button>
              <button onClick={downloadQr} className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-brand-700">Download PNG</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
