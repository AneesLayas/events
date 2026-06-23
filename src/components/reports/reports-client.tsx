"use client";

import { useRouter, useSearchParams } from "next/navigation";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { attendanceToCsv } from "@/lib/csv";
import type { AttendanceReportRow } from "@/actions/report-actions";

interface ReportsClientProps {
  events: Array<{ id: string; name: string }>;
  selectedEventId: string;
  attendance: AttendanceReportRow[];
  noShows: AttendanceReportRow[];
  isAdmin: boolean;
}

export function ReportsClient({
  events,
  selectedEventId,
  attendance,
  noShows,
}: ReportsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function selectEvent(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set("eventId", id);
    else params.delete("eventId");
    router.replace(`/dashboard/reports?${params.toString()}`);
  }

  function downloadCsv(rows: AttendanceReportRow[], filename: string) {
    const csv = attendanceToCsv(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const statusColor = (status: string) => {
    switch (status) {
      case "CHECKED_IN": return "default";
      case "SENT": case "DELIVERED": case "READ": return "secondary";
      case "FAILED": return "destructive";
      default: return "outline";
    }
  };

  const ReportTable = ({ rows }: { rows: AttendanceReportRow[] }) => (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Doctor</TableHead>
            <TableHead>Event</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Checked In</TableHead>
            <TableHead>Method</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                No records.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell className="font-medium">
                  {r.doctorName}
                  {r.specialty && <span className="text-muted-foreground text-xs block">{r.specialty}</span>}
                </TableCell>
                <TableCell>{r.eventName}</TableCell>
                <TableCell>{r.attendanceDate}</TableCell>
                <TableCell><Badge variant={statusColor(r.status)}>{r.status}</Badge></TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {r.checkedInAt
                    ? `${new Date(r.checkedInAt).toLocaleString()}${r.checkedInByName ? ` (${r.checkedInByName})` : ""}`
                    : "—"}
                </TableCell>
                <TableCell>{r.checkInMethod || "—"}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <h2 className="text-2xl font-bold">Reports</h2>
        <div className="flex items-center gap-2">
          <label className="text-sm text-muted-foreground">Event:</label>
          <select
            value={selectedEventId}
            onChange={(e) => selectEvent(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">All events</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </div>
      </div>

      <Tabs defaultValue="attendance">
        <TabsList>
          <TabsTrigger value="attendance">Attendance ({attendance.length})</TabsTrigger>
          <TabsTrigger value="noshow">No-shows ({noShows.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="attendance" className="space-y-3">
          <Button onClick={() => downloadCsv(attendance, "attendance-report.csv")} size="sm">
            Export CSV
          </Button>
          <ReportTable rows={attendance} />
        </TabsContent>

        <TabsContent value="noshow" className="space-y-3">
          <Button onClick={() => downloadCsv(noShows, "no-show-report.csv")} size="sm" variant="outline">
            Export CSV
          </Button>
          <ReportTable rows={noShows} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
