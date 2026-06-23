import type { AttendanceReportRow } from "@/actions/report-actions";

/**
 * Convert attendance report rows to CSV format.
 * Escapes values containing commas, quotes, or newlines.
 */
export function attendanceToCsv(rows: AttendanceReportRow[]): string {
  const headers = [
    "Doctor Name",
    "WhatsApp Number",
    "Specialty",
    "Event",
    "Attendance Date",
    "Status",
    "Checked In At",
    "Checked In By",
    "Check-in Method",
  ];

  const escape = (val: string | null): string => {
    if (val === null || val === undefined) return "";
    const s = String(val);
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push([
      escape(row.doctorName),
      escape(row.whatsappNumber),
      escape(row.specialty),
      escape(row.eventName),
      escape(row.attendanceDate),
      escape(row.status),
      escape(row.checkedInAt),
      escape(row.checkedInByName),
      escape(row.checkInMethod),
    ].join(","));
  }

  return lines.join("\n");
}
