import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { renderQrPng } from "@/lib/qr";
import { signQrToken } from "@/lib/qr-token";
import fs from "fs";
import path from "path";

// Load and embed the AlDalil Pharma logo at server startup
const LOGO_PATH = path.join(process.cwd(), "logo_al.png");
let LOGO_BASE64 = "";
try {
  const logoBuffer = fs.readFileSync(LOGO_PATH);
  LOGO_BASE64 = `data:image/png;base64,${logoBuffer.toString("base64")}`;
} catch {
  // Logo not found — will render without it
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  // Auth check
  const session = await auth();
  if (!session?.user) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { eventId } = await params;
  const url = new URL(req.url);
  const dateStr = url.searchParams.get("date");

  // Build the where clause for Prisma
  const whereClause: any = {
    eventId,
    status: {
      not: "CANCELLED"
    }
  };

  if (dateStr) {
    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);
    whereClause.scheduledDays = {
      some: {
        attendanceDate: {
          gte: startOfDay,
          lte: endOfDay,
        }
      }
    };
  }

  // Fetch all registrations for the event (and optionally date)
  const registrations = await db.eventRegistration.findMany({
    where: whereClause,
    include: {
      doctor: true,
      event: true,
      scheduledDays: { orderBy: { attendanceDate: "asc" } },
    },
    orderBy: {
      doctor: {
        name: 'asc'
      }
    }
  });

  if (registrations.length === 0) {
    return new NextResponse("No active registrations found for this query", { status: 404 });
  }

  let htmlBody = "";

  for (let i = 0; i < registrations.length; i++) {
    const registration = registrations[i];
    
    // Ensure the QR token is signed
    let token = registration.qrToken;
    if (!token || !token.includes(".")) {
      token = signQrToken(registration.id);
      await db.eventRegistration.update({
        where: { id: registration.id },
        data: { qrToken: token },
      });
    }

    // Generate QR code as base64 PNG
    const qrBuffer = await renderQrPng(token);
    const qrBase64 = `data:image/png;base64,${qrBuffer.toString("base64")}`;

    // Format dates nicely
    const eventStart = registration.event.startDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const eventEnd = registration.event.endDate.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    
    const attendanceDates = registration.scheduledDays.map(d => 
      d.attendanceDate.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    ).join(" & ");

    const issuedDate = new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const isSingleDay =
      registration.event.startDate.toISOString().slice(0, 10) ===
      registration.event.endDate.toISOString().slice(0, 10);

    const docName = registration.doctor.name.trim();
    const displayName = /^dr\.?\s+/i.test(docName) ? docName : `Dr. ${docName}`;

    const pageHtml = `
      <div class="page">
        <!-- Top accent -->
        <div class="accent-bar"></div>

        <!-- Header -->
        <div class="header">
          ${LOGO_BASE64 ? `<img src="${LOGO_BASE64}" alt="AlDalil Pharma" class="logo" />` : `<div style="font-size:20px;font-weight:700;color:#1e3a8a;">AlDalil Pharma</div>`}
          <div class="company-info">
            <div class="company-name">AlDalil Pharma</div>
            <div class="company-sub">الدليل فارما</div>
            <div class="company-sub" style="margin-top:6px; font-size:10px; color:#94a3b8;">Ref: ${registration.id.slice(0, 8).toUpperCase()}</div>
          </div>
        </div>

        <!-- Body -->
        <div class="body">

          <div class="letter-title-wrap">
            <div class="letter-label">Official Invitation</div>
            <div class="letter-title">${registration.event.name}</div>
            ${registration.event.location ? `<div class="letter-subtitle">📍 ${registration.event.locationUrl ? `<a href="${registration.event.locationUrl}" target="_blank" style="color: inherit; text-decoration: none;">${registration.event.location}</a>` : registration.event.location}</div>` : ""}
          </div>

          <div class="divider"></div>

          <p class="greeting">
            Dear <span class="name">${displayName}</span>,<br /><br />
            We are honoured to extend this personal invitation to you from <strong>AlDalil Pharma</strong>.
            We would be delighted to have you join us at the upcoming medical event outlined below.
            Your attendance would be greatly valued.
          </p>

          <!-- Event info grid -->
          <div class="info-grid">
            <div class="info-card full">
              <div class="info-label">Event</div>
              <div class="info-value">${registration.event.name}</div>
              ${registration.event.description ? `<div class="info-sub">${registration.event.description}</div>` : ""}
            </div>

            <div class="info-card">
              <div class="info-label">Your Scheduled Date(s)</div>
              <div class="info-value date-highlight">${attendanceDates}</div>
            </div>

            <div class="info-card">
              <div class="info-label">Event Period</div>
              <div class="info-value">${isSingleDay ? eventStart : `${eventStart} – ${eventEnd}`}</div>
            </div>

            <div class="info-card">
              <div class="info-label">Location</div>
              <div class="info-value">${registration.event.locationUrl ? `<a href="${registration.event.locationUrl}" target="_blank" style="color: #1d4ed8; text-decoration: none;">${registration.event.location}</a>` : registration.event.location}</div>
            </div>

            <div class="info-card">
              <div class="info-label">Invitee</div>
              <div class="info-value">${displayName}</div>
              ${registration.doctor.specialty ? `<div class="info-sub">${registration.doctor.specialty}</div>` : ""}
            </div>
          </div>

          <p class="body-text">
            To confirm your attendance and complete check-in on the day(s) of the event,
            please present the QR code below to the registration desk or medical representative.
            This single QR code is valid for all your scheduled days.
          </p>

          <!-- QR Section -->
          <div class="qr-section">
            <div class="qr-code-wrap">
              <img src="${qrBase64}" alt="Check-in QR Code" class="qr-code-img" />
            </div>
            <div class="qr-instructions">
              <h3>Your Unified Check-In Code</h3>
              <div class="qr-step">
                <div class="qr-step-num">1</div>
                <span>Arrive at the event venue on your scheduled dates: <strong>${attendanceDates}</strong>.</span>
              </div>
              <div class="qr-step">
                <div class="qr-step-num">2</div>
                <span>Present this letter or QR code to the registration team or Med Rep.</span>
              </div>
              <div class="qr-step">
                <div class="qr-step-num">3</div>
                <span>The representative will scan your code to record your attendance.</span>
              </div>
              <div class="qr-note">
                ⚠️ This QR code is personal and non-transferable. It covers all dates listed above.
              </div>
            </div>
          </div>

        </div>

        <!-- Footer -->
        <div class="footer">
          <div class="footer-left">
            <strong>AlDalil Pharma</strong> — الدليل فارما<br />
            Issued: ${issuedDate}
          </div>
          <div class="footer-right">
            For enquiries, contact your AlDalil Pharma representative.<br />
            This is an official document — please do not share your QR code.
          </div>
        </div>

        <div class="bottom-accent"></div>
      </div>
      ${i < registrations.length - 1 ? '<div class="page-break"></div>' : ''}
    `;
    
    htmlBody += pageHtml;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Bulk Invitations — ${dateStr}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');

    @page {
      size: A4 portrait;
      margin: 0;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    html, body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #f0f4f8;
      color: #1e293b;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .page {
      width: 210mm;
      height: 297mm;
      margin: 12mm auto;
      background: #ffffff;
      box-shadow: 0 4px 24px rgba(0,0,0,0.12);
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      position: relative;
    }
    
    .page-break {
      page-break-after: always;
    }

    /* Top accent bar */
    .accent-bar {
      height: 5px;
      flex-shrink: 0;
      background: linear-gradient(90deg, #1e3a8a 0%, #2563eb 50%, #0ea5e9 100%);
    }

    /* Header */
    .header {
      padding: 16px 36px 14px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #e2e8f0;
    }

    .logo {
      height: 85px;
      width: auto;
      object-fit: contain;
    }

    .company-info { text-align: right; }
    .company-name { font-size: 16px; font-weight: 700; color: #1e3a8a; letter-spacing: 0.02em; }
    .company-sub { font-size: 13px; color: #64748b; margin-top: 2px; }

    /* Body */
    .body {
      padding: 18px 36px 14px;
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    /* Title banner */
    .letter-title-wrap {
      text-align: center;
      margin-bottom: 14px;
    }

    .letter-label {
      display: inline-block;
      background: #1e3a8a;
      color: #ffffff;
      font-size: 9px;
      font-weight: 600;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      padding: 3px 16px;
      border-radius: 100px;
      margin-bottom: 6px;
    }

    .letter-title { font-size: 20px; font-weight: 700; color: #0f172a; line-height: 1.2; }
    .letter-subtitle { font-size: 12px; color: #64748b; margin-top: 4px; }

    /* Divider */
    .divider { height: 1px; background: #e2e8f0; margin: 12px 0; }

    /* Greeting */
    .greeting { font-size: 12.5px; line-height: 1.6; color: #334155; margin-bottom: 12px; }
    .greeting .name { font-weight: 700; color: #0f172a; }

    /* Info grid */
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin: 10px 0;
    }

    .info-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 9px 12px;
    }

    .info-card.full { grid-column: 1 / -1; }

    .info-label {
      font-size: 8.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #94a3b8;
      margin-bottom: 3px;
    }

    .info-value { font-size: 12px; font-weight: 600; color: #0f172a; }
    .info-sub { font-size: 10px; color: #64748b; margin-top: 1px; }
    .date-highlight { color: #1d4ed8; }

    /* Body text */
    .body-text { font-size: 12px; line-height: 1.65; color: #475569; margin-bottom: 10px; }

    /* QR section */
    .qr-section {
      margin-top: 10px;
      display: flex;
      gap: 24px;
      align-items: center;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 18px 20px;
    }

    .qr-code-wrap {
      flex-shrink: 0;
      background: #ffffff;
      border: 3px solid #1e3a8a;
      border-radius: 8px;
      padding: 8px;
    }

    .qr-code-img { width: 200px; height: 200px; display: block; }

    .qr-instructions { flex: 1; }

    .qr-instructions h3 { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 8px; }

    .qr-step {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 6px;
      font-size: 11.5px;
      color: #475569;
      line-height: 1.45;
    }

    .qr-step-num {
      flex-shrink: 0;
      width: 17px; height: 17px;
      background: #1e3a8a;
      color: #ffffff;
      border-radius: 50%;
      font-size: 10px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
      margin-top: 1px;
    }

    .qr-note {
      margin-top: 8px;
      padding: 6px 10px;
      background: #eff6ff;
      border-left: 3px solid #2563eb;
      border-radius: 0 5px 5px 0;
      font-size: 10.5px;
      color: #1d4ed8;
      line-height: 1.4;
    }

    /* Footer */
    .footer {
      padding: 12px 36px;
      flex-shrink: 0;
      border-top: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .footer-left { font-size: 10px; color: #94a3b8; line-height: 1.5; }
    .footer-right { font-size: 10px; color: #94a3b8; text-align: right; line-height: 1.5; }

    .bottom-accent {
      height: 4px;
      flex-shrink: 0;
      background: linear-gradient(90deg, #1e3a8a 0%, #2563eb 50%, #0ea5e9 100%);
    }

    /* Print: strip browser chrome, force exact A4 */
    @media print {
      html, body { background: white; margin: 0; padding: 0; }
      .page {
        margin: 0;
        box-shadow: none;
        border-radius: 0;
        width: 100vw;
        height: 100vh;
        page-break-after: always;
        page-break-inside: avoid;
      }
      .page-break { display: none; }
      .no-print { display: none !important; }
    }

    /* Print button (screen only) */
    .print-bar {
      position: fixed;
      bottom: 20px;
      right: 20px;
      display: flex;
      gap: 10px;
      z-index: 100;
      background: white;
      padding: 12px;
      border-radius: 12px;
      box-shadow: 0 10px 25px rgba(0,0,0,0.1);
      border: 1px solid #e2e8f0;
      align-items: center;
    }

    .print-bar-info {
      margin-right: 12px;
      font-size: 13px;
      color: #475569;
      font-weight: 500;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 11px 22px;
      border-radius: 8px;
      font-family: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.15s;
    }

    .btn-primary { background: #1e3a8a; color: white; box-shadow: 0 2px 8px rgba(30,58,138,0.35); }
    .btn-primary:hover { background: #1e40af; }
    .btn-secondary { background: white; color: #475569; border: 1px solid #e2e8f0; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .btn-secondary:hover { background: #f8fafc; }

    @media print { .print-bar { display: none; } }
  </style>
</head>
<body>

  <!-- Print controls (screen only) -->
  <div class="print-bar no-print">
    <div class="print-bar-info">${registrations.length} letters ready to print</div>
    <button class="btn btn-secondary" onclick="window.close()">✕ Close</button>
    <button class="btn btn-primary" onclick="window.print()">⬇ Download / Print PDF</button>
  </div>

  ${htmlBody}

</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
